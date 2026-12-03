#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { auditCsv, toMarkdown } from './iban.mjs';
const a = process.argv.slice(2), file = a.find(x => !x.startsWith('--'));
const ci = a.indexOf('--column'), column = ci >= 0 ? a[ci + 1] : 'iban';
if (!file) { console.error('Usage: node src/cli.mjs <file.csv> [--column iban] [--json]'); process.exit(2); }
let r;
try { r = auditCsv(readFileSync(file, 'utf8'), column); } catch (e) { console.error(e.message); process.exit(2); }
console.log(a.includes('--json') ? JSON.stringify(r, null, 2) : toMarkdown(r));
process.exit(r.summary.invalid || r.summary.empty ? 1 : 0);
