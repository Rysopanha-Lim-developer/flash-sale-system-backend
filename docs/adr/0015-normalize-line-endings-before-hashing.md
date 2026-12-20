# 0015. Normalize CRLF to LF in the migration runner; no `.gitattributes` for now

- Status: Accepted
- Date: 2026-12-19
- Phase: 1

## Context

GitHub stores every file with LF. This Windows machine has `core.autocrlf=true`, so the working copy has CRLF.
A hash works on bytes, so the same SQL file gives a different checksum on Windows and on the Linux server, and
the runner would report an edited migration that was never edited ([0014](0014-migrations-own-runner-and-tracking-table.md)).

There are three layers of fix: machine config (`core.autocrlf input`), a repo rule (`.gitattributes` with
`* text=auto eol=lf`), or code (normalize).

## Decision

Fix it in code only. The runner turns every CRLF into LF before hashing, and runs the normalized SQL:

```ts
const sql = raw.replace(/\r\n/g, "\n");
```

No `.gitattributes` and no global git config change.

## Consequences

- Both machines get the same checksum, and a file that flips between LF and CRLF keeps its checksum.
- The runner executes the normalized text, so a `\r` cannot end up inside stored string values on Windows only.
- The working copy still has CRLF, and git keeps warning "LF will be replaced by CRLF". Harmless for commits.
- Revisit `.gitattributes` when a `.sh` script runs in a container built on Windows (CRLF breaks the shebang),
  or when committing from a machine without `autocrlf`, which would push CRLF.
