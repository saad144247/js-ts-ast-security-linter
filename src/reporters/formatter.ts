import * as path from 'node:path';
import { AnalysisReport, LintDiagnostic, OutputFormat, Severity } from '../types/linter.js';

function mapSeverityToSarifLevel(severity: Severity): 'error' | 'warning' | 'note' {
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

export function formatTextReport(report: AnalysisReport): string {
  const lines: string[] = [];

  if (report.diagnostics.length === 0) {
    lines.push(
      `[ASTGUARD] Scanned ${report.summary.filesScanned} file(s) with 0 issues found.`
    );
    return lines.join('\n');
  }

  for (const diag of report.diagnostics) {
    const relPath = path.relative(process.cwd(), diag.location.filePath) || diag.location.filePath;
    const sevLabel = diag.severity.toUpperCase();
    const cweSuffix = diag.cwe ? ` (${diag.cwe})` : '';
    lines.push(
      `${relPath}:${diag.location.line}:${diag.location.column} - [${sevLabel}] ${diag.ruleId}${cweSuffix}: ${diag.message}`
    );
    if (diag.snippet) {
      lines.push(`    > ${diag.snippet}`);
    }
    lines.push(`    Fix: ${diag.suggestion}`);
  }

  lines.push('');
  lines.push(
    `Summary: ${report.summary.totalDiagnostics} issue(s) across ${report.summary.filesScanned} file(s) ` +
      `[critical: ${report.summary.countsBySeverity.critical}, ` +
      `high: ${report.summary.countsBySeverity.high}, ` +
      `medium: ${report.summary.countsBySeverity.medium}, ` +
      `low: ${report.summary.countsBySeverity.low}] | ` +
      `Gate failed: ${report.summary.shouldFailBuild ? 'YES' : 'NO'}`
  );

  return lines.join('\n');
}

export function formatJsonReport(report: AnalysisReport): string {
  return JSON.stringify(report, null, 2);
}

interface SarifResult {
  ruleId: string;
  level: 'error' | 'warning' | 'note';
  message: {
    text: string;
  };
  locations: Array<{
    physicalLocation: {
      artifactLocation: {
        uri: string;
      };
      region: {
        startLine: number;
        startColumn: number;
        endLine: number;
        endColumn: number;
      };
    };
  }>;
  fixes?: Array<{
    description: {
      text: string;
    };
  }>;
  properties: {
    severity: Severity;
    cwe?: string;
  };
}

export function formatSarifReport(report: AnalysisReport): string {
  const uniqueRules = new Map<string, LintDiagnostic>();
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

  const results: SarifResult[] = report.diagnostics.map((d) => {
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

export function formatReport(report: AnalysisReport, format: OutputFormat): string {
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