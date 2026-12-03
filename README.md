# iban-batch-check

Independent demo, not affiliated with WhiteTech.

A small Node script that checks a column of IBANs in a CSV file before you load it into a payments system. It runs offline and has no dependencies.

Why this problem: when a payments or e-money vendor onboards a client, the client usually sends a spreadsheet of bank accounts. Bad rows found at go-live cost more than bad rows found on day one.

## What it checks

- **Format and length.** Each country has a fixed IBAN length (public SWIFT registry). The table covers the EU and EEA, UK, Switzerland and Brazil.
- **Check digits.** The standard mod-97 test, which catches most typos.
- **Fixable values.** Spaces, dashes, dots and lowercase are removed. A value that is valid after cleaning is marked `fixable`, not `invalid`.
- **Duplicates.** Compared after cleaning, so `DE89 3704 ...` and `DE893704...` count as the same account.
- **Non-SEPA countries.** Flagged as a note, because the payment rail may differ.

A valid check digit only shows the number is well formed. It does not show the account exists or belongs to the client.

## Run it

Needs Node 20 or newer.

```
node src/cli.mjs examples/sample.csv
node src/cli.mjs clients.csv --column account_number --json
```

The default column name is `iban` (any letter case). Exit code: 1 if any row is invalid or empty, 2 for bad usage, otherwise 0.

## Example

`examples/sample.csv` has 10 made-up rows. The tool reports 4 ok, 2 fixable, 3 invalid, 1 empty, 1 duplicate, 1 non-SEPA. One row, line 9, is the same account as line 2 but written with spaces. A plain string comparison would miss it, and the account would be loaded twice.

## Tests

```
npm test
```

CI runs the same command on every push (`.github/workflows/test.yml`).

## What was tested

- 16 offline tests with `node --test`.
- Six public example IBANs (DE, GB, FR, NL, ES, BR) pass.
- Typos, wrong length, unknown country, bad format, empty values, cleaning, duplicates across formats, quoted CSV fields, CRLF line endings, a missing column, a custom column name, and the CLI exit codes.
- All data is example data. No network.

## What was not tested

- Countries outside the built-in table are reported as unknown, not checked. Only the six example IBANs above were checked against known-good values. The other lengths come from the registry and were not re-checked one by one.
- National account rules inside the IBAN (bank code checks), and BIC validation.
- Real client files, large files (the whole file is read into memory), and other encodings than UTF-8.
- Windows, and Node versions other than the local one and Node 22 in CI.
