import * as ts from 'typescript';
import { AstRule, RuleContext } from '../types/linter.js';

const DOM_HTML_SINKS = new Set([
  'innerHTML',
  'outerHTML',
  'insertAdjacentHTML',
  'srcdoc'
]);

const DOM_WRITE_METHODS = new Set(['write', 'writeln']);

function hasHtmlSanitizerOrLiteral(expr: ts.Expression | undefined, sourceFile: ts.SourceFile): boolean {
  if (!expr) {
    return true;
  }

  if (
    ts.isStringLiteral(expr) ||
    ts.isNoSubstitutionTemplateLiteral(expr) ||
    ts.isNumericLiteral(expr) ||
    expr.kind === ts.SyntaxKind.TrueKeyword ||
    expr.kind === ts.SyntaxKind.FalseKeyword
  ) {
    return true;
  }

  const text = expr.getText(sourceFile);
  if (/DOMPurify\.sanitize\s*\(/i.test(text) || /sanitizeHtml\s*\(/i.test(text)) {
    return true;
  }

  return false;
}

function inspectXssNode(node: ts.Node, context: RuleContext): void {
  const { sourceFile, reportDiagnostic } = context;

  // 1. Assignment to innerHTML, outerHTML, insertAdjacentHTML, srcdoc
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    ts.isPropertyAccessExpression(node.left)
  ) {
    const propName = node.left.name.text;
    if (DOM_HTML_SINKS.has(propName) && !hasHtmlSanitizerOrLiteral(node.right, sourceFile)) {
      reportDiagnostic({
        node,
        message: `Potential DOM XSS sink via assignment to '${propName}' with unverified dynamic data.`,
        suggestion: `Sanitize HTML input with DOMPurify.sanitize(...) or assign to '.textContent' when rendering plain text.`,
        cwe: 'CWE-79'
      });
    }
  }

  // 2. JSX dangerouslySetInnerHTML={{ __html: ... }}
  if (ts.isJsxAttribute(node) && node.name.getText(sourceFile) === 'dangerouslySetInnerHTML') {
    const initializer = node.initializer;
    let isSafe = false;
    if (initializer && ts.isJsxExpression(initializer) && initializer.expression) {
      if (ts.isObjectLiteralExpression(initializer.expression)) {
        for (const prop of initializer.expression.properties) {
          if (
            ts.isPropertyAssignment(prop) &&
            prop.name.getText(sourceFile).replace(/['"]/g, '') === '__html' &&
            hasHtmlSanitizerOrLiteral(prop.initializer, sourceFile)
          ) {
            isSafe = true;
          }
        }
      }
    }

    if (!isSafe) {
      reportDiagnostic({
        node,
        message: `Potential React/JSX XSS sink via 'dangerouslySetInnerHTML'.`,
        suggestion: `Avoid 'dangerouslySetInnerHTML' when possible, or sanitize '__html' strictly with DOMPurify.sanitize(...) before rendering.`,
        cwe: 'CWE-79'
      });
    }
  }

  // 3. document.write(...) / document.writeln(...) or element.insertAdjacentHTML(pos, html)
  if (ts.isCallExpression(node)) {
    if (ts.isPropertyAccessExpression(node.expression)) {
      const methodName = node.expression.name.text;
      const receiverName = node.expression.expression.getText(sourceFile);
      if (DOM_WRITE_METHODS.has(methodName) && receiverName === 'document') {
        const arg = node.arguments[0];
        if (!hasHtmlSanitizerOrLiteral(arg, sourceFile)) {
          reportDiagnostic({
            node,
            message: `Potential XSS sink via '${node.expression.getText(sourceFile)}(...)' with dynamic input.`,
            suggestion: `Replace 'document.${methodName}' with safe DOM node creation or sanitized text rendering.`,
            cwe: 'CWE-79'
          });
        }
      }

      if (methodName === 'insertAdjacentHTML') {
        const htmlArg = node.arguments[1];
        if (!hasHtmlSanitizerOrLiteral(htmlArg, sourceFile)) {
          reportDiagnostic({
            node,
            message: `Potential XSS sink via 'insertAdjacentHTML' with unverified HTML string.`,
            suggestion: `Sanitize HTML with DOMPurify.sanitize(...) or use 'insertAdjacentText' for plain text.`,
            cwe: 'CWE-79'
          });
        }
      }
    }
  }
}

export const xssSinksRule: AstRule = {
  id: 'xss-sink',
  name: 'DOM / JSX XSS Sink Detection',
  description: 'Detects unsafe HTML sinks such as innerHTML, outerHTML, insertAdjacentHTML, document.write, and dangerouslySetInnerHTML.',
  defaultSeverity: 'high',
  cwe: 'CWE-79',
  visit: inspectXssNode
};