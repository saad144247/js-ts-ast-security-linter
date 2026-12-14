import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { loadConfig, mergeConfig } from '../src/config/loader';
import { runAnalysis } from '../src/core/ruleEngine';
import { formatJsonReport, formatSarifReport, formatTextReport } from '../src/reporters/formatter';
import { main as runCli } from '../src/cli/index';

describe('End-to-End Directory Analysis, Reporters, Config, and CLI Exit Codes', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astguard-e2e-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  test('scans directory recursively, respects ignorePatterns, and produces valid JSON and SARIF reports', () => {
    const srcDir = path.join(tempDir, 'src');
    const ignoredDir = path.join(tempDir, 'node_modules');
    fs.mkdirSync(srcDir, { recursive: true });
    fs.mkdirSync(ignoredDir, { recursive: true });

    fs.writeFileSync(
      path.join(srcDir, 'auth.ts'),
      `const secretToken = 'ghp_1234567890abcdefghijklmnopqrstuvwx';\nexport const token = secretToken;\n`,
      'utf8'
    );
    fs.writeFileSync(
      path.join(ignoredDir, 'ignored.ts'),
      `eval("1 + 1");\n`,
      'utf8'
    );

    const config = mergeConfig({
      failOnSeverity: 'critical'
    });

    const report = runAnalysis(srcDir, config);
    expect(report.summary.filesScanned).toBe(1);
    expect(report.summary.totalDiagnostics).toBe(1);
    expect(report.summary.countsBySeverity.critical).toBe(1);
    expect(report.summary.shouldFailBuild).toBe(true);

    const textOut = formatTextReport(report);
    expect(textOut).toContain('hardcoded-secrets');
    expect(textOut).toContain('Gate failed: YES');

    const jsonOut = formatJsonReport(report);
    const parsedJson = JSON.parse(jsonOut);
    expect(parsedJson.summary.totalDiagnostics).toBe(1);

    const sarifOut = formatSarifReport(report);
    const parsedSarif = JSON.parse(sarifOut);
    expect(parsedSarif.version).toBe('2.1.0');
    expect(parsedSarif.runs[0].tool.driver.name).toBe('astguard');
    expect(parsedSarif.runs[0].results).toHaveLength(1);
    expect(parsedSarif.runs[0].results[0].ruleId).toBe('hardcoded-secrets');
  });

  test('loads custom config file and returns exit code 0 when no threshold issues exist', () => {
    const cleanFile = path.join(tempDir, 'clean.ts');
    const customConfigFile = path.join(tempDir, 'custom.config.json');

    fs.writeFileSync(
      cleanFile,
      `export function add(a: number, b: number): number {\n  return a + b;\n}\n`,
      'utf8'
    );
    fs.writeFileSync(
      customConfigFile,
      JSON.stringify({
        maxComplexity: 5,
        failOnSeverity: 'high'
      }),
      'utf8'
    );

    const loaded = loadConfig(customConfigFile, tempDir);
    expect(loaded.maxComplexity).toBe(5);
    expect(loaded.failOnSeverity).toBe('high');

    const exitCode = runCli([
      cleanFile,
      '--config',
      customConfigFile,
      '--format',
      'sarif'
    ]);
    expect(exitCode).toBe(0);
  });

  test('returns exit code 1 in CI mode when issues meet or exceed failOnSeverity', () => {
    const badFile = path.join(tempDir, 'bad.js');
    fs.writeFileSync(badFile, `eval("console.log('pwned')");\n`, 'utf8');

    const exitCode = runCli([badFile, '--fail-on', 'critical', '--format', 'json']);
    expect(exitCode).toBe(1);
  });
});