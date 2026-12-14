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
function getFunctionDisplayName(node, sourceFile) {
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) {
        if (node.name && ts.isIdentifier(node.name)) {
            return node.name.text;
        }
    }
    if (ts.isMethodDeclaration(node) ||
        ts.isGetAccessorDeclaration(node) ||
        ts.isSetAccessorDeclaration(node)) {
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
    const loc = (0, astParser_js_1.getNodeLocation)(node, sourceFile);
    return `<anonymous@${loc.line}:${loc.column}>`;
}
function calculateCyclomaticComplexity(fnNode, sourceFile) {
    let complexity = 1;
    function visitBranch(current) {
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
                const bin = current;
                if (bin.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
                    bin.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
                    bin.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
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