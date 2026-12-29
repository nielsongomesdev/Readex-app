export const APP_TIME_ZONE = "America/Sao_Paulo";

const MONTHS_IN_YEAR = 12;

const monthFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
});

function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function monthKey(date: Date): string {
  const parts = monthFormatter.formatToParts(date);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  return formatMonthKey(part("year"), part("month"));
}

export function monthNumber(key: string): number {
  return Number(key.slice(5));
}

export function recentMonthKeys(count: number, now: Date): string[] {
  const current = monthKey(now);
  const currentIndex = Number(current.slice(0, 4)) * MONTHS_IN_YEAR + monthNumber(current) - 1;
  return Array.from({ length: count }, (_, position) => {
    const index = currentIndex - (count - 1 - position);
    return formatMonthKey(Math.floor(index / MONTHS_IN_YEAR), (index % MONTHS_IN_YEAR) + 1);
  });
}
