import {
  ACADEMIC_DAY_END,
  ACADEMIC_DAY_START,
} from '../config/constants';
import {
  AvailabilityConflictDetail,
  AvailabilityQuery,
  AvailabilityResult,
  AvailableTimeWindow,
  Classroom,
  Reservation,
  TimetableEntry,
  TimetableException,
} from '../types';
import { getEffectiveStatus, getRoomExpiryMinutes } from '../utils/statusUtils';

export function parseTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  return hours * 60 + mins;
}

export function minutesToTimeStr(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = parseTimeToMinutes(startA);
  const a2 = parseTimeToMinutes(endA);
  const b1 = parseTimeToMinutes(startB);
  const b2 = parseTimeToMinutes(endB);
  if (a1 === null || a2 === null || b1 === null || b2 === null) return false;
  return a1 < b2 && a2 > b1;
}

export function formatDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayOfWeekFromDate(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return new Date(dateStr).getDay();
  }
  const [y, m, d] = parts;
  return new Date(y, m - 1, d).getDay();
}

function matchesClassroom(
  classroom: Classroom,
  targetId?: string | null,
  targetNumber?: string | null
): boolean {
  if (targetId && classroom.id === targetId) return true;
  if (targetNumber && classroom.roomNumber.toUpperCase() === targetNumber.toUpperCase()) return true;
  return false;
}

function isEntryEffectiveOnDate(entry: TimetableEntry, dateStr: string): boolean {
  if (entry.effectiveFrom && dateStr < entry.effectiveFrom) return false;
  if (entry.effectiveUntil && dateStr > entry.effectiveUntil) return false;
  return true;
}

export interface RoomScheduleResolution {
  activeTimetableBlocks: {
    startTime: string;
    endTime: string;
    label: string;
    source: 'TIMETABLE' | 'TIMETABLE_EXCEPTION';
    entry?: TimetableEntry;
    exception?: TimetableException;
  }[];
  appliedExceptions: TimetableException[];
  hasHoliday: boolean;
}

/**
 * Resolves all active timetable blocks for a specific classroom on a specific date,
 * applying date-specific exceptions (CANCELLED, ROOM_CHANGE, HOLIDAY, RESCHEDULED,
 * EXTRA_LECTURE, SPECIAL_EVENT) without mutating official timetable records.
 */
export function resolveClassroomScheduleForDate(
  classroom: Classroom,
  dateStr: string,
  timetableEntries: TimetableEntry[],
  timetableExceptions: TimetableException[]
): RoomScheduleResolution {
  const dow = getDayOfWeekFromDate(dateStr);
  const dateExceptions = timetableExceptions.filter((ex) => ex.exceptionDate === dateStr);
  const appliedExceptions: TimetableException[] = [];
  const activeTimetableBlocks: RoomScheduleResolution['activeTimetableBlocks'] = [];

  // Identify holidays affecting this room or entire campus/building
  const holidayExceptions = dateExceptions.filter(
    (ex) =>
      ex.exceptionType === 'HOLIDAY' &&
      ((!ex.classroomId && !ex.classroomNumber && (!ex.building || ex.building === classroom.building)) ||
        matchesClassroom(classroom, ex.classroomId, ex.classroomNumber))
  );

  const hasFullDayHoliday = holidayExceptions.some((h) => !h.startTime || !h.endTime);

  if (holidayExceptions.length > 0) {
    appliedExceptions.push(...holidayExceptions);
  }

  // 1. Evaluate recurring weekly timetable entries for this classroom & day
  const roomEntries = timetableEntries.filter(
    (entry) =>
      (entry.entryType === 'LECTURE' || entry.entryType === 'PRACTICAL_BATCH' || !entry.entryType) &&
      entry.verificationStatus !== 'REJECTED' &&
      (entry.classroomId || entry.classroomCode || entry.classroomNumber) &&
      (matchesClassroom(classroom, entry.classroomId, entry.classroomNumber) ||
        (entry.classroomCode ? matchesClassroom(classroom, entry.classroomCode, entry.classroomCode) : false)) &&
      entry.dayOfWeek === dow &&
      isEntryEffectiveOnDate(entry, dateStr)
  );

  for (const entry of roomEntries) {
    // Check if negated by holiday
    const coveredByHoliday =
      hasFullDayHoliday ||
      holidayExceptions.some(
        (h) => h.startTime && h.endTime && timesOverlap(entry.startTime, entry.endTime, h.startTime, h.endTime)
      );

    if (coveredByHoliday) {
      continue;
    }

    // Check if negated by CANCELLED or ROOM_CHANGE away from this room
    const cancellingException = dateExceptions.find((ex) => {
      if (ex.exceptionType !== 'CANCELLED' && ex.exceptionType !== 'ROOM_CHANGE') {
        return false;
      }
      if (ex.exceptionType === 'ROOM_CHANGE' && matchesClassroom(classroom, ex.replacementClassroomId, ex.replacementClassroomNumber)) {
        return false; // Moved INTO this room, not away
      }
      if (ex.timetableEntryId && ex.timetableEntryId === entry.id) {
        return true;
      }
      if (matchesClassroom(classroom, ex.classroomId, ex.classroomNumber)) {
        if (!ex.startTime || !ex.endTime) return true;
        return timesOverlap(entry.startTime, entry.endTime, ex.startTime, ex.endTime);
      }
      return false;
    });

    if (cancellingException) {
      appliedExceptions.push(cancellingException);
      continue;
    }

    const batchSuffix = entry.batch ? ` [Batch ${entry.batch}]` : '';
    const facultyLabel = entry.facultyInitials || entry.facultyName || 'Faculty';
    activeTimetableBlocks.push({
      startTime: entry.startTime,
      endTime: entry.endTime,
      label: `Div ${entry.division} • ${entry.subjectCode}${batchSuffix} (${facultyLabel})`,
      source: 'TIMETABLE',
      entry,
    });
  }

  // 2. Evaluate blocking exceptions adding sessions to this classroom
  for (const ex of dateExceptions) {
    const isIncomingRoomChange =
      ex.exceptionType === 'ROOM_CHANGE' &&
      matchesClassroom(classroom, ex.replacementClassroomId, ex.replacementClassroomNumber);

    const isDirectBlockingException =
      ['EXTRA_LECTURE', 'RESCHEDULED', 'SPECIAL_EVENT'].includes(ex.exceptionType) &&
      (matchesClassroom(classroom, ex.classroomId, ex.classroomNumber) ||
        (ex.exceptionType === 'SPECIAL_EVENT' &&
          !ex.classroomId &&
          !ex.classroomNumber &&
          (!ex.building || ex.building === classroom.building)));

    if (isIncomingRoomChange || isDirectBlockingException) {
      appliedExceptions.push(ex);
      const blockStart = ex.startTime || ACADEMIC_DAY_START;
      const blockEnd = ex.endTime || ACADEMIC_DAY_END;
      const subjectLabel = ex.subjectCode || ex.subjectName || ex.exceptionType.replace(/_/g, ' ');
      activeTimetableBlocks.push({
        startTime: blockStart,
        endTime: blockEnd,
        label: `${subjectLabel}${ex.facultyName ? ` — ${ex.facultyName}` : ''}${ex.reason ? ` (${ex.reason})` : ''}`,
        source: 'TIMETABLE_EXCEPTION',
        exception: ex,
      });
    }
  }

  // Deduplicate appliedExceptions by id
  const uniqueExceptions = Array.from(
    new Map(appliedExceptions.map((ex) => [ex.id, ex])).values()
  );

  return {
    activeTimetableBlocks,
    appliedExceptions: uniqueExceptions,
    hasHoliday: holidayExceptions.length > 0,
  };
}

/**
 * Computes the continuous available time window on a given date around the requested start time,
 * or the next free window on that day if the requested start time is blocked.
 */
function computeAvailableTimeWindow(
  requestedStart: string,
  blocks: { startTime: string; endTime: string }[]
): AvailableTimeWindow | null {
  const dayStart = parseTimeToMinutes(ACADEMIC_DAY_START) ?? 8 * 60;
  const dayEnd = parseTimeToMinutes(ACADEMIC_DAY_END) ?? 18 * 60;
  const reqStartMins = parseTimeToMinutes(requestedStart) ?? dayStart;

  const intervals = blocks
    .map((b) => ({
      start: parseTimeToMinutes(b.startTime) ?? dayStart,
      end: parseTimeToMinutes(b.endTime) ?? dayEnd,
    }))
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start - b.start);

  // Merge overlapping blocked intervals
  const merged: { start: number; end: number }[] = [];
  for (const iv of intervals) {
    const last = merged[merged.length - 1];
    if (!last || iv.start > last.end) {
      merged.push({ ...iv });
    } else {
      last.end = Math.max(last.end, iv.end);
    }
  }

  // Build free gaps within [dayStart, dayEnd]
  const gaps: { start: number; end: number }[] = [];
  let cursor = dayStart;
  for (const blk of merged) {
    if (blk.start > cursor) {
      gaps.push({ start: cursor, end: Math.min(blk.start, dayEnd) });
    }
    cursor = Math.max(cursor, blk.end);
  }
  if (cursor < dayEnd) {
    gaps.push({ start: cursor, end: dayEnd });
  }

  if (gaps.length === 0) return null;

  // Prefer gap containing reqStartMins, otherwise next upcoming gap after reqStartMins, otherwise first gap
  const containing = gaps.find((g) => reqStartMins >= g.start && reqStartMins < g.end);
  const nextGap = gaps.find((g) => g.start >= reqStartMins);
  const chosen = containing || nextGap || gaps[0];

  const startStr = minutesToTimeStr(chosen.start);
  const endStr = minutesToTimeStr(chosen.end);
  return {
    start: startStr,
    end: endStr,
    label: `${startStr} - ${endStr}`,
  };
}

/**
 * Core Smart Availability Engine.
 * Evaluates Timetable + Exceptions + CR Live Telemetry (60m expiry) + Reservations + Capacity + Facilities.
 */
export function evaluateClassroomAvailability(
  query: AvailabilityQuery,
  classroom: Classroom,
  timetableEntries: TimetableEntry[],
  timetableExceptions: TimetableException[],
  reservations: Reservation[]
): AvailabilityResult {
  const referenceNow = query.referenceNow ?? new Date();
  const expiryMinutes = query.expiryMinutes ?? getRoomExpiryMinutes(classroom);
  const expectedStudents = query.expectedStudentCount ?? 0;
  const requiredFacilities = query.requiredFacilities ?? [];

  const conflicts: AvailabilityConflictDetail[] = [];

  // 1. Validate requested time range
  const reqStartMins = parseTimeToMinutes(query.requestedStartTime);
  const reqEndMins = parseTimeToMinutes(query.requestedEndTime);
  const hasValidTimeRange =
    reqStartMins !== null && reqEndMins !== null && reqEndMins > reqStartMins;

  if (!hasValidTimeRange) {
    conflicts.push({
      source: 'TIME_RANGE',
      title: 'Invalid Time Range',
      detail: 'Requested end time must be later than start time.',
    });
  }

  // 2. Determine whether query targets current/immediate time vs future slot
  const todayStr = formatDateLocal(referenceNow);
  const nowMins = referenceNow.getHours() * 60 + referenceNow.getMinutes();
  const isFutureDate = query.requestedDate > todayStr;
  const isLaterToday =
    query.requestedDate === todayStr &&
    reqStartMins !== null &&
    reqStartMins > nowMins + expiryMinutes;
  const isFutureQuery = isFutureDate || isLaterToday;

  // 3. Evaluate Timetable + Exceptions
  const schedule = resolveClassroomScheduleForDate(
    classroom,
    query.requestedDate,
    timetableEntries,
    timetableExceptions
  );

  const overlappingTimetableBlocks = hasValidTimeRange
    ? schedule.activeTimetableBlocks.filter((blk) =>
        timesOverlap(query.requestedStartTime, query.requestedEndTime, blk.startTime, blk.endTime)
      )
    : [];

  const timetableConflict = overlappingTimetableBlocks.length > 0;
  for (const blk of overlappingTimetableBlocks) {
    conflicts.push({
      source: blk.source,
      title:
        blk.source === 'TIMETABLE'
          ? 'Official Timetable Lecture'
          : 'Scheduled Timetable Exception',
      detail: `${blk.label} (${blk.startTime} - ${blk.endTime})`,
      startTime: blk.startTime,
      endTime: blk.endTime,
    });
  }

  // 4. Evaluate Active Reservations
  const roomReservations = reservations.filter(
    (r) =>
      r.status !== 'CANCELLED' &&
      r.date === query.requestedDate &&
      matchesClassroom(classroom, r.classroomId, r.classroomNumber)
  );

  const overlappingReservations = hasValidTimeRange
    ? roomReservations.filter((r) =>
        timesOverlap(query.requestedStartTime, query.requestedEndTime, r.startTime, r.endTime)
      )
    : [];

  const reservationConflict = overlappingReservations.length > 0;
  for (const res of overlappingReservations) {
    conflicts.push({
      source: 'RESERVATION',
      title: 'Active Faculty Reservation',
      detail: `${res.subjectCode} by ${res.instructorName} (${res.startTime} - ${res.endTime})`,
      startTime: res.startTime,
      endTime: res.endTime,
    });
  }

  // 5. Evaluate CR Live Verification Status (with centralized 60m expiry)
  const crVerificationStatus = getEffectiveStatus(
    classroom.currentStatus,
    classroom.lastUpdated,
    expiryMinutes,
    referenceNow
  );

  // 6. Evaluate Classroom Capacity (handle null capacity on Pending-Verification rooms)
  const capacitySuitable =
    expectedStudents <= 0 ||
    (classroom.capacity !== null && classroom.capacity >= expectedStudents);
  if (!capacitySuitable) {
    conflicts.push({
      source: 'CAPACITY',
      title:
        classroom.capacity === null
          ? 'Room Capacity Pending Verification'
          : 'Insufficient Seating Capacity',
      detail:
        classroom.capacity === null
          ? `Requested ${expectedStudents} students, but Room ${classroom.roomNumber} capacity is pending verification.`
          : `Requested ${expectedStudents} students exceeds ${classroom.roomNumber} capacity of ${classroom.capacity} seats.`,
    });
  }

  // 7. Evaluate Required Facilities
  const missingFacilities = requiredFacilities.filter(
    (fac) => !classroom.facilities.includes(fac)
  );
  const facilitiesSuitable = missingFacilities.length === 0;
  if (!facilitiesSuitable) {
    conflicts.push({
      source: 'FACILITIES',
      title: 'Missing Required Facilities',
      detail: `Room ${classroom.roomNumber} is missing: ${missingFacilities.join(', ')}.`,
    });
  }

  // 8. Compute free window for the day
  const allBlocksForDay = [
    ...schedule.activeTimetableBlocks.map((b) => ({ startTime: b.startTime, endTime: b.endTime })),
    ...roomReservations.map((r) => ({ startTime: r.startTime, endTime: r.endTime })),
  ];
  const availableTimeWindow = computeAvailableTimeWindow(
    query.requestedStartTime,
    allBlocksForDay
  );

  // 9. Handle early-finish CR VACANT note during an official timetable slot
  let earlyFinishNote: string | undefined;
  if (timetableConflict && !isFutureQuery && crVerificationStatus === 'VACANT') {
    earlyFinishNote = `CR reported room VACANT (${
      classroom.note || 'recent check-in'
    }), but an official scheduled lecture overlaps this window without an authorized cancellation exception.`;
  }

  // 10. Determine final availability_status, conflict_reason, explanation, and is_bookable
  let availabilityStatus: AvailabilityResult['availability_status'];
  let isBookable = false;
  let explanation = '';

  if (!hasValidTimeRange || timetableConflict || reservationConflict || !capacitySuitable || !facilitiesSuitable) {
    availabilityStatus = 'CONFLICTING_SCHEDULE';
    isBookable = false;

    if (earlyFinishNote) {
      explanation = earlyFinishNote;
    } else {
      explanation = conflicts.map((c) => `${c.title}: ${c.detail}`).join(' | ');
    }
  } else if (isFutureQuery) {
    availabilityStatus = 'SCHEDULED_FUTURE_AVAILABLE';
    isBookable = true;
    const holidayText = schedule.hasHoliday ? ' (Regular lectures suspended due to holiday exception)' : '';
    const cancelledText =
      schedule.appliedExceptions.some((e) => e.exceptionType === 'CANCELLED' || e.exceptionType === 'ROOM_CHANGE')
        ? ' (Scheduled lecture cancelled/relocated by authorized exception)'
        : '';
    explanation = `No official timetable lectures or active reservations overlap ${query.requestedStartTime}–${query.requestedEndTime} on ${query.requestedDate}${holidayText}${cancelledText}. Capacity (${classroom.capacity}) and amenities match.`;
  } else {
    // Immediate / current time slot
    if (crVerificationStatus === 'VACANT') {
      availabilityStatus = 'CONFIRMED_AVAILABLE_NOW';
      isBookable = true;
      const cancelledText =
        schedule.appliedExceptions.some((e) => e.exceptionType === 'CANCELLED' || e.exceptionType === 'ROOM_CHANGE')
          ? ' Scheduled lecture was cancelled/moved by authorized exception.'
          : '';
      explanation = `Confirmed VACANT by CR within the ${expiryMinutes}-minute verification window, with no conflicting timetable lecture or reservation.${cancelledText}`;
    } else if (crVerificationStatus === 'OCCUPIED') {
      availabilityStatus = 'OCCUPIED';
      isBookable = false;
      conflicts.push({
        source: 'CR_STATUS',
        title: 'Live CR Occupancy',
        detail: classroom.note || 'Class Representative confirmed this classroom is currently occupied.',
      });
      explanation = `Currently OCCUPIED per recent CR confirmation (${
        classroom.note || 'lecture or activity in progress'
      }).`;
    } else {
      availabilityStatus = 'UNVERIFIED';
      isBookable = true; // No schedule/reservation conflict, though live physical occupancy is unverified
      explanation = `No scheduled lecture or reservation conflict, but live CR verification is missing or expired (> ${expiryMinutes} mins). Do not assume vacant without physical check.`;
    }
  }

  const conflictReason =
    conflicts.length > 0 ? conflicts.map((c) => `${c.title}: ${c.detail}`).join('; ') : null;

  return {
    availability_status: availabilityStatus,
    classroom_id: classroom.id,
    classroom_number: classroom.roomNumber,
    conflict_reason: conflictReason,
    explanation,
    timetable_conflict: timetableConflict,
    reservation_conflict: reservationConflict,
    cr_verification_status: crVerificationStatus,
    capacity_suitable: capacitySuitable,
    facilities_suitable: facilitiesSuitable,
    available_time_window: availableTimeWindow,
    is_bookable: isBookable,
    is_future_query: isFutureQuery,
    applied_exceptions: schedule.appliedExceptions,
    conflicts,
    early_finish_note: earlyFinishNote,
  };
}
