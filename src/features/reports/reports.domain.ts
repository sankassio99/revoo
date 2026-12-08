import { getLocalYearMonth } from "@/lib/domain/time";

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function normalizeReportMonth(
  requestedMonth: string | undefined,
  now: Date,
  timeZone: string,
) {
  const currentMonth = getLocalYearMonth(now, timeZone);
  const match = requestedMonth ? MONTH_PATTERN.exec(requestedMonth) : null;
  if (
    !requestedMonth ||
    !match ||
    Number(match[1]) < 1000 ||
    requestedMonth > currentMonth
  ) {
    return currentMonth;
  }
  return requestedMonth;
}
