# TODO

## Web, small (suggested order)

- [ ] Compact amounts lose too much: "3 mil €" / "1 mil €" in lists such as expenses by category. Show one decimal ("1,2 mil €").
- [ ] Use one date format on chart axes (some show "2026-07", others "oct 23").
- [ ] Expenses, all-years table on phones: keep the category name column fixed while scrolling sideways.

## Needs the owner

- [ ] Re-seed the guest database: run `turso auth login`, back up with `turso db shell cashpy-guest .dump`, then `pnpm seed-guest-data`. Guest database only, never the real one.
- [ ] `cashmatcher`, branch `beancount-export`: the beancount exporter is uncommitted. GnuCash stays as the ledger, so commit it for later or discard it.

## Ideas to evaluate

- [ ] Budgets and reconciliation: check against real data whether they are worth building.

## Not verified

- [ ] The phone view was only checked on an emulated phone (Chromium). Safari and offline use on a real device are untested.
