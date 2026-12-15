import * as ts from 'typescript';
import { AstRule, RuleContext } from '../types/linter.js';

const DYNAMIC_FN_CTORS = new Set(['Function', 'AsyncFunction', 'GeneratorFunction']);

function isStringLiteralArg(arg: ts.Expression | undefined): boolean {
  if (!arg) return false;
  return ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg);
}
function checkCallExpression(node: ts.CallExpression, context: RuleContext): void {
  const { reportDiagnostic } = context;
  if (ts.isIdentifier(node.expression) && node.expression.text === 'eval') {
    reportDiagnostic({ node, message: `Unsafe dynamic code execution detected via eval(...).`, suggestion: `Replace eval with explicit data parsing (such as JSON.parse) or a safe lookup map/dispatch table.`, cwe: 'CWE-95' });
    return;
  }
  if (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'eval') {
    reportDiagnostic({ node, message: `Unsafe dynamic code execution detected via `+node.expression.getText(context.sourceFile)+`(...).`, suggestion: `Avoid invoking eval through object or global references; refactor to static functions or JSON.parse.`, cwe: 'CWE-95' });
    return;
  }
  if (ts.isIdentifier(node.expression) && (node.expression.text === 'setTimeout' || node.expression.text === 'setInterval') && isStringLiteralArg(node.arguments[0])) {
    const fnName = node.expression.text;
    reportDiagnostic({ node, message: `Implicit eval detected in `+fnName+` called with a string argument.`, suggestion: `Pass a function reference or arrow function to `+fnName+` instead of a string literal.`, cwe: 'CWE-95' });
  }
}
function checkNewExpression(node: ts.NewExpression, context: RuleContext): void {
  const exprText = node.expression.getText(context.sourceFile);
  if (DYNAMIC_FN_CTORS.has(exprText) || exprText.endsWith('.Function')) {
    context.reportDiagnostic({ node, message: `Dynamic code generation detected via new `+exprText+`(...).`, suggestion: `Avoid constructing functions dynamically from strings; use explicit typed functions or a strategy map.`, cwe: 'CWE-94' });
  }
}
function inspectUnsafeEvalNode(node: ts.Node, context: RuleContext): void {
  if (ts.isCallExpression(node)) { checkCallExpression(node, context); return; }
  if (ts.isNewExpression(node)) { checkNewExpression(node, context); }
}
export const unsafeEvalRule: AstRule = { id: 'unsafe-eval', name: 'Unsafe Eval & Dynamic Code Execution', description: 'Detects eval(), new Function(), and string-based setTimeout/setInterval calls.', defaultSeverity: 'critical', cwe: 'CWE-95', visit: inspectUnsafeEvalNode };