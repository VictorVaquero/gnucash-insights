interface BalanceRow {
  accountId: string;
  date: string;
  dateLabel: string;
  value: number;
}

/**
 * Accumulated queries only return a row for the periods in which an account moved. Repeat each
 * account's last balance in the later periods, so a quiet account still counts towards totals.
 * Rows come out sorted by date; an account has none before its first movement.
 */
export const carryBalancesForward = <T extends BalanceRow>(rows: readonly T[]): T[] => {
  const byDate = new Map<string, T[]>();
  for (const row of rows) {
    const period = byDate.get(row.date);
    if (period) period.push(row);
    else byDate.set(row.date, [row]);
  }

  const latest = new Map<string, T>();
  const periods = [...byDate].sort(([a], [b]) => a.localeCompare(b));
  return periods.flatMap(([date, period]) => {
    for (const row of period) latest.set(row.accountId, row);
    const dateLabel = period[0]?.dateLabel ?? date;
    return Array.from(latest.values(), (row) => ({ ...row, date, dateLabel }));
  });
};
