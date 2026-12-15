#!/usr/bin/env node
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
exports.parseCliArgs = parseCliArgs;
exports.printHelp = printHelp;
exports.main = main;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const loader_js_1 = require("../config/loader.js");
const ruleEngine_js_1 = require("../core/ruleEngine.js");
const formatter_js_1 = require("../reporters/formatter.js");
const VALID_FORMATS = new Set(['text', 'json', 'sarif']);
const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
function take(argv, i, flag) { const next = argv[i + 1]; if (!next)
    throw new Error('Missing value for ' + flag); return { value: next, nextIndex: i + 1 }; }
function pFmt(raw) { if (!raw || !VALID_FORMATS.has(raw))
    throw new Error('Invalid format: ' + String(raw ?? '')); return raw; }
function pSev(raw, flag) { if (!raw || !VALID_SEVERITIES.has(raw))
    throw new Error('Invalid ' + flag + ' value: ' + String(raw ?? '')); return raw; }
function pMax(raw) { const n = Number(raw); if (!raw || !Number.isInteger(n) || n < 1)
    throw new Error('Invalid --max-complexity: ' + String(raw ?? '')); return n; }
function pairFlag(argv, i, s) { const a = argv[i]; if (a === '--help' || a === '-h') {
    printHelp();
    process.exit(0);
} const M = { '--config': v => s.configPath = v, '-c': v => s.configPath = v, '--format': v => s.format = pFmt(v), '-f': v => s.format = pFmt(v), '--max-complexity': v => s.maxComplexity = pMax(v), '--fail-on': v => s.failOnSeverity = pSev(v, '--fail-on'), '--output': v => s.outputFile = v, '-o': v => s.outputFile = v }; if (!M[a])
    return -1; const t = take(argv, i, a); M[a](t.value); return t.nextIndex; }
function eqFlag(a, s) { if (a.startsWith('--config=')) {
    s.configPath = a.slice(9);
    return true;
} if (a.startsWith('--format=')) {
    s.format = pFmt(a.slice(9));
    return true;
} if (a.startsWith('--max-complexity=')) {
    s.maxComplexity = pMax(a.slice(17));
    return true;
} if (a.startsWith('--fail-on=')) {
    s.failOnSeverity = pSev(a.slice(10), '--fail-on');
    return true;
} if (a.startsWith('--output=')) {
    s.outputFile = a.slice(9);
    return true;
} return false; }
function parseCliArgs(argv) { const s = { format: 'text' }; for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const nxt = pairFlag(argv, i, s);
    if (nxt !== -1) {
        i = nxt;
        continue;
    }
    if (eqFlag(a, s))
        continue;
    if (a.startsWith('-'))
        throw new Error('Unknown option: ' + a);
    if (s.targetPath)
        throw new Error('Unexpected arg: ' + a);
    s.targetPath = a;
} return { ...s, targetPath: s.targetPath ?? '.' }; }
function printHelp() { process.stdout.write('astguard - JS/TS Static Code Analyzer & Security Linter CLI\n\nUsage:\n  astguard <path> [options]\n\nOptions:\n  -c, --config <file>          Path to JSON configuration file\n  -f, --format <text|json|sarif> Output format (default: text)\n      --max-complexity <n>     Cyclomatic complexity threshold (default: 10)\n      --fail-on <severity>     Minimum severity to exit non-zero (low|medium|high|critical)\n  -o, --output <file>          Write formatted output to a file in addition to stdout\n  -h, --help                   Show this help message\n'); }
function main(argv = process.argv.slice(2)) { try {
    const o = parseCliArgs(argv);
    const loaded = (0, loader_js_1.loadConfig)(o.configPath);
    const eff = (0, loader_js_1.mergeConfig)({ ...loaded, maxComplexity: o.maxComplexity ?? loaded.maxComplexity, failOnSeverity: o.failOnSeverity ?? loaded.failOnSeverity });
    const report = (0, ruleEngine_js_1.runAnalysis)(o.targetPath, eff);
    const out = (0, formatter_js_1.formatReport)(report, o.format);
    if (o.outputFile) {
        const p = path.resolve(process.cwd(), o.outputFile);
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, out, 'utf8');
    }
    process.stdout.write(out + '\n');
    return report.summary.shouldFailBuild ? 1 : 0;
}
catch (err) {
    process.stderr.write('[ASTGUARD ERROR] ' + (err instanceof Error ? err.message : String(err)) + '\n');
    return 2;
} }
if (typeof require !== 'undefined' && require.main === module) {
    process.exit(main());
}
//# sourceMappingURL=index.js.map