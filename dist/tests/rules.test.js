"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const loader_1 = require("../src/config/loader");
const ruleEngine_1 = require("../src/core/ruleEngine");
const complexityCalculator_1 = require("../src/core/complexityCalculator");
const astParser_1 = require("../src/core/astParser");
describe('AST Security & Maintainability Rules', () => {
    const baseConfig = (0, loader_1.mergeConfig)({
        maxComplexity: 4,
        failOnSeverity: 'high'
    });
    test('detects XSS sinks in innerHTML, document.write, and JSX dangerouslySetInnerHTML', () => {
        const code = `
      function renderWidget(userHtml: string, plainText: string) {
        const el = document.getElementById('app');
        if (el) {
          el.innerHTML = userHtml;
          el.textContent = plainText;
        }
        document.write(userHtml);
      }

      function BadComponent({ raw }: { raw: string }) {
        return <div dangerouslySetInnerHTML={{ __html: raw }} />;
      }
    `;
        const result = (0, ruleEngine_1.analyzeSourceText)('/virtual/xss.tsx', code, baseConfig);
        const xssDiagnostics = result.diagnostics.filter((d) => d.ruleId === 'xss-sink');
        expect(xssDiagnostics.length).toBe(3);
        expect(xssDiagnostics[0].location.line).toBe(5);
        expect(xssDiagnostics[1].location.line).toBe(8);
        expect(xssDiagnostics[2].location.line).toBe(12);
        expect(xssDiagnostics.every((d) => d.cwe === 'CWE-79')).toBe(true);
    });
    test('allows sanitized HTML via DOMPurify.sanitize', () => {
        const code = `
      declare const DOMPurify: { sanitize(input: string): string };
      function renderSafe(dirty: string) {
        const box = document.getElementById('safe');
        if (box) {
          box.innerHTML = DOMPurify.sanitize(dirty);
        }
      }
    `;
        const result = (0, ruleEngine_1.analyzeSourceText)('/virtual/safe-xss.ts', code, baseConfig);
        const xssDiagnostics = result.diagnostics.filter((d) => d.ruleId === 'xss-sink');
        expect(xssDiagnostics).toHaveLength(0);
    });
    test('detects unsafe eval, new Function, and string setTimeout', () => {
        const code = `
      function runDynamic(expr: string, body: string) {
        eval(expr);
        const fn = new Function('a', body);
        setTimeout('console.log(1)', 100);
        return fn;
      }
    `;
        const result = (0, ruleEngine_1.analyzeSourceText)('/virtual/eval.ts', code, baseConfig);
        const evalDiagnostics = result.diagnostics.filter((d) => d.ruleId === 'unsafe-eval');
        expect(evalDiagnostics).toHaveLength(3);
        expect(evalDiagnostics[0].location.line).toBe(3);
        expect(evalDiagnostics[1].location.line).toBe(4);
        expect(evalDiagnostics[2].location.line).toBe(5);
    });
    test('detects hardcoded secrets while ignoring safe env lookups', () => {
        const code = `
      const stripeSecretKey = 'sk_live_9876543210abcdef123456';
      const dbPassword = 'SuperSecretPassword123!';
      const envKey = process.env.STRIPE_SECRET_KEY;
      const clientConfig = {
        apiKey: 'AIzaSyDummyKeyForTesting1234567890'
      };
      void envKey;
      void clientConfig;
    `;
        const result = (0, ruleEngine_1.analyzeSourceText)('/virtual/secrets.ts', code, baseConfig);
        const secretDiagnostics = result.diagnostics.filter((d) => d.ruleId === 'hardcoded-secrets');
        expect(secretDiagnostics).toHaveLength(3);
        expect(secretDiagnostics.map((d) => d.location.line)).toEqual([2, 3, 6]);
    });
    test('detects floating promise calls and unguarded await expressions', () => {
        const code = `
      declare const api: { fetch(url: string): Promise<string> };
      async function loadData(url: string) {
        api.fetch(url);
        const raw = await api.fetch(url);
        return raw;
      }
    `;
        const result = (0, ruleEngine_1.analyzeSourceText)('/virtual/promises.ts', code, baseConfig);
        const promiseDiagnostics = result.diagnostics.filter((d) => d.ruleId === 'unhandled-promise');
        expect(promiseDiagnostics).toHaveLength(2);
        expect(promiseDiagnostics[0].location.line).toBe(4);
        expect(promiseDiagnostics[1].location.line).toBe(5);
    });
    test('computes cyclomatic complexity accurately and flags bottlenecks', () => {
        const code = `
      function evaluateScore(a: number, b: number, flag: boolean): number {
        let score = 0;
        if (a > 0 && flag) {
          score += 1;
        } else if (b > 0 || !flag) {
          score += 2;
        }
        for (let i = 0; i < 3; i++) {
          score += i;
        }
        return score ?? 0;
      }
    `;
        const sf = (0, astParser_1.parseSourceFile)('/virtual/complexity.ts', code);
        const fnDecl = sf.statements[0];
        expect(fnDecl).toBeDefined();
        const complexity = (0, complexityCalculator_1.calculateCyclomaticComplexity)(fnDecl, sf);
        // Base 1 + if(1) + &&(1) + else if(1) + ||(1) + for(1) + ??(1) = 7
        expect(complexity).toBe(7);
        const analysis = (0, ruleEngine_1.analyzeSourceText)('/virtual/complexity.ts', code, baseConfig);
        const complexityDiags = analysis.diagnostics.filter((d) => d.ruleId === 'cyclomatic-complexity');
        expect(complexityDiags).toHaveLength(1);
        expect(complexityDiags[0].message).toContain('evaluateScore');
        expect(complexityDiags[0].message).toContain('7');
    });
});
//# sourceMappingURL=rules.test.js.map