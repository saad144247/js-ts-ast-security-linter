#!/usr/bin/env node
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadConfig, mergeConfig } from '../config/loader.js';
import { runAnalysis } from '../core/ruleEngine.js';
import { formatReport } from '../reporters/formatter.js';
import { CliOptions, OutputFormat, Severity } from '../types/linter.js';

const VALID_FORMATS = new Set<OutputFormat>(['text', 'json', 'sarif']);
const VALID_SEVERITIES = new Set<Severity>(['low', 'medium', 'high', 'critical']);

export function parseCliArgs(argv: string[]): CliOptions {
  let targetPath: string | undefined;
  let configPath: string | undefined;
  let format: OutputFormat = 'text';
  let maxComplexity: number | undefined;
  let failOnSeverity: Severity | undefined;
  let outputFile: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }

    if (arg === '--config' || arg === '-c') {
      const next = argv[i + 1];
      if (!next) {
        throw new Error(`Missing value for ${arg}`);
      }
      configPath = next;
      i += 1;
      continue;
    }

    if (arg.startsWith('--config=')) {
      configPath = arg.slice('--config='.length);
      continue;
    }

    if (arg === '--format' || arg === '-f') {
      const next = argv[i + 1] as OutputFormat | undefined;
      if (!next || !VALID_FORMATS.has(next)) {
        throw new Error(`Invalid format '${next ?? ''}'. Expected one of: text, json, sarif`);
      }
      format = next;
      i += 1;
      continue;
    }

    if (arg.startsWith('--format=')) {
      const val = arg.slice('--format='.length) as OutputFormat;
      if (!VALID_FORMATS.has(val)) {
        throw new Error(`Invalid format '${val}'. Expected one of: text, json, sarif`);
      }
      format = val;
      continue;
    }

    if (arg === '--max-complexity') {
      const next = argv[i + 1];
      const parsed = Number(next);
      if (!next || !Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`Invalid --max-complexity value '${next ?? ''}'. Must be an integer >= 1.`);
      }
      maxComplexity = parsed;
      i += 1;
      continue;
    }

    if (arg.startsWith('--max-complexity=')) {
      const rawVal = arg.slice('--max-complexity='.length);
      const parsed = Number(rawVal);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`Invalid --max-complexity value '${rawVal}'. Must be an integer >= 1.`);
      }
      maxComplexity = parsed;
      continue;
    }

    if (arg === '--fail-on') {
      const next = argv[i + 1] as Severity | undefined;
      if (!next || !VALID_SEVERITIES.has(next)) {
        throw new Error(
          `Invalid --fail-on value '${next ?? ''}'. Expected one of: low, medium, high, critical`
        );
      }
      failOnSeverity = next;
      i += 1;
      continue;
    }

    if (arg.startsWith('--fail-on=')) {
      const val = arg.slice('--fail-on='.length) as Severity;
      if (!VALID_SEVERITIES.has(val)) {
        throw new Error(
          `Invalid --fail-on value '${val}'. Expected one of: low, medium, high, critical`
        );
      }
      failOnSeverity = val;
      continue;
    }

    if (arg === '--output' || arg === '-o') {
      const next = argv[i + 1];
      if (!next) {
        throw new Error(`Missing value for ${arg}`);
      }
      outputFile = next;
      i += 1;
      continue;
    }

    if (arg.startsWith('--output=')) {
      outputFile = arg.slice('--output='.length);
      continue;
    }

    if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    }

    if (!targetPath) {
      targetPath = arg;
    } else {
      throw new Error(`Unexpected extra positional argument: ${arg}`);
    }
  }

  return {
    targetPath: targetPath ?? '.',
    configPath,
    format,
    maxComplexity,
    failOnSeverity,
    outputFile
  };
}

export function printHelp(): void {
  const helpText = [
    'astguard - JS/TS Static Code Analyzer & Security Linter CLI',
    '',
    'Usage:',
    '  astguard <path> [options]',
    '',
    'Options:',
    '  -c, --config <file>          Path to JSON configuration file',
    '  -f, --format <text|json|sarif> Output format (default: text)',
    '      --max-complexity <n>     Cyclomatic complexity threshold (default: 10)',
    '      --fail-on <severity>     Minimum severity to exit non-zero (low|medium|high|critical)',
    '  -o, --output <file>          Write formatted output to a file in addition to stdout',
    '  -h, --help                   Show this help message'
  ].join('\n');
  process.stdout.write(`${helpText}\n`);
}

export function main(argv: string[] = process.argv.slice(2)): number {
  try {
    const options = parseCliArgs(argv);
    const loadedConfig = loadConfig(options.configPath);
    const effectiveConfig = mergeConfig({
      ...loadedConfig,
      maxComplexity: options.maxComplexity ?? loadedConfig.maxComplexity,
      failOnSeverity: options.failOnSeverity ?? loadedConfig.failOnSeverity
    });

    const report = runAnalysis(options.targetPath, effectiveConfig);
    const formatted = formatReport(report, options.format);

    if (options.outputFile) {
      const resolvedOut = path.resolve(process.cwd(), options.outputFile);
      fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
      fs.writeFileSync(resolvedOut, formatted, 'utf8');
    }

    process.stdout.write(`${formatted}\n`);

    return report.summary.shouldFailBuild ? 1 : 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[ASTGUARD ERROR] ${message}\n`);
    return 2;
  }
}

if (typeof require !== 'undefined' && require.main === module) {
  const exitCode = main();
  process.exit(exitCode);
}