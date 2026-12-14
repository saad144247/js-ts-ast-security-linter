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
exports.formatTextReport = formatTextReport;
exports.formatJsonReport = formatJsonReport;
exports.formatSarifReport = formatSarifReport;
exports.formatReport = formatReport;
const path = __importStar(require("node:path"));
function mapSeverityToSarifLevel(severity) {
    switch (severity) {
        case 'critical':
        case 'high':
            return 'error';
        case 'medium':
            return 'warning';
        case 'low':
        default:
            return 'note';
    }
}
function formatTextReport(report) {
    const lines = [];
    if (report.diagnostics.length === 0) {
        lines.push(`[ASTGUARD] Scanned ${report.summary.filesScanned} file(s) with 0 issues found.`);
        return lines.join('\n');
    }
    for (const diag of report.diagnostics) {
        const relPath = path.relative(process.cwd(), diag.location.filePath) || diag.location.filePath;
        const sevLabel = diag.severity.toUpperCase();
        const cweSuffix = diag.cwe ? ` (${diag.cwe})` : '';
        lines.push(`${relPath}:${diag.location.line}:${diag.location.column} - [${sevLabel}] ${diag.ruleId}${cweSuffix}: ${diag.message}`);
        if (diag.snippet) {
            lines.push(`    > ${diag.snippet}`);
        }
        lines.push(`    Fix: ${diag.suggestion}`);
    }
    lines.push('');
    lines.push(`Summary: ${report.summary.totalDiagnostics} issue(s) across ${report.summary.filesScanned} file(s) ` +
        `[critical: ${report.summary.countsBySeverity.critical}, ` +
        `high: ${report.summary.countsBySeverity.high}, ` +
        `medium: ${report.summary.countsBySeverity.medium}, ` +
        `low: ${report.summary.countsBySeverity.low}] | ` +
        `Gate failed: ${report.summary.shouldFailBuild ? 'YES' : 'NO'}`);
    return lines.join('\n');
}
function formatJsonReport(report) {
    return JSON.stringify(report, null, 2);
}
function formatSarifReport(report) {
    const uniqueRules = new Map();
    for (const d of report.diagnostics) {
        if (!uniqueRules.has(d.ruleId)) {
            uniqueRules.set(d.ruleId, d);
        }
    }
    const rules = Array.from(uniqueRules.values()).map((d) => ({
        id: d.ruleId,
        name: d.ruleName,
        shortDescription: {
            text: d.ruleName
        },
        fullDescription: {
            text: d.message
        },
        defaultConfiguration: {
            level: mapSeverityToSarifLevel(d.severity)
        },
        properties: {
            severity: d.severity,
            cwe: d.cwe
        }
    }));
    const results = report.diagnostics.map((d) => {
        const uriPath = (path.relative(process.cwd(), d.location.filePath) || d.location.filePath)
            .split(path.sep)
            .join('/');
        return {
            ruleId: d.ruleId,
            level: mapSeverityToSarifLevel(d.severity),
            message: {
                text: `${d.message} Suggestion: ${d.suggestion}`
            },
            locations: [
                {
                    physicalLocation: {
                        artifactLocation: {
                            uri: uriPath
                        },
                        region: {
                            startLine: Math.max(1, d.location.line),
                            startColumn: Math.max(1, d.location.column),
                            endLine: Math.max(1, d.location.endLine),
                            endColumn: Math.max(1, d.location.endColumn)
                        }
                    }
                }
            ],
            fixes: [
                {
                    description: {
                        text: d.suggestion
                    }
                }
            ],
            properties: {
                severity: d.severity,
                cwe: d.cwe
            }
        };
    });
    const sarifLog = {
        $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
        version: '2.1.0',
        runs: [
            {
                tool: {
                    driver: {
                        name: report.toolName,
                        version: report.toolVersion,
                        informationUri: 'https://github.com/example/js-ts-ast-security-linter',
                        rules
                    }
                },
                results
            }
        ]
    };
    return JSON.stringify(sarifLog, null, 2);
}
function formatReport(report, format) {
    switch (format) {
        case 'json':
            return formatJsonReport(report);
        case 'sarif':
            return formatSarifReport(report);
        case 'text':
        default:
            return formatTextReport(report);
    }
}
//# sourceMappingURL=formatter.js.map