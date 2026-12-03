import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkIban, mod97, normalize, parseCsv, auditCsv, toMarkdown } from '../src/iban.mjs';

test('known valid IBANs (public examples)', () => {
  for (const v of ['DE89370400440532013000','GB82WEST12345698765432','FR1420041010050500013M02606','NL91ABNA0417164300','ES9121000418450200051332','BR1800360305000010009795493C1'])
    assert.equal(checkIban(v).status, 'ok', v);
});
test('mod97 is 1 for valid', () => assert.equal(mod97('DE89370400440532013000'), 1));
test('normalize strips spaces, dashes, case', () => assert.equal(normalize(' de89-3704 0044.0532 0130 00 '), 'DE89370400440532013000'));
test('spaces and lowercase are fixable', () => {
  const r = checkIban('gb82 west 1234 5698 7654 32');
  assert.equal(r.status, 'fixable'); assert.equal(r.normalized, 'GB82WEST12345698765432');
});
test('typo fails check digits', () => assert.match(checkIban('NL91ABNA0417164301').reason, /mod 97/));
test('wrong length', () => assert.match(checkIban('DE8937040044053201300').reason, /Length 21, but DE IBANs have 22/));
test('unknown country', () => assert.match(checkIban('XX00123').reason, /not in this tool/));
test('bad format', () => assert.equal(checkIban('12345').status, 'invalid'));
test('empty', () => assert.equal(checkIban('  ').status, 'empty'));
test('non-SEPA flag', () => { assert.equal(checkIban('BR1800360305000010009795493C1').sepa, false); assert.equal(checkIban('DE89370400440532013000').sepa, true); });
test('csv parser handles quotes and CRLF', () => {
  assert.deepEqual(parseCsv('a,b\r\n"x,1","he said ""hi"""\r\n'), [['a','b'],['x,1','he said "hi"']]);
});
test('missing column throws', () => assert.throws(() => auditCsv('a,b\n1,2\n'), /Column "iban" not found/));
test('custom column name, case-insensitive', () => assert.equal(auditCsv('Acct\nDE89370400440532013000\n', 'acct').summary.ok, 1));
test('duplicates found across formats', () => {
  const r = auditCsv('iban\nDE89370400440532013000\nde89 3704 0044 0532 0130 00\n');
  assert.equal(r.summary.duplicates, 1); assert.equal(r.results[1].duplicateOf, 2);
});
test('sample file summary', () => {
  const r = auditCsv(readFileSync(new URL('../examples/sample.csv', import.meta.url), 'utf8'));
  assert.deepEqual(r.summary, { rows: 10, ok: 4, fixable: 2, invalid: 3, empty: 1, duplicates: 1, nonSepa: 1 });
  assert.match(toMarkdown(r), /Duplicate of line 2/);
});
test('cli exit codes', () => {
  const cli = new URL('../src/cli.mjs', import.meta.url).pathname, s = new URL('../examples/sample.csv', import.meta.url).pathname;
  assert.equal(spawnSync('node', [cli, s]).status, 1);
  assert.equal(spawnSync('node', [cli]).status, 2);
});
