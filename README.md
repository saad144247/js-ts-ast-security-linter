# JS/TS Static Code Analyzer & Security Linter CLI (`astguard`)

[![Repository](https://img.shields.io/badge/GitHub-saad144247%2Fjs--ts--ast--security--linter-181717?logo=github)](https://github.com/saad144247/js-ts-ast-security-linter)
[![TypeScript](https://img.shields.io/badge/TypeScript-AST%20Compiler%20API-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Runtime-Node.js-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/Tests-Jest%20Unit%20%26%20E2E-C21325?logo=jest&logoColor=white)](https://jestjs.io/)

A static analysis and security linting CLI built with **Node.js**, the **TypeScript Compiler API (AST)**, **Jest**, and **CI/CD** workflows. It traverses JavaScript and TypeScript abstract syntax trees to detect security anti-patterns, unhandled promise risks, and cyclomatic complexity bottlenecks, reporting exact line/column diagnostics with refactoring guidance and exporting **Text**, **JSON**, or **SARIF 2.1.0**.

---

## Key Capabilities

- **TypeScript Compiler API AST Engine**: Parses `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, and `.cjs` files into full TypeScript ASTs with 1-based line, column, and source snippet reporting.
- **Security & Reliability Rules**:
  - **DOM / JSX XSS Sinks (`xss-sink`, `CWE-79`)**: Flags assignments to `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `srcdoc`, DOM write sinks (`document.write`, `document.writeln`, `insertAdjacentHTML`), and JSX `dangerouslySetInnerHTML`, while recognizing sanitization helpers such as `DOMPurify.sanitize(...)` and `sanitizeHtml(...)`.
  - **Unsafe Eval & Dynamic Code Execution (`unsafe-eval`, `CWE-95` / `CWE-94`)**: Flags `eval(...)`, property/global `eval` calls, `new Function(...)` / `AsyncFunction` / `GeneratorFunction`, and string-based `setTimeout` / `setInterval` invocations.
  - **Hardcoded Secrets (`hardcoded-secrets`, `CWE-798`)**: Flags credential-like identifiers (`apiKey`, `secret`, `password`, `token`, `privateKey`, etc.) bound to string literals or high-entropy token patterns (`sk-...`, `ghp_...`, `AKIA...`, `AIza...`, `xox...`), while ignoring `process.env` reads and common placeholders.
  - **Unhandled Promise Rejection Risk (`unhandled-promise`, `CWE-755` / `CWE-252`)**: Flags floating async/network/DB/promise calls without `.catch(...)` and `await` expressions outside `try/catch` blocks.
- **Cyclomatic Complexity Analysis (`cyclomatic-complexity`)**: Computes branching complexity per function, method, getter/setter, and arrow/function expression, flagging functions that exceed `maxComplexity`.
- **CI-Ready Reporters & Exit Codes**:
  - Outputs human-readable **Text**, structured **JSON**, or **SARIF 2.1.0** (`--output <file>` supported).
  - Exit codes: `0` (pass), `1` (threshold/gate failure based on `failOnSeverity`), `2` (CLI, config, or target path error).

---

## Architecture

```text
src/
├── cli/index.ts                # CLI argument parsing, help output, file export, and exit codes
├── config/loader.ts            # Default config, JSON config loading, normalization, and severity gate
├── core/
│   ├── astParser.ts            # File discovery, ignore filtering, AST parsing, and line/column positions
│   ├── complexityCalculator.ts # Per-function cyclomatic complexity calculation
│   └── ruleEngine.ts           # AST traversal, rule execution, complexity checks, and report aggregation
├── rules/
│   ├── xssSinks.ts             # XSS sink AST rule
│   ├── unsafeEval.ts           # Unsafe eval & dynamic code AST rule
│   ├── hardcodedSecrets.ts     # Hardcoded credential AST rule
│   └── unhandledPromise.ts     # Floating promise & unguarded await AST rule
├── reporters/formatter.ts      # Text, JSON, and SARIF 2.1.0 report formatters
├── types/linter.ts             # Shared TypeScript interfaces for rules, diagnostics, and CLI options
└── index.ts                    # Public programmatic API exports
```

Quick Start & Verification

# 1. Install dependencies
npm install

# 2. Compile TypeScript to dist/
npm run build

# 3. Run unit and end-to-end tests
npm test

# 4. Run CLI against a target directory or file
node dist/src/cli/index.js src --format text --max-complexity 40 --fail-on high

Example CLI Options

node dist/src/cli/index.js <path> \
  --config astguard.config.json \
  --format sarif \
  --max-complexity 10 \
  --fail-on high \
  --output reports/astguard.sarif

Repository
GitHub: https://github.com/saad144247/js-ts-ast-security-linter

