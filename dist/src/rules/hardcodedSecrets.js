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
const P = [/api[_-]?key/i, /secret/i, /password/i, /passwd/i, /pwd/i, /access[_-]?token/i, /auth[_-]?token/i, /bearer/i, /private[_-]?key/i, /client[_-]?secret/i, /aws[_-]?secret/i, /db[_-]?pass/i];
const SKIP = new Set(['changeme', 'change-me', 'your-api-key', 'example', 'placeholder', 'null', 'undefined', 'test', 'dummy', 'fake-secret', 'none', 'todo']);
const TOK = [/^sk-[A-Za-z0-9_-]{12,}$/, /^ghp_[A-Za-z0-9]{20,}$/, /^github_pat_[A-Za-z0-9_]{20,}$/, /^AKIA[0-9A-Z]{16}$/, /^xox[baprs]-[A-Za-z0-9-]{10,}$/, /^AIza[0-9A-Za-z_-]{25,}$/];
const badN = (n) => P.some((p) => p.test(n));
function badV(v) { const t = v.trim(); if (t.length < 6)
    return false; const lo = t.toLowerCase(); if (SKIP.has(lo) || lo.indexOf('process.env') === 0)
    return false; if (TOK.some((p) => p.test(t)))
    return true; return !(t.indexOf(' ') > -1 && t.split(' ').length > 2); }
const chk = (k, e, n, c) => { const v = e && (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) ? e.text : undefined; if (v && badN(k) && badV(v))
    c.reportDiagnostic({ node: n, message: 'Secret in ' + k, suggestion: 'Use env', cwe: 'CWE-798' }); };
exports.hardcodedSecretsRule = { id: 'hardcoded-secrets', name: 'Secrets', description: 'Secrets', defaultSeverity: 'critical', cwe: 'CWE-798', visit: (n, c) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name))
        chk(n.name.text, n.initializer, n, c); if (ts.isPropertyAssignment(n))
        chk(n.name.getText(c.sourceFile).replace(/[']/g, ''), n.initializer, n, c); if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left))
        chk(n.left.name.text, n.right, n, c); } };
//# sourceMappingURL=hardcodedSecrets.js.map