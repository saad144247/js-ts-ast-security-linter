import * as ts from 'typescript';
import { FunctionComplexityMetric } from '../types/linter.js';
type ComplexityTargetNode = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction | ts.MethodDeclaration | ts.GetAccessorDeclaration | ts.SetAccessorDeclaration;
export declare function calculateCyclomaticComplexity(fn: ComplexityTargetNode, _sf?: ts.SourceFile): number;
export declare function analyzeFileComplexity(sourceFile: ts.SourceFile, maxComplexity: number): FunctionComplexityMetric[];
export {};
