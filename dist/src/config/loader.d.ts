import { LinterConfig, Severity } from '../types/linter.js';
export declare const SEVERITY_RANK: Record<Severity, number>;
export declare const DEFAULT_CONFIG: LinterConfig;
export declare function mergeConfig(partial: Partial<LinterConfig> | undefined): LinterConfig;
export declare function loadConfig(configPath?: string, cwd?: string): LinterConfig;
export declare function shouldFailBuild(countsBySeverity: Record<Severity, number>, threshold: Severity): boolean;
