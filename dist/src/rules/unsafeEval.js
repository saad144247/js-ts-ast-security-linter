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
exports.unsafeEvalRule = void 0;
const ts = __importStar(require("typescript"));
function isStringLiteralArg(arg) {
    if (!arg)
        return false;
    return ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg);
}
function inspectUnsafeEvalNode(node, context) {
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
        if (ts.isPropertyAccessExpression(node.expression) &&
            node.expression.name.text === 'eval') {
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
        if (exprText === 'Function' ||
            exprText === 'AsyncFunction' ||
            exprText === 'GeneratorFunction' ||
            exprText.endsWith('.Function')) {
            reportDiagnostic({
                node,
                message: `Dynamic code generation detected via 'new ${exprText}(...)'.`,
                suggestion: `Avoid constructing functions dynamically from strings; use explicit typed functions or a strategy map.`,
                cwe: 'CWE-94'
            });
        }
    }
}
exports.unsafeEvalRule = {
    id: 'unsafe-eval',
    name: 'Unsafe Eval & Dynamic Code Execution',
    description: 'Detects eval(), new Function(), and string-based setTimeout/setInterval calls.',
    defaultSeverity: 'critical',
    cwe: 'CWE-95',
    visit: inspectUnsafeEvalNode
};
//# sourceMappingURL=unsafeEval.js.map