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
exports.hardcodedSecretsRule = void 0;
const ts = __importStar(require("typescript"));
const SECRET_IDENTIFIER_PATTERNS = [
    /api[_-]?key/i,
    /secret/i,
    /password/i,
    /passwd/i,
    /pwd/i,
    /access[_-]?token/i,
    /auth[_-]?token/i,
    /bearer/i,
    /private[_-]?key/i,
    /client[_-]?secret/i,
    /aws[_-]?secret/i,
    /db[_-]?pass/i
];
const PLACEHOLDER_VALUES = new Set([
    '',
    'changeme',
    'change-me',
    'your-api-key',
    'your_api_key',
    'example',
    'placeholder',
    'null',
    'undefined',
    'test',
    'dummy',
    'fake-secret',
    'none',
    'todo'
]);
const HIGH_ENTROPY_TOKEN_PATTERNS = [
    /^sk-[A-Za-z0-9_-]{12,}$/,
    /^ghp_[A-Za-z0-9]{20,}$/,
    /^github_pat_[A-Za-z0-9_]{20,}$/,
    /^AKIA[0-9A-Z]{16}$/,
    /^xox[baprs]-[A-Za-z0-9-]{10,}$/,
    /^AIza[0-9A-Za-z_-]{25,}$/
];
function isSuspiciousName(name) {
    return SECRET_IDENTIFIER_PATTERNS.some((pattern) => pattern.test(name));
}
function isSuspiciousLiteralValue(value) {
    const normalized = value.trim();
    if (normalized.length < 6) {
        return false;
    }
    const lower = normalized.toLowerCase();
    if (PLACEHOLDER_VALUES.has(lower) || lower.startsWith('process.env')) {
        return false;
    }
    if (HIGH_ENTROPY_TOKEN_PATTERNS.some((pattern) => pattern.test(normalized))) {
        return true;
    }
    // Reject obvious human sentences / spaces
    if (/\s/.test(normalized) && normalized.split(/\s+/).length > 2) {
        return false;
    }
    return true;
}
function getStringValue(expr) {
    if (!expr)
        return undefined;
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
        return expr.text;
    }
    return undefined;
}
function inspectHardcodedSecretsNode(node, context) {
    const { sourceFile, reportDiagnostic } = context;
    // 1. Variable declaration: const apiKey = "..."
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
        const varName = node.name.text;
        const literalValue = getStringValue(node.initializer);
        if (literalValue !== undefined &&
            isSuspiciousName(varName) &&
            isSuspiciousLiteralValue(literalValue)) {
            reportDiagnostic({
                node,
                message: `Hardcoded secret detected in variable '${varName}'.`,
                suggestion: `Move '${varName}' to an environment variable (e.g., process.env.${varName.toUpperCase()}) or a secret manager.`,
                cwe: 'CWE-798'
            });
        }
    }
    // 2. Object property assignment: { secret: "..." } or { apiKey: "..." }
    if (ts.isPropertyAssignment(node)) {
        const rawPropName = node.name.getText(sourceFile).replace(/['"`]/g, '');
        const literalValue = getStringValue(node.initializer);
        if (literalValue !== undefined &&
            isSuspiciousName(rawPropName) &&
            isSuspiciousLiteralValue(literalValue)) {
            reportDiagnostic({
                node,
                message: `Hardcoded secret detected in property '${rawPropName}'.`,
                suggestion: `Inject '${rawPropName}' from runtime configuration or environment variables instead of hardcoding credentials.`,
                cwe: 'CWE-798'
            });
        }
    }
    // 3. Direct assignment expression: config.apiKey = "..."
    if (ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left)) {
        const propName = node.left.name.text;
        const literalValue = getStringValue(node.right);
        if (literalValue !== undefined &&
            isSuspiciousName(propName) &&
            isSuspiciousLiteralValue(literalValue)) {
            reportDiagnostic({
                node,
                message: `Hardcoded secret assigned to '${node.left.getText(sourceFile)}'.`,
                suggestion: `Load '${propName}' from environment variables or a secure vault rather than embedding literal values in source code.`,
                cwe: 'CWE-798'
            });
        }
    }
}
exports.hardcodedSecretsRule = {
    id: 'hardcoded-secrets',
    name: 'Hardcoded Secrets & Credentials',
    description: 'Detects hardcoded API keys, tokens, passwords, and secrets in variables, object literals, and assignments.',
    defaultSeverity: 'critical',
    cwe: 'CWE-798',
    visit: inspectHardcodedSecretsNode
};
//# sourceMappingURL=hardcodedSecrets.js.map