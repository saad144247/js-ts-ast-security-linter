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
function parseCliArgs(argv) {
    let targetPath;
    let configPath;
    let format = 'text';
    let maxComplexity;
    let failOnSeverity;
    let outputFile;
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '--help' || arg === '-h') {
            printHelp();
            process.exit(0);
        }
        if (arg === '--config' || arg === '-c') {
            const next = argv[i + 1];
            if (!next) {
                throw new Error(`Missing value for ${arg}`);
            }
            configPath = next;
            i += 1;
            continue;
        }
        if (arg.startsWith('--config=')) {
            configPath = arg.slice('--config='.length);
            continue;
        }
        if (arg === '--format' || arg === '-f') {
            const next = argv[i + 1];
            if (!next || !VALID_FORMATS.has(next)) {
                throw new Error(`Invalid format '${next ?? ''}'. Expected one of: text, json, sarif`);
            }
            format = next;
            i += 1;
            continue;
        }
        if (arg.startsWith('--format=')) {
            const val = arg.slice('--format='.length);
            if (!VALID_FORMATS.has(val)) {
                throw new Error(`Invalid format '${val}'. Expected one of: text, json, sarif`);
            }
            format = val;
            continue;
        }
        if (arg === '--max-complexity') {
            const next = argv[i + 1];
            const parsed = Number(next);
            if (!next || !Number.isInteger(parsed) || parsed < 1) {
                throw new Error(`Invalid --max-complexity value '${next ?? ''}'. Must be an integer >= 1.`);
            }
            maxComplexity = parsed;
            i += 1;
            continue;
        }
        if (arg.startsWith('--max-complexity=')) {
            const rawVal = arg.slice('--max-complexity='.length);
            const parsed = Number(rawVal);
            if (!Number.isInteger(parsed) || parsed < 1) {
                throw new Error(`Invalid --max-complexity value '${rawVal}'. Must be an integer >= 1.`);
            }
            maxComplexity = parsed;
            continue;
        }
        if (arg === '--fail-on') {
            const next = argv[i + 1];
            if (!next || !VALID_SEVERITIES.has(next)) {
                throw new Error(`Invalid --fail-on value '${next ?? ''}'. Expected one of: low, medium, high, critical`);
            }
            failOnSeverity = next;
            i += 1;
            continue;
        }
        if (arg.startsWith('--fail-on=')) {
            const val = arg.slice('--fail-on='.length);
            if (!VALID_SEVERITIES.has(val)) {
                throw new Error(`Invalid --fail-on value '${val}'. Expected one of: low, medium, high, critical`);
            }
            failOnSeverity = val;
            continue;
        }
        if (arg === '--output' || arg === '-o') {
            const next = argv[i + 1];
            if (!next) {
                throw new Error(`Missing value for ${arg}`);
            }
            outputFile = next;
            i += 1;
            continue;
        }
        if (arg.startsWith('--output=')) {
            outputFile = arg.slice('--output='.length);
            continue;
        }
        if (arg.startsWith('-')) {
            throw new Error(`Unknown option: ${arg}`);
        }
        if (!targetPath) {
            targetPath = arg;
        }
        else {
            throw new Error(`Unexpected extra positional argument: ${arg}`);
        }
    }
    return {
        targetPath: targetPath ?? '.',
        configPath,
        format,
        maxComplexity,
        failOnSeverity,
        outputFile
    };
}
function printHelp() {
    const helpText = [
        'astguard - JS/TS Static Code Analyzer & Security Linter CLI',
        '',
        'Usage:',
        '  astguard <path> [options]',
        '',
        'Options:',
        '  -c, --config <file>          Path to JSON configuration file',
        '  -f, --format <text|json|sarif> Output format (default: text)',
        '      --max-complexity <n>     Cyclomatic complexity threshold (default: 10)',
        '      --fail-on <severity>     Minimum severity to exit non-zero (low|medium|high|critical)',
        '  -o, --output <file>          Write formatted output to a file in addition to stdout',
        '  -h, --help                   Show this help message'
    ].join('\n');
    process.stdout.write(`${helpText}\n`);
}
function main(argv = process.argv.slice(2)) {
    try {
        const options = parseCliArgs(argv);
        const loadedConfig = (0, loader_js_1.loadConfig)(options.configPath);
        const effectiveConfig = (0, loader_js_1.mergeConfig)({
            ...loadedConfig,
            maxComplexity: options.maxComplexity ?? loadedConfig.maxComplexity,
            failOnSeverity: options.failOnSeverity ?? loadedConfig.failOnSeverity
        });
        const report = (0, ruleEngine_js_1.runAnalysis)(options.targetPath, effectiveConfig);
        const formatted = (0, formatter_js_1.formatReport)(report, options.format);
        if (options.outputFile) {
            const resolvedOut = path.resolve(process.cwd(), options.outputFile);
            fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
            fs.writeFileSync(resolvedOut, formatted, 'utf8');
        }
        process.stdout.write(`${formatted}\n`);
        return report.summary.shouldFailBuild ? 1 : 0;
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        process.stderr.write(`[ASTGUARD ERROR] ${message}\n`);
        return 2;
    }
}
if (typeof require !== 'undefined' && require.main === module) {
    const exitCode = main();
    process.exit(exitCode);
}
//# sourceMappingURL=index.js.map