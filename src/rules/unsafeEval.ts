import * as ts from 'typescript';
import { AstRule, RuleContext } from '../types/linter.js';

function isStringLiteralArg(arg: ts.Expression | undefined): boolean {
  if (!arg) return false;
  return ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg);
}

function inspectUnsafeEvalNode(node: ts.Node, context: RuleContext): void {
  const { reportDiagnostic } = context;

  // 1. Direct eval(...) or globalThis.eval(...) / window.eval(...)
  if (ts.isCallExpression(node)) {
    if (ts.isIdentifier(node.expression) && node.expression.text === 'eval') {
      reportDiagnostic({
        node,
        message: `Unsafe dynamic code execution detected via 'eval(...)'.`,
        suggestion: `Replace 'eval' with explicit data parsing (such as 'JSON.parse') or a safe lookup map/dispatch table.`,
        cwe: 'CWE-95'
      });
      return;
    }

    if (
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'eval'
    ) {
      reportDiagnostic({
        node,
        message: `Unsafe dynamic code execution detected via '${node.expression.getText(context.sourceFile)}(...)'.`,
        suggestion: `Avoid invoking 'eval' through object or global references; refactor to static functions or 'JSON.parse'.`,
        cwe: 'CWE-95'
      });
      return;
    }

    // 2. setTimeout / setInterval with string code argument
    if (ts.isIdentifier(node.expression)) {
      const fnName = node.expression.text;
      if (fnName === 'setTimeout' || fnName === 'setInterval') {
        const firstArg = node.arguments[0];
        if (firstArg && isStringLiteralArg(firstArg)) {
          reportDiagnostic({
            node,
            message: `Implicit eval detected in '${fnName}' called with a string argument.`,
            suggestion: `Pass a function reference or arrow function to '${fnName}' instead of a string literal.`,
            cwe: 'CWE-95'
          });
        }
      }
    }
  }

  // 3. new Function(...) or new AsyncFunction(...) or new GeneratorFunction(...)
  if (ts.isNewExpression(node)) {
    const exprText = node.expression.getText(context.sourceFile);
    if (
      exprText === 'Function' ||
      exprText === 'AsyncFunction' ||
      exprText === 'GeneratorFunction' ||
      exprText.endsWith('.Function')
    ) {
      reportDiagnostic({
        node,
        message: `Dynamic code generation detected via 'new ${exprText}(...)'.`,
        suggestion: `Avoid constructing functions dynamically from strings; use explicit typed functions or a strategy map.`,
        cwe: 'CWE-94'
      });
    }
  }
}

export const unsafeEvalRule: AstRule = {
  id: 'unsafe-eval',
  name: 'Unsafe Eval & Dynamic Code Execution',
  description: 'Detects eval(), new Function(), and string-based setTimeout/setInterval calls.',
  defaultSeverity: 'critical',
  cwe: 'CWE-95',
  visit: inspectUnsafeEvalNode
};