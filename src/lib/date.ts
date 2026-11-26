/**
 * Format a Date as a local calendar date string (YYYY-MM-DD),
 * avoiding UTC day-shift bugs around local midnight.
 */
export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Convert an ISO timestamp instant into its local calendar date (YYYY-MM-DD).
 * Returns null when the input is missing or invalid.
 */
export function formatLocalDateFromIso(
  iso: string | null | undefined
): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatLocalDate(parsed);
}

/**
 * Return a new Date offset by a number of local calendar days.
 */
export function addLocalDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Determine whether a daily workflow trigger is due at the given local time.
 * Compares local HH:MM and ensures at most one firing per local calendar day.
 */
export function isDailyTriggerDue(
  targetHHMM: string,
  lastFiredAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
  if (currentHHMM !== targetHHMM) return false;

  const todayLocal = formatLocalDate(now);
  const lastFiredLocal = formatLocalDateFromIso(lastFiredAt);
  return lastFiredLocal !== todayLocal;
}
