import * as ts from 'typescript';
import { SourceLocation } from '../types/linter.js';
export declare function getScriptKindFromFile(filePath: string): ts.ScriptKind;
export declare function parseSourceFile(filePath: string, content?: string): ts.SourceFile;
export declare function getNodeLocation(node: ts.Node, sourceFile: ts.SourceFile): SourceLocation;
export declare function getLineSnippet(sourceFile: ts.SourceFile, lineNumber: number, maxLength?: number): string | undefined;
export declare function discoverSourceFiles(targetPath: string, extensions: string[], ignorePatterns: string[]): string[];
