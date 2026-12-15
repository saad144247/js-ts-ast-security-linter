"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateCyclomaticComplexity = calculateCyclomaticComplexity;
exports.analyzeFileComplexity = analyzeFileComplexity;
const ts = __importStar(require("typescript"));
const astParser_js_1 = require("./astParser.js");
function isComplexityTarget(node) {
    return (ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isMethodDeclaration(node) ||
        ts.isGetAccessorDeclaration(node) ||
        ts.isSetAccessorDeclaration(node));
}
const nm = (x, sf) => x.name?.getText(sf) ?? '<anonymous>';
const exprNm = (p, sf) => p && ts.isPropertyAssignment(p) ? p.name.getText(sf) : p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) ? p.name.text : '<anonymous>';
function getFunctionDisplayName(x, sf) { if (ts.isFunctionDeclaration(x) || ts.isMethodDeclaration(x))
    return nm(x, sf); if (ts.isConstructorDeclaration(x))
    return 'constructor'; if (ts.isGetAccessorDeclaration(x))
    return 'get ' + nm(x, sf); if (ts.isSetAccessorDeclaration(x))
    return 'set ' + nm(x, sf); return exprNm(x.parent, sf); }
function calculateCyclomaticComplexity(fn, _sf) { let complexity = 1; const BR = new Set([ts.SyntaxKind.IfStatement, ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForInStatement, ts.SyntaxKind.ForOfStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement, ts.SyntaxKind.CaseClause, ts.SyntaxKind.CatchClause, ts.SyntaxKind.ConditionalExpression]); const NS = new Set([ts.SyntaxKind.FunctionDeclaration, ts.SyntaxKind.FunctionExpression, ts.SyntaxKind.ArrowFunction, ts.SyntaxKind.MethodDeclaration, ts.SyntaxKind.GetAccessor, ts.SyntaxKind.SetAccessor, ts.SyntaxKind.Constructor]); const w = (cur) => { if (cur !== fn && NS.has(cur.kind))
    return; if (BR.has(cur.kind) || (ts.isBinaryExpression(cur) && (cur.operatorToken.kind === ts.SyntaxKind.BarBarToken || cur.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || cur.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)))
    complexity += 1; ts.forEachChild(cur, w); }; ts.forEachChild(fn, w); return complexity; }
function analyzeFileComplexity(sourceFile, maxComplexity) {
    const metrics = [];
    function walk(node) {
        if (isComplexityTarget(node) && node.body) {
            const complexity = calculateCyclomaticComplexity(node, sourceFile);
            const loc = (0, astParser_js_1.getNodeLocation)(node, sourceFile);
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
//# sourceMappingURL=complexityCalculator.js.map