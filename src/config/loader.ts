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
  if (!partial) {
    return {
      ...DEFAULT_CONFIG,
      extensions: [...DEFAULT_CONFIG.extensions],
      ignorePatterns: [...DEFAULT_CONFIG.ignorePatterns],
      rules: {
        'xss-sink': { ...DEFAULT_CONFIG.rules['xss-sink'] },
        'unsafe-eval': { ...DEFAULT_CONFIG.rules['unsafe-eval'] },
        'hardcoded-secrets': { ...DEFAULT_CONFIG.rules['hardcoded-secrets'] },
        'unhandled-promise': { ...DEFAULT_CONFIG.rules['unhandled-promise'] },
        'cyclomatic-complexity': { ...DEFAULT_CONFIG.rules['cyclomatic-complexity'] }
      }
    };
  }

  const maxComplexity =
    typeof partial.maxComplexity === 'number' &&
    Number.isFinite(partial.maxComplexity) &&
    partial.maxComplexity >= 1
      ? Math.floor(partial.maxComplexity)
      : DEFAULT_CONFIG.maxComplexity;

  const failOnSeverity = sanitizeSeverity(
    partial.failOnSeverity,
    DEFAULT_CONFIG.failOnSeverity
  );

  const extensions =
    Array.isArray(partial.extensions) && partial.extensions.length > 0
      ? partial.extensions
          .filter((ext): ext is string => typeof ext === 'string' && ext.trim().length > 0)
          .map((ext) => (ext.startsWith('.') ? ext.trim() : `.${ext.trim()}`))
      : [...DEFAULT_CONFIG.extensions];

  const ignorePatterns = Array.isArray(partial.ignorePatterns)
    ? partial.ignorePatterns.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    : [...DEFAULT_CONFIG.ignorePatterns];

  const mergedRules = {} as LinterConfig['rules'];
  for (const ruleId of RULE_IDS) {
    const defaultRule = DEFAULT_CONFIG.rules[ruleId];
    const overrideRule = partial.rules?.[ruleId];
    mergedRules[ruleId] = {
      enabled:
        typeof overrideRule?.enabled === 'boolean'
          ? overrideRule.enabled
          : Boolean(defaultRule.enabled),
      severity: sanitizeSeverity(
        overrideRule?.severity,
        defaultRule.severity ?? 'medium'
      )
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