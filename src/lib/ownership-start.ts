export function isAwaitingDealStart(
  startValue: string | null | undefined,
  now = new Date(),
): boolean {
  if (!startValue) return false;
  const start = new Date(startValue);
  if (Number.isNaN(start.getTime())) return false;
  const lagosTime = new Date(start.getTime() + 60 * 60 * 1000);
  const dayStart =
    Date.UTC(lagosTime.getUTCFullYear(), lagosTime.getUTCMonth(), lagosTime.getUTCDate()) -
    60 * 60 * 1000;
  return dayStart > now.getTime();
}
