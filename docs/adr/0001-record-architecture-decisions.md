# 0001. Record architecture decisions

- Status: Accepted
- Date: 2026-12-20
- Phase: all

## Context

Until now every decision lived in one long planning doc, mixed with logs,
lessons and progress notes. It was hard to answer "why is it like this?" for one specific choice, and the
decisions were not stored next to the code they shape.

## Decision

We will record each architecture decision as a short Markdown file in `docs/adr/`, numbered in order
(`0001-...md`), using one format: Status, Date, Phase, Context, Decision, Consequences.

- One decision per file.
- An accepted ADR is not rewritten. If a decision changes, write a new ADR and mark the old one
  `Superseded by NNNN`. Fixing a typo or adding a link is fine.
- Decisions that are still open are listed in the [README](README.md), not written as ADRs, until they are made.

## Consequences

- Each decision can be read, linked and reviewed on its own, and it lives in git history with the code.
- Writing an ADR takes a few minutes per decision. That is the point: it forces the "why" to be written down.
