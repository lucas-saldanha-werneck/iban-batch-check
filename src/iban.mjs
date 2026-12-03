// IBAN lengths from the public SWIFT IBAN registry (subset: EU/EEA, UK, CH, a few others).
export const LENGTHS = {
  AD:24, AT:20, BE:16, BG:22, BR:29, CH:21, CY:28, CZ:24, DE:22, DK:18, EE:20, ES:24, FI:18,
  FR:27, GB:22, GR:27, HR:21, HU:28, IE:22, IS:26, IT:27, LI:21, LT:20, LU:20, LV:21, MC:27,
  MT:31, NL:18, NO:15, PL:28, PT:25, RO:24, SE:24, SI:19, SK:24, SM:27,
};
const SEPA = new Set('AD AT BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MT NL NO PL PT RO SE SI SK SM'.split(' '));

export const normalize = s => String(s ?? '').replace(/[\s .-]/g, '').toUpperCase();

export function mod97(iban) {
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const v = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem;
}

/** Returns {status, normalized, reason?, sepa?}. status: ok | fixable | invalid | empty */
export function checkIban(raw) {
  const n = normalize(raw);
  if (!n) return { status: 'empty', normalized: '', reason: 'Empty value.' };
  const cleaned = n !== String(raw).trim();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(n)) return { status: 'invalid', normalized: n, reason: 'Wrong format: needs 2 letters, 2 digits, then letters or digits.' };
  const cc = n.slice(0, 2), want = LENGTHS[cc];
  if (!want) return { status: 'invalid', normalized: n, reason: `Country ${cc} is not in this tool's table.` };
  if (n.length !== want) return { status: 'invalid', normalized: n, reason: `Length ${n.length}, but ${cc} IBANs have ${want}.` };
  if (mod97(n) !== 1) return { status: 'invalid', normalized: n, reason: 'Check digits fail (mod 97). Likely a typo.' };
  return { status: cleaned ? 'fixable' : 'ok', normalized: n, sepa: SEPA.has(cc), reason: cleaned ? 'Valid after removing spaces, dashes or lowercase.' : undefined };
}

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i+1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i+1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
}

export function auditCsv(text, column = 'iban') {
  const rows = parseCsv(text);
  if (!rows.length) throw new Error('CSV is empty.');
  const idx = rows[0].map(h => h.trim().toLowerCase()).indexOf(column.toLowerCase());
  if (idx < 0) throw new Error(`Column "${column}" not found. Found: ${rows[0].join(', ')}`);
  const results = [], seen = new Map();
  rows.slice(1).forEach((r, i) => {
    const line = i + 2, res = { line, raw: r[idx] ?? '', ...checkIban(r[idx]) };
    if (res.status === 'ok' || res.status === 'fixable') {
      if (seen.has(res.normalized)) { res.duplicateOf = seen.get(res.normalized); }
      else seen.set(res.normalized, line);
    }
    results.push(res);
  });
  const count = s => results.filter(r => r.status === s).length;
  return { results, summary: { rows: results.length, ok: count('ok'), fixable: count('fixable'), invalid: count('invalid'), empty: count('empty'), duplicates: results.filter(r => r.duplicateOf).length, nonSepa: results.filter(r => r.sepa === false).length } };
}

export function toMarkdown({ results, summary: s }) {
  const out = ['# IBAN batch check', '', `Rows: ${s.rows} · ok: ${s.ok} · fixable: ${s.fixable} · invalid: ${s.invalid} · empty: ${s.empty} · duplicates: ${s.duplicates} · non-SEPA: ${s.nonSepa}`, ''];
  const issues = results.filter(r => r.status !== 'ok' || r.duplicateOf || r.sepa === false);
  if (!issues.length) return out.concat('No issues.\n').join('\n');
  out.push('| Line | Value | Status | Note |', '|---|---|---|---|');
  for (const r of issues) {
    const note = [r.reason, r.duplicateOf && `Duplicate of line ${r.duplicateOf}.`, r.sepa === false && 'Not a SEPA country: check the payment rail.'].filter(Boolean).join(' ');
    out.push(`| ${r.line} | ${r.raw} | ${r.status} | ${note} |`);
  }
  return out.join('\n') + '\n';
}
