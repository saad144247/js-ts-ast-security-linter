"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.unhandledPromiseRule = void 0;
const ts = __importStar(require("typescript"));
function isPromiseChainOrCall(expr) {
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
function isInsideTryCatch(node) {
    let current = node.parent;
    while (current) {
        if (ts.isTryStatement(current) && current.catchClause) {
            return true;
        }
        // Stop crossing into a separate function boundary where try/catch does not guard async rejections
        if (ts.isFunctionDeclaration(current) ||
            ts.isFunctionExpression(current) ||
            ts.isArrowFunction(current) ||
            ts.isMethodDeclaration(current)) {
            return false;
        }
        current = current.parent;
    }
    return false;
}
function looksLikePromiseReturningCall(callExpr) {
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
        return /^(fetch|load|save|send|post|put|patch|del|delete|query|exec|execute|connect|login|logout|sync|upload|download|process|runAsync)/.test(method);
    }
    return false;
}
function inspectUnhandledPromiseNode(node, context) {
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
exports.unhandledPromiseRule = {
    id: 'unhandled-promise',
    name: 'Unhandled Promise Rejection Risk',
    description: 'Detects floating promise calls without .catch() and unguarded await expressions outside try/catch blocks.',
    defaultSeverity: 'medium',
    cwe: 'CWE-755',
    visit: inspectUnhandledPromiseNode
};
//# sourceMappingURL=unhandledPromise.js.map