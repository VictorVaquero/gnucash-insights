# Plan: app-like mobile view

**Status**: Proposed, not implemented. Follows 004-mobile-responsiveness (nothing overflows
any more; this is about being comfortable to use).

**Scope**: same codebase, phone width only (below `md`, using `useIsNarrowViewport` or `md:`
classes; both must use the same breakpoint). Desktop does not change.

**Out of scope**: offline support, editing data, syncing budgets between devices.

## Steps (one commit each)

1. **Bottom navigation**
   - New `components/BottomNav.tsx`: Summary, Expenses, Register, More.
   - "More" opens a sheet with Trips, Investments, Analysis, Metadata, theme, language.
   - Move `NAV_ITEMS` out of `SideBar.tsx` so both share it. No side rail on phones.
   - `__root.tsx`: `pl-14` only from `md`; bottom padding for the bar and
     `env(safe-area-inset-bottom)` (needs `viewport-fit=cover`). Footer stays above the bar.

2. **Register as a list**
   - New `routes/register/-RegisterList.tsx`; `-RegisterView.tsx` keeps filtering and
     virtualising and picks table or list.
   - Row: description and other account left; amount and running balance right.
   - Month headers with subtotals. Tap expands the splits, memos and notes.
   - No "Núm" column (the book never fills it). No keyboard cursor.
   - Account tabs become the account picker.

3. **Filters in a panel**
   - New `components/FilterSheet.tsx`: a "Filters (n)" button opening a bottom sheet.
   - Register: view, order, reconciled, search, date presets, from/to, CSV.
   - Analysis: wraps the existing `FilterBar`.
   - Active filter chips and the totals line stay visible outside the sheet.

4. **Common header**
   - Sticky header with page title and account button, replacing the floating avatar in
     `AccountMenu.tsx` on phones. Each route's own `h1` is hidden there.

5. **Compact Summary and date range**
   - Open: KPIs, insights, net worth trend. Everything else collapsed (and not mounted).
   - Default range: last 12 months, counted back from the newest transaction, instead of
     all time. This also changes the figures computed over the range. "All time" stays.
   - Same default for the Analysis chart.

## Verification

- `pnpm test`, `pnpm test:e2e`, `pnpm build`.
- New `e2e/mobile-nav.spec.ts` and `e2e/mobile-register.spec.ts`; add them to the `testMatch`
  of the `mobile` project in `playwright.config.ts`. Cases: every page reachable by tap;
  amount visible without scrolling sideways; row expands; filter sheet applies and closes.
- `mobile-smoke.spec.ts` keeps passing at 375px; desktop specs keep passing unchanged.
- Before/after screenshots at 412px.
- Check by hand on the real phone, installed to the home screen.

## Related bug, fix first (separate commit)

The Register and Trips queries use `splits.value`, which is in the transaction's currency.
For an ISK transaction on a EUR account they show ISK as euros. See
`db/queries/register.ts` and `db/queries/travel.ts`. Check `investments.ts` too.
