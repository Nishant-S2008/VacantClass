/**
 * Centralized VacantClass Configuration Constants
 */

/**
 * Classroom CR confirmation expiry period in minutes (exactly 1 hour).
 * Confirmations older than this threshold automatically degrade to UNVERIFIED.
 */
export const STATUS_EXPIRY_MINUTES = 60;

/**
 * Lab CR confirmation expiry period in minutes (2 hours).
 * Labs run 2-hour practical sessions, so VACANT / OCCUPIED confirmations remain valid for 120 minutes.
 */
export const LAB_STATUS_EXPIRY_MINUTES = 120;

/**
 * Standard institutional day boundaries for timetable & availability calculations.
 */
export const ACADEMIC_DAY_START = '08:00';
export const ACADEMIC_DAY_END = '18:00';

export const DAYS_OF_WEEK: { value: number; label: string; short: string }[] = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
];
