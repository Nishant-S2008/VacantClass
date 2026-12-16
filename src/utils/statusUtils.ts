import { Classroom, ClassroomStatus } from '../types';
import { LAB_STATUS_EXPIRY_MINUTES, STATUS_EXPIRY_MINUTES } from '../config/constants';

export { LAB_STATUS_EXPIRY_MINUTES, STATUS_EXPIRY_MINUTES };

/**
 * Determines whether a classroom record represents a laboratory.
 * Matches explicit lab types (e.g. "Computer Lab"), room codes ending in "L" (e.g. "6407L"),
 * or computer-center labs like "NEW-CC3".
 */
export function isLabClassroom(
  classroom?: Pick<Classroom, 'roomNumber' | 'type'> | null
): boolean {
  if (!classroom) return false;
  const typeLower = (classroom.type || '').toLowerCase();
  const roomUpper = (classroom.roomNumber || '').trim().toUpperCase();
  if (typeLower.includes('lab')) return true;
  if (/L$/.test(roomUpper)) return true;
  if (roomUpper === 'NEW-CC3') return true;
  return false;
}

/**
 * Returns the confirmation expiry threshold in minutes for a room:
 * - 120 minutes for Labs
 * - 60 minutes (or configured standardMinutes) for regular classrooms
 */
export function getRoomExpiryMinutes(
  classroom?: Pick<Classroom, 'roomNumber' | 'type'> | null,
  standardMinutes: number = STATUS_EXPIRY_MINUTES,
  labMinutes: number = LAB_STATUS_EXPIRY_MINUTES
): number {
  return isLabClassroom(classroom) ? labMinutes : standardMinutes;
}

/**
 * Calculates whether a timestamp has exceeded the STATUS_EXPIRY_MINUTES threshold.
 * An update is expired strictly when its age is greater than STATUS_EXPIRY_MINUTES (60 minutes).
 * Missing or invalid timestamps are always treated as expired.
 */
export function isStatusExpired(
  lastUpdatedIso: string | null | undefined,
  expiryMinutes: number = STATUS_EXPIRY_MINUTES,
  referenceNow: Date = new Date()
): boolean {
  if (!lastUpdatedIso) {
    return true;
  }
  try {
    const updatedTime = new Date(lastUpdatedIso).getTime();
    if (Number.isNaN(updatedTime) || updatedTime <= 0) {
      return true;
    }
    const diffInMinutes = (referenceNow.getTime() - updatedTime) / (1000 * 60);
    // An update is expired strictly when age > 60 minutes (59m valid, 60m valid, >60m expired)
    return diffInMinutes > expiryMinutes;
  } catch {
    return true;
  }
}

/**
 * Core utility function to determine the canonical live CR verification status.
 * - VACANT: Recently confirmed vacant by authorized CR (age <= 60 min).
 * - OCCUPIED: Currently occupied according to latest confirmation (age <= 60 min).
 * - UNVERIFIED: No valid recent confirmation exists, or last confirmation expired (> 60 min).
 * - Missing or expired info must NEVER be interpreted as VACANT.
 */
export function getEffectiveStatus(
  status: ClassroomStatus | null | undefined,
  lastUpdatedIso: string | null | undefined,
  expiryMinutes: number = STATUS_EXPIRY_MINUTES,
  referenceNow: Date = new Date()
): ClassroomStatus {
  if (!status || status === 'UNVERIFIED' || !lastUpdatedIso) {
    return 'UNVERIFIED';
  }
  if (isStatusExpired(lastUpdatedIso, expiryMinutes, referenceNow)) {
    return 'UNVERIFIED';
  }
  return status;
}

/**
 * Returns formatted relative time (e.g. "4 mins ago", "18 mins ago", "1 hr ago")
 */
export function formatRelativeTime(isoString: string, referenceNow: Date = new Date()): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime()) || date.getTime() <= 0) {
      return 'Never';
    }
    const diffMs = referenceNow.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMinutes / 60);

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes === 1) return '1 min ago';
    if (diffMinutes < 60) return `${diffMinutes} mins ago`;
    if (diffHours === 1) return '1 hr ago';
    if (diffHours < 24) return `${diffHours} hrs ago`;
    return date.toLocaleDateString();
  } catch {
    return 'Recent';
  }
}

/**
 * Calculates remaining whole minutes until status expires.
 */
export function getMinutesUntilExpiration(
  lastUpdatedIso: string | null | undefined,
  expiryMinutes: number = STATUS_EXPIRY_MINUTES,
  referenceNow: Date = new Date()
): number {
  if (!lastUpdatedIso) return 0;
  try {
    const updatedTime = new Date(lastUpdatedIso).getTime();
    if (Number.isNaN(updatedTime) || updatedTime <= 0) return 0;
    const elapsedMinutes = (referenceNow.getTime() - updatedTime) / (1000 * 60);
    const remaining = Math.floor(expiryMinutes - elapsedMinutes);
    return remaining > 0 ? remaining : 0;
  } catch {
    return 0;
  }
}

/**
 * Helper to generate mock timestamps relative to now
 */
export function getRelativeMockTimestamp(minutesAgo: number): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - minutesAgo);
  return d.toISOString();
}
