import * as ts from 'typescript';
import { AstRule, RuleContext } from '../types/linter.js';

const DOM_HTML_SINKS = new Set(['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'srcdoc']);
const DOM_WRITE_METHODS = new Set(['write', 'writeln']);

function hasHtmlSanitizerOrLiteral(expr: ts.Expression | undefined, sourceFile: ts.SourceFile): boolean {
  if (!expr) return true;
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr) || ts.isNumericLiteral(expr) || expr.kind === ts.SyntaxKind.TrueKeyword || expr.kind === ts.SyntaxKind.FalseKeyword) return true;
  const text = expr.getText(sourceFile);
  return /DOMPurify\.sanitize\s*\(/i.test(text) || /sanitizeHtml\s*\(/i.test(text);
}
function checkSinkAssignment(node: ts.BinaryExpression, context: RuleContext): void {
  if (node.operatorToken.kind !== ts.SyntaxKind.EqualsToken || !ts.isPropertyAccessExpression(node.left)) return;
  const propName = node.left.name.text;
  if (DOM_HTML_SINKS.has(propName) && !hasHtmlSanitizerOrLiteral(node.right, context.sourceFile)) {
    context.reportDiagnostic({ node, message: `Potential DOM XSS sink via assignment to '`+propName+`' with unverified dynamic data.`, suggestion: `Sanitize HTML input with DOMPurify.sanitize(...) or assign to '.textContent' when rendering plain text.`, cwe: 'CWE-79' });
  }
}
function isSafeHtmlProp(prop: ts.ObjectLiteralElementLike, sourceFile: ts.SourceFile): boolean {
  return ts.isPropertyAssignment(prop) && prop.name.getText(sourceFile).replace(/['"']/g,'') === '__html' && hasHtmlSanitizerOrLiteral(prop.initializer, sourceFile);
}
function checkDangerouslySetInnerHtml(node: ts.JsxAttribute, context: RuleContext): void {
  const expr = node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : undefined;
  const isSafe = Boolean(expr && ts.isObjectLiteralExpression(expr) && expr.properties.some((p) => isSafeHtmlProp(p, context.sourceFile)));
  if (!isSafe) { context.reportDiagnostic({ node, message: `Potential React/JSX XSS sink via dangerouslySetInnerHTML.`, suggestion: `Avoid dangerouslySetInnerHTML or sanitize __html with DOMPurify.sanitize(...).`, cwe: 'CWE-79' }); }
}
function checkDomWriteOrInsertCall(node: ts.CallExpression, context: RuleContext): void {
  if (!ts.isPropertyAccessExpression(node.expression)) return;
  const m = node.expression.name.text;
  if (DOM_WRITE_METHODS.has(m) && node.expression.expression.getText(context.sourceFile) === 'document' && !hasHtmlSanitizerOrLiteral(node.arguments[0], context.sourceFile)) { context.reportDiagnostic({ node, message: `Potential XSS sink via document.`+m+`(...).`, suggestion: `Avoid document.`+m+` with dynamic input.`, cwe: 'CWE-79' }); }
  if (m === 'insertAdjacentHTML' && !hasHtmlSanitizerOrLiteral(node.arguments[1], context.sourceFile)) { context.reportDiagnostic({ node, message: `Potential XSS sink via insertAdjacentHTML.`, suggestion: `Sanitize HTML or use insertAdjacentText.`, cwe: 'CWE-79' }); }
}
function inspectXssNode(node: ts.Node, context: RuleContext): void {
  if (ts.isBinaryExpression(node)) { checkSinkAssignment(node, context); return; }
  if (ts.isJsxAttribute(node) && node.name.getText(context.sourceFile) === 'dangerouslySetInnerHTML') { checkDangerouslySetInnerHtml(node, context); return; }
  if (ts.isCallExpression(node)) { checkDomWriteOrInsertCall(node, context); }
}
export const xssSinksRule: AstRule = { id: 'xss-sink', name: 'DOM / JSX XSS Sink Detection', description: 'Detects unsafe HTML sinks.', defaultSeverity: 'high', cwe: 'CWE-79', visit: inspectXssNode };
