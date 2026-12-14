import * as fs from 'node:fs';
import * as path from 'node:path';
import * as ts from 'typescript';
import { SourceLocation } from '../types/linter.js';

export function getScriptKindFromFile(filePath: string): ts.ScriptKind {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.ts':
      return ts.ScriptKind.TS;
    case '.tsx':
      return ts.ScriptKind.TSX;
    case '.jsx':
      return ts.ScriptKind.JSX;
    case '.mjs':
    case '.cjs':
    case '.js':
    default:
      return ts.ScriptKind.JS;
  }
}

export function parseSourceFile(filePath: string, content?: string): ts.SourceFile {
  const sourceText = content ?? fs.readFileSync(filePath, 'utf8');
  const scriptKind = getScriptKindFromFile(filePath);
  return ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKind
  );
}

export function getNodeLocation(node: ts.Node, sourceFile: ts.SourceFile): SourceLocation {
  const startPos = node.getStart(sourceFile, false);
  const endPos = node.getEnd();

  const startLc = ts.getLineAndCharacterOfPosition(sourceFile, startPos);
  const endLc = ts.getLineAndCharacterOfPosition(sourceFile, endPos);

  return {
    filePath: sourceFile.fileName,
    line: startLc.line + 1,
    column: startLc.character + 1,
    endLine: endLc.line + 1,
    endColumn: endLc.character + 1
  };
}

export function getLineSnippet(
  sourceFile: ts.SourceFile,
  lineNumber: number,
  maxLength: number = 140
): string | undefined {
  const lines = sourceFile.getFullText().split(/\r?\n/);
  if (lineNumber < 1 || lineNumber > lines.length) {
    return undefined;
  }
  const trimmed = lines[lineNumber - 1].trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLength - 3)}...`;
}

export function discoverSourceFiles(
  targetPath: string,
  extensions: string[],
  ignorePatterns: string[]
): string[] {
  const resolvedTarget = path.resolve(targetPath);
  if (!fs.existsSync(resolvedTarget)) {
    throw new Error(`Target path does not exist: ${resolvedTarget}`);
  }

  const stat = fs.statSync(resolvedTarget);
  const allowedExtensions = new Set(extensions.map((e) => e.toLowerCase()));

  if (stat.isFile()) {
    return [resolvedTarget];
  }

  const collected: string[] = [];

  function shouldIgnore(entryName: string, fullPath: string): boolean {
    return ignorePatterns.some((pattern) => {
      if (!pattern) return false;
      if (entryName === pattern) return true;
      const normalizedFull = fullPath.split(path.sep).join('/');
      const normalizedPattern = pattern.split(path.sep).join('/');
      return normalizedFull.includes(`/${normalizedPattern}/`) || normalizedFull.endsWith(`/${normalizedPattern}`);
    });
  }

  function walk(currentDir: string): void {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (shouldIgnore(entry.name, fullPath)) {
        continue;
      }

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (allowedExtensions.has(ext)) {
          collected.push(fullPath);
        }
      }
    }
  }

  walk(resolvedTarget);
  return collected;
}