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
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const loader_1 = require("../src/config/loader");
const ruleEngine_1 = require("../src/core/ruleEngine");
const formatter_1 = require("../src/reporters/formatter");
const index_1 = require("../src/cli/index");
describe('End-to-End Directory Analysis, Reporters, Config, and CLI Exit Codes', () => {
    let tempDir;
    beforeEach(() => {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astguard-e2e-'));
    });
    afterEach(() => {
        fs.rmSync(tempDir, { recursive: true, force: true });
    });
    test('scans directory recursively, respects ignorePatterns, and produces valid JSON and SARIF reports', () => {
        const srcDir = path.join(tempDir, 'src');
        const ignoredDir = path.join(tempDir, 'node_modules');
        fs.mkdirSync(srcDir, { recursive: true });
        fs.mkdirSync(ignoredDir, { recursive: true });
        fs.writeFileSync(path.join(srcDir, 'auth.ts'), `const secretToken = 'ghp_1234567890abcdefghijklmnopqrstuvwx';\nexport const token = secretToken;\n`, 'utf8');
        fs.writeFileSync(path.join(ignoredDir, 'ignored.ts'), `eval("1 + 1");\n`, 'utf8');
        const config = (0, loader_1.mergeConfig)({
            failOnSeverity: 'critical'
        });
        const report = (0, ruleEngine_1.runAnalysis)(srcDir, config);
        expect(report.summary.filesScanned).toBe(1);
        expect(report.summary.totalDiagnostics).toBe(1);
        expect(report.summary.countsBySeverity.critical).toBe(1);
        expect(report.summary.shouldFailBuild).toBe(true);
        const textOut = (0, formatter_1.formatTextReport)(report);
        expect(textOut).toContain('hardcoded-secrets');
        expect(textOut).toContain('Gate failed: YES');
        const jsonOut = (0, formatter_1.formatJsonReport)(report);
        const parsedJson = JSON.parse(jsonOut);
        expect(parsedJson.summary.totalDiagnostics).toBe(1);
        const sarifOut = (0, formatter_1.formatSarifReport)(report);
        const parsedSarif = JSON.parse(sarifOut);
        expect(parsedSarif.version).toBe('2.1.0');
        expect(parsedSarif.runs[0].tool.driver.name).toBe('astguard');
        expect(parsedSarif.runs[0].results).toHaveLength(1);
        expect(parsedSarif.runs[0].results[0].ruleId).toBe('hardcoded-secrets');
    });
    test('loads custom config file and returns exit code 0 when no threshold issues exist', () => {
        const cleanFile = path.join(tempDir, 'clean.ts');
        const customConfigFile = path.join(tempDir, 'custom.config.json');
        fs.writeFileSync(cleanFile, `export function add(a: number, b: number): number {\n  return a + b;\n}\n`, 'utf8');
        fs.writeFileSync(customConfigFile, JSON.stringify({
            maxComplexity: 5,
            failOnSeverity: 'high'
        }), 'utf8');
        const loaded = (0, loader_1.loadConfig)(customConfigFile, tempDir);
        expect(loaded.maxComplexity).toBe(5);
        expect(loaded.failOnSeverity).toBe('high');
        const exitCode = (0, index_1.main)([
            cleanFile,
            '--config',
            customConfigFile,
            '--format',
            'sarif'
        ]);
        expect(exitCode).toBe(0);
    });
    test('returns exit code 1 in CI mode when issues meet or exceed failOnSeverity', () => {
        const badFile = path.join(tempDir, 'bad.js');
        fs.writeFileSync(badFile, `eval("console.log('pwned')");\n`, 'utf8');
        const exitCode = (0, index_1.main)([badFile, '--fail-on', 'critical', '--format', 'json']);
        expect(exitCode).toBe(1);
    });
});
//# sourceMappingURL=analyzer.test.js.map