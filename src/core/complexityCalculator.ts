import * as ts from 'typescript';
import { FunctionComplexityMetric } from '../types/linter.js';
import { getNodeLocation } from './astParser.js';

type ComplexityTargetNode =
  | ts.FunctionDeclaration
  | ts.FunctionExpression
  | ts.ArrowFunction
  | ts.MethodDeclaration
  | ts.GetAccessorDeclaration
  | ts.SetAccessorDeclaration;

function isComplexityTarget(node: ts.Node): node is ComplexityTargetNode {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  );
}

function getFunctionDisplayName(node: ComplexityTargetNode, sourceFile: ts.SourceFile): string {
  if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) {
    if (node.name && ts.isIdentifier(node.name)) {
      return node.name.text;
    }
  }

  if (
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  ) {
    const prefix = ts.isGetAccessorDeclaration(node)
      ? 'get '
      : ts.isSetAccessorDeclaration(node)
      ? 'set '
      : '';
    return `${prefix}${node.name.getText(sourceFile)}`;
  }

  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    const parent = node.parent;
    if (parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
      return parent.name.text;
    }
    if (parent && ts.isPropertyAssignment(parent)) {
      return parent.name.getText(sourceFile);
    }
    if (parent && ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      return parent.left.getText(sourceFile);
    }
  }

  const loc = getNodeLocation(node, sourceFile);
  return `<anonymous@${loc.line}:${loc.column}>`;
}

export function calculateCyclomaticComplexity(
  fnNode: ComplexityTargetNode,
  sourceFile: ts.SourceFile
): number {
  let complexity = 1;

  function visitBranch(current: ts.Node): void {
    // Do not count decision points belonging to nested functions separately
    if (current !== fnNode && isComplexityTarget(current)) {
      return;
    }

    switch (current.kind) {
      case ts.SyntaxKind.IfStatement:
      case ts.SyntaxKind.ForStatement:
      case ts.SyntaxKind.ForInStatement:
      case ts.SyntaxKind.ForOfStatement:
      case ts.SyntaxKind.WhileStatement:
      case ts.SyntaxKind.DoStatement:
      case ts.SyntaxKind.CaseClause:
      case ts.SyntaxKind.CatchClause:
      case ts.SyntaxKind.ConditionalExpression:
        complexity += 1;
        break;
      case ts.SyntaxKind.BinaryExpression: {
        const bin = current as ts.BinaryExpression;
        if (
          bin.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
          bin.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
          bin.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
        ) {
          complexity += 1;
        }
        break;
      }
      default:
        break;
    }

    ts.forEachChild(current, visitBranch);
  }

  if (fnNode.body) {
    ts.forEachChild(fnNode.body, visitBranch);
  }

  return complexity;
}

export function analyzeFileComplexity(
  sourceFile: ts.SourceFile,
  maxComplexity: number
): FunctionComplexityMetric[] {
  const metrics: FunctionComplexityMetric[] = [];

  function walk(node: ts.Node): void {
    if (isComplexityTarget(node) && node.body) {
      const complexity = calculateCyclomaticComplexity(node, sourceFile);
      const loc = getNodeLocation(node, sourceFile);
      metrics.push({
        functionName: getFunctionDisplayName(node, sourceFile),
        filePath: sourceFile.fileName,
        line: loc.line,
        column: loc.column,
        complexity,
        maxAllowed: maxComplexity,
        exceeded: complexity > maxComplexity
      });
    }
    ts.forEachChild(node, walk);
  }

  ts.forEachChild(sourceFile, walk);
  return metrics;
}