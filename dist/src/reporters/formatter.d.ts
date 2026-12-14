import { AnalysisReport, OutputFormat } from '../types/linter.js';
export declare function formatTextReport(report: AnalysisReport): string;
export declare function formatJsonReport(report: AnalysisReport): string;
export declare function formatSarifReport(report: AnalysisReport): string;
export declare function formatReport(report: AnalysisReport, format: OutputFormat): string;
