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

const nm=(x:ComplexityTargetNode,sf:ts.SourceFile)=>x.name?.getText(sf)??'<anonymous>';
const exprNm=(p:ts.Node|undefined,sf:ts.SourceFile)=>p&&ts.isPropertyAssignment(p)?p.name.getText(sf):p&&ts.isVariableDeclaration(p)&&ts.isIdentifier(p.name)?p.name.text:'<anonymous>';
function getFunctionDisplayName(x:ComplexityTargetNode,sf:ts.SourceFile):string{if(ts.isFunctionDeclaration(x)||ts.isMethodDeclaration(x))return nm(x,sf);if(ts.isConstructorDeclaration(x))return 'constructor';if(ts.isGetAccessorDeclaration(x))return 'get '+nm(x,sf);if(ts.isSetAccessorDeclaration(x))return 'set '+nm(x,sf);return exprNm(x.parent,sf);}
export function calculateCyclomaticComplexity(fn:ComplexityTargetNode,_sf?:ts.SourceFile):number{let complexity=1;const BR=new Set([ts.SyntaxKind.IfStatement,ts.SyntaxKind.ForStatement,ts.SyntaxKind.ForInStatement,ts.SyntaxKind.ForOfStatement,ts.SyntaxKind.WhileStatement,ts.SyntaxKind.DoStatement,ts.SyntaxKind.CaseClause,ts.SyntaxKind.CatchClause,ts.SyntaxKind.ConditionalExpression]);const NS=new Set([ts.SyntaxKind.FunctionDeclaration,ts.SyntaxKind.FunctionExpression,ts.SyntaxKind.ArrowFunction,ts.SyntaxKind.MethodDeclaration,ts.SyntaxKind.GetAccessor,ts.SyntaxKind.SetAccessor,ts.SyntaxKind.Constructor]);const w=(cur:ts.Node)=>{if(cur!==fn&&NS.has(cur.kind))return;if(BR.has(cur.kind)||(ts.isBinaryExpression(cur)&&(cur.operatorToken.kind===ts.SyntaxKind.BarBarToken||cur.operatorToken.kind===ts.SyntaxKind.AmpersandAmpersandToken||cur.operatorToken.kind===ts.SyntaxKind.QuestionQuestionToken)))complexity+=1;ts.forEachChild(cur,w);};ts.forEachChild(fn,w);return complexity;}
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