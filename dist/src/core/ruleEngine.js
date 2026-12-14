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
exports.BUILTIN_RULES = void 0;
exports.analyzeSourceText = analyzeSourceText;
exports.analyzeFile = analyzeFile;
exports.runAnalysis = runAnalysis;
const ts = __importStar(require("typescript"));
const loader_js_1 = require("../config/loader.js");
const astParser_js_1 = require("./astParser.js");
const complexityCalculator_js_1 = require("./complexityCalculator.js");
const xssSinks_js_1 = require("../rules/xssSinks.js");
const unsafeEval_js_1 = require("../rules/unsafeEval.js");
const hardcodedSecrets_js_1 = require("../rules/hardcodedSecrets.js");
const unhandledPromise_js_1 = require("../rules/unhandledPromise.js");
exports.BUILTIN_RULES = [
    xssSinks_js_1.xssSinksRule,
    unsafeEval_js_1.unsafeEvalRule,
    hardcodedSecrets_js_1.hardcodedSecretsRule,
    unhandledPromise_js_1.unhandledPromiseRule
];
function analyzeSourceText(filePath, sourceText, config, rules = exports.BUILTIN_RULES) {
    const sourceFile = (0, astParser_js_1.parseSourceFile)(filePath, sourceText);
    const diagnostics = [];
    const recordDiagnostic = (ruleId, ruleName, severity, cwe, params) => {
        const loc = (0, astParser_js_1.getNodeLocation)(params.node, sourceFile);
        diagnostics.push({
            ruleId,
            ruleName,
            message: params.message,
            suggestion: params.suggestion,
            severity,
            cwe,
            location: loc,
            snippet: (0, astParser_js_1.getLineSnippet)(sourceFile, loc.line)
        });
    };
    for (const rule of rules) {
        const ruleCfg = config.rules[rule.id];
        if (!ruleCfg || ruleCfg.enabled === false) {
            continue;
        }
        const effectiveSeverity = ruleCfg.severity ?? rule.defaultSeverity;
        const visitNode = (node) => {
            rule.visit(node, {
                sourceFile,
                filePath,
                config,
                effectiveSeverity,
                reportDiagnostic: (params) => recordDiagnostic(rule.id, rule.name, effectiveSeverity, params.cwe ?? rule.cwe, params)
            });
            ts.forEachChild(node, visitNode);
        };
        ts.forEachChild(sourceFile, visitNode);
    }
    const complexityRuleCfg = config.rules['cyclomatic-complexity'];
    const complexityEnabled = complexityRuleCfg?.enabled !== false;
    const complexityMetrics = (0, complexityCalculator_js_1.analyzeFileComplexity)(sourceFile, config.maxComplexity);
    if (complexityEnabled) {
        const complexitySeverity = complexityRuleCfg?.severity ?? 'medium';
        for (const metric of complexityMetrics) {
            if (metric.exceeded) {
                diagnostics.push({
                    ruleId: 'cyclomatic-complexity',
                    ruleName: 'Cyclomatic Complexity Bottleneck',
                    message: `Function '${metric.functionName}' has cyclomatic complexity ${metric.complexity}, exceeding threshold ${metric.maxAllowed}.`,
                    suggestion: `Decompose '${metric.functionName}' into smaller cohesive helpers or use early returns and lookup tables to lower branching.`,
                    severity: complexitySeverity,
                    location: {
                        filePath,
                        line: metric.line,
                        column: metric.column,
                        endLine: metric.line,
                        endColumn: metric.column + metric.functionName.length
                    },
                    snippet: (0, astParser_js_1.getLineSnippet)(sourceFile, metric.line)
                });
            }
        }
    }
    diagnostics.sort((a, b) => {
        if (a.location.line !== b.location.line) {
            return a.location.line - b.location.line;
        }
        return a.location.column - b.location.column;
    });
    return {
        filePath,
        diagnostics,
        complexityMetrics
    };
}
function analyzeFile(filePath, config, rules = exports.BUILTIN_RULES) {
    const sourceFile = (0, astParser_js_1.parseSourceFile)(filePath);
    return analyzeSourceText(filePath, sourceFile.getFullText(), config, rules);
}
function runAnalysis(targetPath, config, rules = exports.BUILTIN_RULES) {
    const filesToScan = (0, astParser_js_1.discoverSourceFiles)(targetPath, config.extensions, config.ignorePatterns);
    const fileResults = [];
    const allDiagnostics = [];
    const countsBySeverity = {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0
    };
    let exceededComplexityCount = 0;
    for (const file of filesToScan) {
        const result = analyzeFile(file, config, rules);
        fileResults.push(result);
        for (const metric of result.complexityMetrics) {
            if (metric.exceeded) {
                exceededComplexityCount += 1;
            }
        }
        for (const diag of result.diagnostics) {
            allDiagnostics.push(diag);
            countsBySeverity[diag.severity] += 1;
        }
    }
    const failBuild = (0, loader_js_1.shouldFailBuild)(countsBySeverity, config.failOnSeverity);
    return {
        toolName: 'astguard',
        toolVersion: '1.0.0',
        generatedAt: new Date().toISOString(),
        targetPath,
        summary: {
            filesScanned: filesToScan.length,
            totalDiagnostics: allDiagnostics.length,
            countsBySeverity,
            exceededComplexityCount,
            shouldFailBuild: failBuild
        },
        files: fileResults,
        diagnostics: allDiagnostics
    };
}
//# sourceMappingURL=ruleEngine.js.map