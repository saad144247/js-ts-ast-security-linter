import * as ts from 'typescript';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type RuleId = 'xss-sink' | 'unsafe-eval' | 'hardcoded-secrets' | 'unhandled-promise' | 'cyclomatic-complexity';
export type OutputFormat = 'text' | 'json' | 'sarif';
export interface RuleOverrideConfig {
    enabled?: boolean;
    severity?: Severity;
}
export interface LinterConfig {
    maxComplexity: number;
    failOnSeverity: Severity;
    extensions: string[];
    ignorePatterns: string[];
    rules: Record<RuleId, RuleOverrideConfig>;
}
export interface SourceLocation {
    filePath: string;
    line: number;
    column: number;
    endLine: number;
    endColumn: number;
}
export interface LintDiagnostic {
    ruleId: RuleId;
    ruleName: string;
    message: string;
    suggestion: string;
    severity: Severity;
    cwe?: string;
    location: SourceLocation;
    snippet?: string;
}
export interface FunctionComplexityMetric {
    functionName: string;
    filePath: string;
    line: number;
    column: number;
    complexity: number;
    maxAllowed: number;
    exceeded: boolean;
}
export interface FileAnalysisResult {
    filePath: string;
    diagnostics: LintDiagnostic[];
    complexityMetrics: FunctionComplexityMetric[];
}
export interface AnalysisSummary {
    filesScanned: number;
    totalDiagnostics: number;
    countsBySeverity: Record<Severity, number>;
    exceededComplexityCount: number;
    shouldFailBuild: boolean;
}
export interface AnalysisReport {
    toolName: string;
    toolVersion: string;
    generatedAt: string;
    targetPath: string;
    summary: AnalysisSummary;
    files: FileAnalysisResult[];
    diagnostics: LintDiagnostic[];
}
export interface RuleContext {
    sourceFile: ts.SourceFile;
    filePath: string;
    config: LinterConfig;
    effectiveSeverity: Severity;
    reportDiagnostic: (params: {
        node: ts.Node;
        message: string;
        suggestion: string;
        cwe?: string;
    }) => void;
}
export interface AstRule {
    id: RuleId;
    name: string;
    description: string;
    defaultSeverity: Severity;
    cwe?: string;
    visit: (node: ts.Node, context: RuleContext) => void;
}
export interface CliOptions {
    targetPath: string;
    configPath?: string;
    format: OutputFormat;
    maxComplexity?: number;
    failOnSeverity?: Severity;
    outputFile?: string;
}
