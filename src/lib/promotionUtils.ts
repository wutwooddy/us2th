export function isPromotionExpired(
  endTime: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!endTime) return false;
  const endMs = new Date(endTime).getTime();
  if (Number.isNaN(endMs)) return false;
  return endMs <= nowMs;
}
