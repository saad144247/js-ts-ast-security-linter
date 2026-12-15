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
exports.DEFAULT_CONFIG = exports.SEVERITY_RANK = void 0;
exports.mergeConfig = mergeConfig;
exports.loadConfig = loadConfig;
exports.shouldFailBuild = shouldFailBuild;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
exports.SEVERITY_RANK = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 4
};
exports.DEFAULT_CONFIG = {
    maxComplexity: 10,
    failOnSeverity: 'high',
    extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'],
    ignorePatterns: ['node_modules', 'dist', 'coverage', '.git'],
    rules: {
        'xss-sink': { enabled: true, severity: 'high' },
        'unsafe-eval': { enabled: true, severity: 'critical' },
        'hardcoded-secrets': { enabled: true, severity: 'critical' },
        'unhandled-promise': { enabled: true, severity: 'medium' },
        'cyclomatic-complexity': { enabled: true, severity: 'medium' }
    }
};
const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const RULE_IDS = [
    'xss-sink',
    'unsafe-eval',
    'hardcoded-secrets',
    'unhandled-promise',
    'cyclomatic-complexity'
];
function sanitizeSeverity(value, fallback) {
    if (typeof value === 'string' && VALID_SEVERITIES.has(value)) {
        return value;
    }
    return fallback;
}
function mergeConfig(partial) {
    const d = exports.DEFAULT_CONFIG;
    if (!partial)
        return { ...d, extensions: [...d.extensions], ignorePatterns: [...d.ignorePatterns], rules: { ...d.rules } };
    const num = (v, fb) => typeof v === 'number' && Number.isFinite(v) ? v : fb;
    const arr = (v, fb) => Array.isArray(v) ? v.map(String) : [...fb];
    return { ...d, maxComplexity: num(partial.maxComplexity, d.maxComplexity), failOnSeverity: partial.failOnSeverity ?? d.failOnSeverity, extensions: arr(partial.extensions, d.extensions), ignorePatterns: arr(partial.ignorePatterns, d.ignorePatterns), rules: { ...d.rules, ...(partial.rules ?? {}) } };
}
function loadConfig(configPath, cwd = process.cwd()) {
    const candidates = [];
    if (configPath) {
        candidates.push(path.resolve(cwd, configPath));
    }
    else {
        candidates.push(path.resolve(cwd, 'astguard.config.json'));
        candidates.push(path.resolve(cwd, '.astguardrc.json'));
    }
    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
            const rawContent = fs.readFileSync(candidate, 'utf8');
            const parsed = JSON.parse(rawContent);
            return mergeConfig(parsed);
        }
    }
    return mergeConfig(undefined);
}
function shouldFailBuild(countsBySeverity, threshold) {
    const minRank = exports.SEVERITY_RANK[threshold];
    for (const [sev, count] of Object.entries(countsBySeverity)) {
        if (count > 0 && exports.SEVERITY_RANK[sev] >= minRank) {
            return true;
        }
    }
    return false;
}
//# sourceMappingURL=loader.js.map