export function percent(n, base) {
  return base > 0 && n <= base ? Math.round(1000*n/base)/10 : null;
}

export function summary(days) {
  const sum = key => days.reduce((n,d) => n + (d[key] ?? 0), 0);
  const plays = sum('players'), finishes = sum('finishes');
  const eligible = days.reduce((n,d) => n + (d.next_day_returns === null ? 0 : d.players), 0);
  const returns = sum('next_day_returns');
  return {plays, finishes, eligible, returns, completion:percent(finishes, plays),
    retention:percent(returns, eligible)};
}

export function validReport(data) {
  const validCount = value => Number.isSafeInteger(value) && value >= 0;
  const rate = value => value === null || (Number.isFinite(value) && value >= 0 && value <= 100);
  return Number.isFinite(Date.parse(data?.updated)) && Array.isArray(data.days) &&
    data.days.length > 0 && data.days.length <= 30 && data.days.every((d,i) =>
      /^\d{4}-\d{2}-\d{2}$/.test(d.day) && Number.isFinite(Date.parse(d.day)) &&
      (i === 0 || d.day < data.days[i-1].day) &&
      validCount(d.players) && validCount(d.finishes) && rate(d.completion_pct) &&
      (d.next_day_returns === null || validCount(d.next_day_returns)) && rate(d.next_day_return_pct));
}

export function csv(days) {
  const fields = ['day','players','finishes','completion_pct','next_day_returns','next_day_return_pct'];
  return [fields.join(','), ...days.map(d => fields.map(k=>d[k] ?? '').join(','))].join('\r\n')+'\r\n';
}
