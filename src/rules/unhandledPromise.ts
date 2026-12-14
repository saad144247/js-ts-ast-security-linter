import * as ts from 'typescript';
import { AstRule, RuleContext } from '../types/linter.js';

function isPromiseChainOrCall(expr: ts.Expression): boolean {
  if (!ts.isCallExpression(expr)) {
    return false;
  }

  if (ts.isPropertyAccessExpression(expr.expression)) {
    const methodName = expr.expression.name.text;
    if (methodName === 'catch' || methodName === 'finally') {
      return true;
    }
    if (methodName === 'then') {
      // .then(onFulfilled, onRejected) has a rejection handler as second argument
      return expr.arguments.length >= 2 && expr.arguments[1].kind !== ts.SyntaxKind.UndefinedKeyword;
    }
  }

  const exprText = expr.expression.getText();
  if (exprText.startsWith('Promise.')) {
    return false;
  }

  return false;
}

function isInsideTryCatch(node: ts.Node): boolean {
  let current: ts.Node | undefined = node.parent;
  while (current) {
    if (ts.isTryStatement(current) && current.catchClause) {
      return true;
    }
    // Stop crossing into a separate function boundary where try/catch does not guard async rejections
    if (
      ts.isFunctionDeclaration(current) ||
      ts.isFunctionExpression(current) ||
      ts.isArrowFunction(current) ||
      ts.isMethodDeclaration(current)
    ) {
      return false;
    }
    current = current.parent;
  }
  return false;
}

function looksLikePromiseReturningCall(callExpr: ts.CallExpression): boolean {
  const calleeText = callExpr.expression.getText();
  const asyncLikePatterns = [
    /^fetch\b/,
    /\.fetch\b/,
    /axios\./,
    /\.query\b/,
    /\.execute\b/,
    /\.save\b/,
    /\.findOne\b/,
    /\.findMany\b/,
    /\.create\b/,
    /\.update\b/,
    /\.delete\b/,
    /\.send\b/,
    /\.request\b/,
    /Promise\.(all|allSettled|any|race)\b/,
    /fs\.promises\./
  ];

  if (asyncLikePatterns.some((re) => re.test(calleeText))) {
    return true;
  }

  if (ts.isPropertyAccessExpression(callExpr.expression)) {
    const method = callExpr.expression.name.text;
    return /^(fetch|load|save|send|post|put|patch|del|delete|query|exec|execute|connect|login|logout|sync|upload|download|process|runAsync)/.test(
      method
    );
  }

  return false;
}

function inspectUnhandledPromiseNode(node: ts.Node, context: RuleContext): void {
  const { reportDiagnostic } = context;

  // 1. Floating promise expression statement: asyncFn(); or fetch(...);
  if (ts.isExpressionStatement(node)) {
    const expr = node.expression;
    if (ts.isCallExpression(expr) && !isPromiseChainOrCall(expr) && looksLikePromiseReturningCall(expr)) {
      reportDiagnostic({
        node: expr,
        message: `Floating promise call '${expr.getText(context.sourceFile)}' lacks '.catch(...)' or 'await'.`,
        suggestion: `Await the promise inside a 'try { ... } catch (err) { ... }' block or attach a '.catch(...)' rejection handler.`,
        cwe: 'CWE-252'
      });
    }
  }

  // 2. Unawaited call inside an async function returning/ignoring a promise without try/catch
  if (ts.isAwaitExpression(node)) {
    if (!isInsideTryCatch(node)) {
      reportDiagnostic({
        node,
        message: `'await' expression is not wrapped in a 'try/catch' block.`,
        suggestion: `Wrap 'await ${node.expression.getText(context.sourceFile)}' in a 'try/catch' block or handle errors explicitly.`,
        cwe: 'CWE-755'
      });
    }
  }
}

export const unhandledPromiseRule: AstRule = {
  id: 'unhandled-promise',
  name: 'Unhandled Promise Rejection Risk',
  description: 'Detects floating promise calls without .catch() and unguarded await expressions outside try/catch blocks.',
  defaultSeverity: 'medium',
  cwe: 'CWE-755',
  visit: inspectUnhandledPromiseNode
};