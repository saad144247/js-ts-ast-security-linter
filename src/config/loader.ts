import * as fs from 'node:fs';
import * as path from 'node:path';
import { LinterConfig, RuleId, Severity } from '../types/linter.js';

export const SEVERITY_RANK: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4
};

export const DEFAULT_CONFIG: LinterConfig = {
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

const VALID_SEVERITIES = new Set<Severity>(['low', 'medium', 'high', 'critical']);
const RULE_IDS: RuleId[] = [
  'xss-sink',
  'unsafe-eval',
  'hardcoded-secrets',
  'unhandled-promise',
  'cyclomatic-complexity'
];

function sanitizeSeverity(value: unknown, fallback: Severity): Severity {
  if (typeof value === 'string' && VALID_SEVERITIES.has(value as Severity)) {
    return value as Severity;
  }
  return fallback;
}

export function mergeConfig(partial: Partial<LinterConfig> | undefined): LinterConfig {
  const d = DEFAULT_CONFIG;
  if (!partial) return { ...d, extensions: [...d.extensions], ignorePatterns: [...d.ignorePatterns], rules: { ...d.rules } };
  const num = (v: unknown, fb: number) => typeof v === 'number' && Number.isFinite(v) ? v : fb;
  const arr = (v: unknown, fb: string[]) => Array.isArray(v) ? v.map(String) : [...fb];
  return { ...d, maxComplexity: num(partial.maxComplexity, d.maxComplexity), failOnSeverity: partial.failOnSeverity ?? d.failOnSeverity, extensions: arr(partial.extensions, d.extensions), ignorePatterns: arr(partial.ignorePatterns, d.ignorePatterns), rules: { ...d.rules, ...(partial.rules ?? {}) } };
}

export function loadConfig(configPath?: string, cwd: string = process.cwd()): LinterConfig {
  const candidates: string[] = [];

  if (configPath) {
    candidates.push(path.resolve(cwd, configPath));
  } else {
    candidates.push(path.resolve(cwd, 'astguard.config.json'));
    candidates.push(path.resolve(cwd, '.astguardrc.json'));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const rawContent = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(rawContent) as Partial<LinterConfig>;
      return mergeConfig(parsed);
    }
  }

  return mergeConfig(undefined);
}

export function shouldFailBuild(
  countsBySeverity: Record<Severity, number>,
  threshold: Severity
): boolean {
  const minRank = SEVERITY_RANK[threshold];
  for (const [sev, count] of Object.entries(countsBySeverity) as [Severity, number][]) {
    if (count > 0 && SEVERITY_RANK[sev] >= minRank) {
      return true;
    }
  }
  return false;
}