import { AnalysisReport, AstRule, FileAnalysisResult, LinterConfig } from '../types/linter.js';
export declare const BUILTIN_RULES: AstRule[];
export declare function analyzeSourceText(filePath: string, sourceText: string, config: LinterConfig, rules?: AstRule[]): FileAnalysisResult;
export declare function analyzeFile(filePath: string, config: LinterConfig, rules?: AstRule[]): FileAnalysisResult;
export declare function runAnalysis(targetPath: string, config: LinterConfig, rules?: AstRule[]): AnalysisReport;
