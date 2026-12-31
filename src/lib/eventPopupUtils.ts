import {
  parsePublishedAtInput,
  toBangkokDateTimeLocalInput,
} from '@/lib/articleUtils';

export interface EventPopupRecord {
  id: string;
  title: string;
  image_url: string | null;
  message: string | null;
  cta_label: string | null;
  cta_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  auto_close_seconds: number;
  is_active: boolean;
  created_at: string;
}

export type EventPopupDisplayState = 'inactive' | 'scheduled' | 'live' | 'expired';

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

export function isEventPopupLive(
  popup?: Pick<EventPopupRecord, 'is_active' | 'starts_at' | 'ends_at'> | null,
  nowMs: number = Date.now()
): boolean {
  if (!popup || !popup.is_active) return false;

  if (popup.starts_at) {
    const startMs = new Date(popup.starts_at).getTime();
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return false;
    }
  }

  if (popup.ends_at) {
    const endMs = new Date(popup.ends_at).getTime();
    if (!Number.isNaN(endMs) && endMs < nowMs) {
      return false;
    }
  }

  return true;
}

export function getEventPopupDisplayState(
  popup?: Pick<EventPopupRecord, 'is_active' | 'starts_at' | 'ends_at'> | null,
  nowMs: number = Date.now()
): EventPopupDisplayState {
  if (!popup || !popup.is_active) return 'inactive';

  if (popup.ends_at) {
    const endMs = new Date(popup.ends_at).getTime();
    if (!Number.isNaN(endMs) && endMs < nowMs) {
      return 'expired';
    }
  }

  if (popup.starts_at) {
    const startMs = new Date(popup.starts_at).getTime();
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return 'scheduled';
    }
  }

  return 'live';
}

export function normalizeAutoCloseSeconds(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(120, Math.floor(num));
}

export function sanitizePopupCtaUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  ) {
    return trimmed;
  }
  return null;
}

export function isMissingPopupsTableError(
  error?: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    error.code === 'PGRST204' ||
    error.code === '42703' ||
    /does not exist|could not find the table|invalid schema|schema cache/i.test(
      error.message || ''
    )
  );
}

/**
 * PostgREST single `.or(...)` filter expression equivalent to:
 * (starts_at IS NULL OR starts_at <= nowIso) AND (ends_at IS NULL OR ends_at >= nowIso)
 */
export function buildEventPopupScheduleOrFilter(nowIso: string): string {
  return [
    'and(starts_at.is.null,ends_at.is.null)',
    `and(starts_at.is.null,ends_at.gte.${nowIso})`,
    `and(starts_at.lte.${nowIso},ends_at.is.null)`,
    `and(starts_at.lte.${nowIso},ends_at.gte.${nowIso})`,
  ].join(',');
}

/**
 * Returns the upcoming midnight (`00:00`) in Asia/Bangkok time (UTC+7)
 * as a `datetime-local` value (`YYYY-MM-DDTHH:mm`) plus a human-readable Thai-style label (`DD/MM/YYYY 00:00`).
 */
export function getNextBangkokMidnightInfo(nowMs: number = Date.now()): {
  localValue: string;
  label: string;
} {
  const bkkNow = new Date(nowMs + BANGKOK_OFFSET_MS);
  const nextMidnightUtcMs =
    Date.UTC(
      bkkNow.getUTCFullYear(),
      bkkNow.getUTCMonth(),
      bkkNow.getUTCDate() + 1,
      0,
      0,
      0,
      0
    ) - BANGKOK_OFFSET_MS;

  const targetIso = new Date(nextMidnightUtcMs).toISOString();
  const localValue = toBangkokDateTimeLocalInput(targetIso);
  const bkkTarget = new Date(nextMidnightUtcMs + BANGKOK_OFFSET_MS);
  const dd = String(bkkTarget.getUTCDate()).padStart(2, '0');
  const mm = String(bkkTarget.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = bkkTarget.getUTCFullYear();
  return {
    localValue,
    label: `${dd}/${mm}/${yyyy} 00:00`,
  };
}

/**
 * Adds `days` to a Bangkok `datetime-local` start string (or to `nowMs` if empty)
 * and returns the resulting Bangkok `datetime-local` string.
 */
export function addDaysFromBangkokLocal(
  baseLocalValue?: string | null,
  days: number = 3,
  nowMs: number = Date.now()
): string {
  const parsed = parsePublishedAtInput(baseLocalValue);
  const baseMs =
    parsed.value && !parsed.error ? new Date(parsed.value).getTime() : nowMs;
  const endMs = baseMs + days * 24 * 60 * 60 * 1000;
  return toBangkokDateTimeLocalInput(new Date(endMs).toISOString());
}
