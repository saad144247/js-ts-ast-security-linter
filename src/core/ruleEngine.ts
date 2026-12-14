import * as ts from 'typescript';
import {
  AnalysisReport,
  AstRule,
  FileAnalysisResult,
  LinterConfig,
  LintDiagnostic,
  RuleId,
  Severity
} from '../types/linter.js';
import { shouldFailBuild } from '../config/loader.js';
import { discoverSourceFiles, getLineSnippet, getNodeLocation, parseSourceFile } from './astParser.js';
import { analyzeFileComplexity } from './complexityCalculator.js';
import { xssSinksRule } from '../rules/xssSinks.js';
import { unsafeEvalRule } from '../rules/unsafeEval.js';
import { hardcodedSecretsRule } from '../rules/hardcodedSecrets.js';
import { unhandledPromiseRule } from '../rules/unhandledPromise.js';

export const BUILTIN_RULES: AstRule[] = [
  xssSinksRule,
  unsafeEvalRule,
  hardcodedSecretsRule,
  unhandledPromiseRule
];

export function analyzeSourceText(
  filePath: string,
  sourceText: string,
  config: LinterConfig,
  rules: AstRule[] = BUILTIN_RULES
): FileAnalysisResult {
  const sourceFile = parseSourceFile(filePath, sourceText);
  const diagnostics: LintDiagnostic[] = [];

  const recordDiagnostic = (
    ruleId: RuleId,
    ruleName: string,
    severity: Severity,
    cwe: string | undefined,
    params: {
      node: ts.Node;
      message: string;
      suggestion: string;
    }
  ): void => {
    const loc = getNodeLocation(params.node, sourceFile);
    diagnostics.push({
      ruleId,
      ruleName,
      message: params.message,
      suggestion: params.suggestion,
      severity,
      cwe,
      location: loc,
      snippet: getLineSnippet(sourceFile, loc.line)
    });
  };

  for (const rule of rules) {
    const ruleCfg = config.rules[rule.id];
    if (!ruleCfg || ruleCfg.enabled === false) {
      continue;
    }

    const effectiveSeverity: Severity = ruleCfg.severity ?? rule.defaultSeverity;

    const visitNode = (node: ts.Node): void => {
      rule.visit(node, {
        sourceFile,
        filePath,
        config,
        effectiveSeverity,
        reportDiagnostic: (params) =>
          recordDiagnostic(rule.id, rule.name, effectiveSeverity, params.cwe ?? rule.cwe, params)
      });
      ts.forEachChild(node, visitNode);
    };

    ts.forEachChild(sourceFile, visitNode);
  }

  const complexityRuleCfg = config.rules['cyclomatic-complexity'];
  const complexityEnabled = complexityRuleCfg?.enabled !== false;
  const complexityMetrics = analyzeFileComplexity(sourceFile, config.maxComplexity);

  if (complexityEnabled) {
    const complexitySeverity: Severity =
      complexityRuleCfg?.severity ?? 'medium';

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
          snippet: getLineSnippet(sourceFile, metric.line)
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

export function analyzeFile(
  filePath: string,
  config: LinterConfig,
  rules: AstRule[] = BUILTIN_RULES
): FileAnalysisResult {
  const sourceFile = parseSourceFile(filePath);
  return analyzeSourceText(filePath, sourceFile.getFullText(), config, rules);
}

export function runAnalysis(
  targetPath: string,
  config: LinterConfig,
  rules: AstRule[] = BUILTIN_RULES
): AnalysisReport {
  const filesToScan = discoverSourceFiles(
    targetPath,
    config.extensions,
    config.ignorePatterns
  );

  const fileResults: FileAnalysisResult[] = [];
  const allDiagnostics: LintDiagnostic[] = [];

  const countsBySeverity: Record<Severity, number> = {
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

  const failBuild = shouldFailBuild(countsBySeverity, config.failOnSeverity);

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