#!/usr/bin/env node
import { CliOptions } from '../types/linter.js';
export declare function parseCliArgs(argv: string[]): CliOptions;
export declare function printHelp(): void;
export declare function main(argv?: string[]): number;
