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
exports.xssSinksRule = void 0;
const ts = __importStar(require("typescript"));
const DOM_HTML_SINKS = new Set(['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'srcdoc']);
const DOM_WRITE_METHODS = new Set(['write', 'writeln']);
function hasHtmlSanitizerOrLiteral(expr, sourceFile) {
    if (!expr)
        return true;
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr) || ts.isNumericLiteral(expr) || expr.kind === ts.SyntaxKind.TrueKeyword || expr.kind === ts.SyntaxKind.FalseKeyword)
        return true;
    const text = expr.getText(sourceFile);
    return /DOMPurify\.sanitize\s*\(/i.test(text) || /sanitizeHtml\s*\(/i.test(text);
}
function checkSinkAssignment(node, context) {
    if (node.operatorToken.kind !== ts.SyntaxKind.EqualsToken || !ts.isPropertyAccessExpression(node.left))
        return;
    const propName = node.left.name.text;
    if (DOM_HTML_SINKS.has(propName) && !hasHtmlSanitizerOrLiteral(node.right, context.sourceFile)) {
        context.reportDiagnostic({ node, message: `Potential DOM XSS sink via assignment to '` + propName + `' with unverified dynamic data.`, suggestion: `Sanitize HTML input with DOMPurify.sanitize(...) or assign to '.textContent' when rendering plain text.`, cwe: 'CWE-79' });
    }
}
function isSafeHtmlProp(prop, sourceFile) {
    return ts.isPropertyAssignment(prop) && prop.name.getText(sourceFile).replace(/['"']/g, '') === '__html' && hasHtmlSanitizerOrLiteral(prop.initializer, sourceFile);
}
function checkDangerouslySetInnerHtml(node, context) {
    const expr = node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : undefined;
    const isSafe = Boolean(expr && ts.isObjectLiteralExpression(expr) && expr.properties.some((p) => isSafeHtmlProp(p, context.sourceFile)));
    if (!isSafe) {
        context.reportDiagnostic({ node, message: `Potential React/JSX XSS sink via dangerouslySetInnerHTML.`, suggestion: `Avoid dangerouslySetInnerHTML or sanitize __html with DOMPurify.sanitize(...).`, cwe: 'CWE-79' });
    }
}
function checkDomWriteOrInsertCall(node, context) {
    if (!ts.isPropertyAccessExpression(node.expression))
        return;
    const m = node.expression.name.text;
    if (DOM_WRITE_METHODS.has(m) && node.expression.expression.getText(context.sourceFile) === 'document' && !hasHtmlSanitizerOrLiteral(node.arguments[0], context.sourceFile)) {
        context.reportDiagnostic({ node, message: `Potential XSS sink via document.` + m + `(...).`, suggestion: `Avoid document.` + m + ` with dynamic input.`, cwe: 'CWE-79' });
    }
    if (m === 'insertAdjacentHTML' && !hasHtmlSanitizerOrLiteral(node.arguments[1], context.sourceFile)) {
        context.reportDiagnostic({ node, message: `Potential XSS sink via insertAdjacentHTML.`, suggestion: `Sanitize HTML or use insertAdjacentText.`, cwe: 'CWE-79' });
    }
}
function inspectXssNode(node, context) {
    if (ts.isBinaryExpression(node)) {
        checkSinkAssignment(node, context);
        return;
    }
    if (ts.isJsxAttribute(node) && node.name.getText(context.sourceFile) === 'dangerouslySetInnerHTML') {
        checkDangerouslySetInnerHtml(node, context);
        return;
    }
    if (ts.isCallExpression(node)) {
        checkDomWriteOrInsertCall(node, context);
    }
}
exports.xssSinksRule = { id: 'xss-sink', name: 'DOM / JSX XSS Sink Detection', description: 'Detects unsafe HTML sinks.', defaultSeverity: 'high', cwe: 'CWE-79', visit: inspectXssNode };
//# sourceMappingURL=xssSinks.js.map