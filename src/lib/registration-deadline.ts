export const REGISTRATION_DEADLINE_ISO = "2026-12-06T11:00:00+05:30";
export const REGISTRATION_DEADLINE_TIMESTAMP = new Date(REGISTRATION_DEADLINE_ISO).getTime();

export const REGISTRATION_DEADLINE_SHORT = "Sunday, 06 Dec 2026 (Before 11.00 AM)";
export const REGISTRATION_DEADLINE_LONG = "Sunday, 06 December 2026 (Before 11.00 AM)";

export const WORKSHOP_VENUE_NAME = "Grand Monarch, Thalawathugoda";
export const WORKSHOP_VENUE_MAP_URL = "https://maps.app.goo.gl/iEHFAifNB32YrfqP6?g_st=aw";

export const REGISTRATION_CLOSED_MESSAGE =
  "Online registration closed on Sunday, 06 December 2026 at 11.00 AM. New submissions and draft updates are no longer accepted.";

/**
 * Returns true once the local/server clock reaches Sunday, 06 December 2026 11:00:00 AM (Sri Lanka Time, UTC+05:30).
 */
export function isRegistrationClosed(nowMs: number = Date.now()): boolean {
  return nowMs >= REGISTRATION_DEADLINE_TIMESTAMP;
}
