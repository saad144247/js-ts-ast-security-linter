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
    if (!partial) {
        return {
            ...exports.DEFAULT_CONFIG,
            extensions: [...exports.DEFAULT_CONFIG.extensions],
            ignorePatterns: [...exports.DEFAULT_CONFIG.ignorePatterns],
            rules: {
                'xss-sink': { ...exports.DEFAULT_CONFIG.rules['xss-sink'] },
                'unsafe-eval': { ...exports.DEFAULT_CONFIG.rules['unsafe-eval'] },
                'hardcoded-secrets': { ...exports.DEFAULT_CONFIG.rules['hardcoded-secrets'] },
                'unhandled-promise': { ...exports.DEFAULT_CONFIG.rules['unhandled-promise'] },
                'cyclomatic-complexity': { ...exports.DEFAULT_CONFIG.rules['cyclomatic-complexity'] }
            }
        };
    }
    const maxComplexity = typeof partial.maxComplexity === 'number' &&
        Number.isFinite(partial.maxComplexity) &&
        partial.maxComplexity >= 1
        ? Math.floor(partial.maxComplexity)
        : exports.DEFAULT_CONFIG.maxComplexity;
    const failOnSeverity = sanitizeSeverity(partial.failOnSeverity, exports.DEFAULT_CONFIG.failOnSeverity);
    const extensions = Array.isArray(partial.extensions) && partial.extensions.length > 0
        ? partial.extensions
            .filter((ext) => typeof ext === 'string' && ext.trim().length > 0)
            .map((ext) => (ext.startsWith('.') ? ext.trim() : `.${ext.trim()}`))
        : [...exports.DEFAULT_CONFIG.extensions];
    const ignorePatterns = Array.isArray(partial.ignorePatterns)
        ? partial.ignorePatterns.filter((p) => typeof p === 'string' && p.trim().length > 0)
        : [...exports.DEFAULT_CONFIG.ignorePatterns];
    const mergedRules = {};
    for (const ruleId of RULE_IDS) {
        const defaultRule = exports.DEFAULT_CONFIG.rules[ruleId];
        const overrideRule = partial.rules?.[ruleId];
        mergedRules[ruleId] = {
            enabled: typeof overrideRule?.enabled === 'boolean'
                ? overrideRule.enabled
                : Boolean(defaultRule.enabled),
            severity: sanitizeSeverity(overrideRule?.severity, defaultRule.severity ?? 'medium')
        };
    }
    return {
        maxComplexity,
        failOnSeverity,
        extensions,
        ignorePatterns,
        rules: mergedRules
    };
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