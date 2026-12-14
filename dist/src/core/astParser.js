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
exports.getScriptKindFromFile = getScriptKindFromFile;
exports.parseSourceFile = parseSourceFile;
exports.getNodeLocation = getNodeLocation;
exports.getLineSnippet = getLineSnippet;
exports.discoverSourceFiles = discoverSourceFiles;
const fs = __importStar(require("node:fs"));
const path = __importStar(require("node:path"));
const ts = __importStar(require("typescript"));
function getScriptKindFromFile(filePath) {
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
function parseSourceFile(filePath, content) {
    const sourceText = content ?? fs.readFileSync(filePath, 'utf8');
    const scriptKind = getScriptKindFromFile(filePath);
    return ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, scriptKind);
}
function getNodeLocation(node, sourceFile) {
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
function getLineSnippet(sourceFile, lineNumber, maxLength = 140) {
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
function discoverSourceFiles(targetPath, extensions, ignorePatterns) {
    const resolvedTarget = path.resolve(targetPath);
    if (!fs.existsSync(resolvedTarget)) {
        throw new Error(`Target path does not exist: ${resolvedTarget}`);
    }
    const stat = fs.statSync(resolvedTarget);
    const allowedExtensions = new Set(extensions.map((e) => e.toLowerCase()));
    if (stat.isFile()) {
        return [resolvedTarget];
    }
    const collected = [];
    function shouldIgnore(entryName, fullPath) {
        return ignorePatterns.some((pattern) => {
            if (!pattern)
                return false;
            if (entryName === pattern)
                return true;
            const normalizedFull = fullPath.split(path.sep).join('/');
            const normalizedPattern = pattern.split(path.sep).join('/');
            return normalizedFull.includes(`/${normalizedPattern}/`) || normalizedFull.endsWith(`/${normalizedPattern}`);
        });
    }
    function walk(currentDir) {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        entries.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
            const fullPath = path.join(currentDir, entry.name);
            if (shouldIgnore(entry.name, fullPath)) {
                continue;
            }
            if (entry.isDirectory()) {
                walk(fullPath);
            }
            else if (entry.isFile()) {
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
//# sourceMappingURL=astParser.js.map