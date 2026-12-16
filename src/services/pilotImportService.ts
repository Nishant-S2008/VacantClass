import {
  Classroom,
  PilotExtractedRecord,
  PilotImportWarning,
  TimetableEntry,
} from '../types';
import {
  ETC_PILOT_RAW_ROWS,
  ETC_PILOT_SOURCE_METADATA,
  RawPdfTimetableRow,
} from '../data/etcPilotTimetableSource';
import { parseTimeToMinutes, timesOverlap } from './availabilityEngine';

/**
 * Converts college timetable clock string (e.g. "9:00", "1:10", "12:10") into 24-hour HH:MM.
 * PCCOE schedule runs from 09:00 to 17:10; hours 1..7 represent afternoon PM hours (13..19).
 */
export function normalizeCollegeClockTo24h(clock: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  if (hour >= 1 && hour <= 7) {
    hour += 12;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseCollegeTimeRange(rawRange: string): {
  startTime: string;
  endTime: string;
  valid: boolean;
} {
  const parts = rawRange.split(/[–-]/).map((p) => p.trim());
  if (parts.length !== 2) {
    return { startTime: '', endTime: '', valid: false };
  }
  const startTime = normalizeCollegeClockTo24h(parts[0]);
  const endTime = normalizeCollegeClockTo24h(parts[1]);
  if (!startTime || !endTime) {
    return { startTime: startTime || '', endTime: endTime || '', valid: false };
  }
  const sMins = parseTimeToMinutes(startTime);
  const eMins = parseTimeToMinutes(endTime);
  if (sMins === null || eMins === null || eMins <= sMins) {
    return { startTime, endTime, valid: false };
  }
  return { startTime, endTime, valid: true };
}

/**
 * Extracts structured PilotExtractedRecord items from the verbatim PDF source rows,
 * splitting `Lab: X-1 / Y-2 / Z-3` into 3 separate batch records with a shared parentSessionId,
 * preserving `#` and blank-room entries for admin review, and handling Lunch/Free/Empowerment Hour.
 */
export function extractPilotTimetableRecords(
  rawRows: RawPdfTimetableRow[] = ETC_PILOT_RAW_ROWS,
  classroomsMaster: Classroom[] = [],
  importBatchId: string = 'pilot-etc-2026-sem1'
): PilotExtractedRecord[] {
  const records: PilotExtractedRecord[] = [];

  for (const row of rawRows) {
    const timeParsed = parseCollegeTimeRange(row.rawTime);
    const subjTrimmed = row.rawSubject.trim();
    const facTrimmed = row.rawFaculty.trim();
    const roomTrimmed = row.rawRoom.trim();

    // 1. Special Entries: Lunch, Free, Empowerment Hour
    if (/^lunch$/i.test(subjTrimmed)) {
      records.push({
        tempId: `${row.division}-P${row.sourcePage}-R${row.sourceRowIndex}`,
        sourcePage: row.sourcePage,
        sourceRowIndex: row.sourceRowIndex,
        sourceRawSubject: row.rawSubject,
        sourceRawFaculty: row.rawFaculty,
        sourceRawRoom: row.rawRoom,
        division: row.division,
        department: ETC_PILOT_SOURCE_METADATA.department,
        academicYear: ETC_PILOT_SOURCE_METADATA.academicYear,
        semester: ETC_PILOT_SOURCE_METADATA.semester,
        effectiveFrom: ETC_PILOT_SOURCE_METADATA.effectiveFrom,
        dayOfWeek: row.dayOfWeek,
        startTime: timeParsed.startTime,
        endTime: timeParsed.endTime,
        subjectCode: 'LUNCH',
        subjectName: 'Lunch Break',
        facultyInitials: '',
        batch: null,
        classroomCode: null,
        entryType: 'LUNCH',
        parentSessionId: null,
        sourceDocument: ETC_PILOT_SOURCE_METADATA.sourceDocument,
        importBatchId,
        verificationStatus: 'VERIFIED',
        reviewNotes: 'Scheduled lunch break (non-classroom booking).',
        warnings: [],
        approvedForImport: true,
      });
      continue;
    }

    if (/^free$/i.test(subjTrimmed)) {
      records.push({
        tempId: `${row.division}-P${row.sourcePage}-R${row.sourceRowIndex}`,
        sourcePage: row.sourcePage,
        sourceRowIndex: row.sourceRowIndex,
        sourceRawSubject: row.rawSubject,
        sourceRawFaculty: row.rawFaculty,
        sourceRawRoom: row.rawRoom,
        division: row.division,
        department: ETC_PILOT_SOURCE_METADATA.department,
        academicYear: ETC_PILOT_SOURCE_METADATA.academicYear,
        semester: ETC_PILOT_SOURCE_METADATA.semester,
        effectiveFrom: ETC_PILOT_SOURCE_METADATA.effectiveFrom,
        dayOfWeek: row.dayOfWeek,
        startTime: timeParsed.startTime,
        endTime: timeParsed.endTime,
        subjectCode: 'FREE',
        subjectName: 'Free Period',
        facultyInitials: '',
        batch: null,
        classroomCode: null,
        entryType: 'FREE',
        parentSessionId: null,
        sourceDocument: ETC_PILOT_SOURCE_METADATA.sourceDocument,
        importBatchId,
        verificationStatus: 'VERIFIED',
        reviewNotes: 'Free period in division schedule (not proof any room is vacant).',
        warnings: [],
        approvedForImport: true,
      });
      continue;
    }

    if (/^empowerment hour/i.test(subjTrimmed)) {
      records.push({
        tempId: `${row.division}-P${row.sourcePage}-R${row.sourceRowIndex}`,
        sourcePage: row.sourcePage,
        sourceRowIndex: row.sourceRowIndex,
        sourceRawSubject: row.rawSubject,
        sourceRawFaculty: row.rawFaculty,
        sourceRawRoom: row.rawRoom,
        division: row.division,
        department: ETC_PILOT_SOURCE_METADATA.department,
        academicYear: ETC_PILOT_SOURCE_METADATA.academicYear,
        semester: ETC_PILOT_SOURCE_METADATA.semester,
        effectiveFrom: ETC_PILOT_SOURCE_METADATA.effectiveFrom,
        dayOfWeek: row.dayOfWeek,
        startTime: timeParsed.startTime,
        endTime: timeParsed.endTime,
        subjectCode: 'EMPOWERMENT',
        subjectName: subjTrimmed,
        facultyInitials: facTrimmed,
        batch: null,
        classroomCode: roomTrimmed || null,
        entryType: 'EMPOWERMENT_HOUR',
        parentSessionId: null,
        sourceDocument: ETC_PILOT_SOURCE_METADATA.sourceDocument,
        importBatchId,
        verificationStatus: 'VERIFIED',
        reviewNotes: roomTrimmed
          ? `Empowerment Hour with explicit room ${roomTrimmed}.`
          : 'Empowerment Hour (self learning) — no room assigned in source.',
        warnings: [],
        approvedForImport: true,
      });
      continue;
    }

    // 2. Practical Batches: "Lab: X-1 / Y-2 / Z-3"
    if (/^lab:/i.test(subjTrimmed)) {
      const labBody = subjTrimmed.replace(/^lab:\s*/i, '');
      const subjectParts = labBody.split('/').map((s) => s.trim());
      const facultyParts = facTrimmed.split('/').map((f) => f.trim());
      const roomParts = roomTrimmed.split('/').map((r) => r.trim());
      const parentSessionId = `${row.division}-D${row.dayOfWeek}-${timeParsed.startTime.replace(':', '')}-LAB`;

      subjectParts.forEach((subjToken, idx) => {
        const batchMatch = /^(.+?)-(\d+)$/.exec(subjToken);
        const subjectCode = batchMatch ? batchMatch[1].trim() : subjToken;
        const batchNum = batchMatch ? batchMatch[2] : String(idx + 1);
        const facultyInitials = facultyParts[idx] || '';
        const classroomCode = roomParts[idx] || null;

        records.push({
          tempId: `${row.division}-P${row.sourcePage}-R${row.sourceRowIndex}-B${batchNum}`,
          sourcePage: row.sourcePage,
          sourceRowIndex: row.sourceRowIndex,
          sourceRawSubject: row.rawSubject,
          sourceRawFaculty: row.rawFaculty,
          sourceRawRoom: row.rawRoom,
          division: row.division,
          department: ETC_PILOT_SOURCE_METADATA.department,
          academicYear: ETC_PILOT_SOURCE_METADATA.academicYear,
          semester: ETC_PILOT_SOURCE_METADATA.semester,
          effectiveFrom: ETC_PILOT_SOURCE_METADATA.effectiveFrom,
          dayOfWeek: row.dayOfWeek,
          startTime: timeParsed.startTime,
          endTime: timeParsed.endTime,
          subjectCode,
          subjectName: `Lab: ${subjectCode} (Batch ${batchNum})`,
          facultyInitials,
          batch: batchNum,
          classroomCode,
          entryType: 'PRACTICAL_BATCH',
          parentSessionId,
          sourceDocument: ETC_PILOT_SOURCE_METADATA.sourceDocument,
          importBatchId,
          verificationStatus: classroomCode ? 'VERIFIED' : 'PENDING_REVIEW',
          reviewNotes: classroomCode
            ? `Practical Batch ${batchNum} mapped from "${subjToken}"`
            : `Practical Batch ${batchNum} missing room assignment`,
          warnings: [],
          approvedForImport: Boolean(classroomCode),
        });
      });
      continue;
    }

    // 3. Regular Lecture or `#` / Unassigned-Room Lecture
    const hasHashMarker = subjTrimmed.includes('#');
    const cleanSubjectCode = subjTrimmed.replace(/#/g, '').trim();
    const isMissingRoom = !roomTrimmed;

    records.push({
      tempId: `${row.division}-P${row.sourcePage}-R${row.sourceRowIndex}`,
      sourcePage: row.sourcePage,
      sourceRowIndex: row.sourceRowIndex,
      sourceRawSubject: row.rawSubject,
      sourceRawFaculty: row.rawFaculty,
      sourceRawRoom: row.rawRoom,
      division: row.division,
      department: ETC_PILOT_SOURCE_METADATA.department,
      academicYear: ETC_PILOT_SOURCE_METADATA.academicYear,
      semester: ETC_PILOT_SOURCE_METADATA.semester,
      effectiveFrom: ETC_PILOT_SOURCE_METADATA.effectiveFrom,
      dayOfWeek: row.dayOfWeek,
      startTime: timeParsed.startTime,
      endTime: timeParsed.endTime,
      subjectCode: cleanSubjectCode,
      subjectName: hasHashMarker ? `${cleanSubjectCode} #` : cleanSubjectCode,
      facultyInitials: facTrimmed,
      batch: null,
      classroomCode: roomTrimmed || null,
      entryType: isMissingRoom || hasHashMarker ? 'UNASSIGNED_ROOM' : 'LECTURE',
      parentSessionId: null,
      sourceDocument: ETC_PILOT_SOURCE_METADATA.sourceDocument,
      importBatchId,
      verificationStatus: isMissingRoom || hasHashMarker ? 'PENDING_REVIEW' : 'VERIFIED',
      reviewNotes: hasHashMarker
        ? 'Marked "#" in master timetable with no classroom specified. Requires administrative review.'
        : isMissingRoom
        ? 'Classroom cell is blank in source timetable. Requires administrative review.'
        : '',
      warnings: [],
      approvedForImport: !isMissingRoom && !hasHashMarker,
    });
  }

  return validatePilotExtractedRecords(records, classroomsMaster);
}

/**
 * Runs validation checks across all extracted pilot records:
 * - Missing room (`#` or blank)
 * - Classroom not found in master or pending verification
 * - Invalid time range
 * - Duplicate records
 * - Overlapping classroom allocations across Divisions D, E, F
 */
export function validatePilotExtractedRecords(
  records: PilotExtractedRecord[],
  classroomsMaster: Classroom[]
): PilotExtractedRecord[] {
  const roomByCode = new Map<string, Classroom>();
  for (const room of classroomsMaster) {
    roomByCode.set(room.roomNumber.trim().toUpperCase(), room);
  }

  // First compute duplicate keys and classroom-time buckets
  const seenKeys = new Map<string, number>();

  return records.map((rec, idx) => {
    const warnings: PilotImportWarning[] = [];

    // 1. Time validation
    const sMins = parseTimeToMinutes(rec.startTime);
    const eMins = parseTimeToMinutes(rec.endTime);
    if (sMins === null || eMins === null || eMins <= sMins) {
      warnings.push({
        type: 'INVALID_TIME_RANGE',
        severity: 'error',
        message: `Invalid time range "${rec.startTime}–${rec.endTime}".`,
      });
    }

    // 2. Non-classroom special entries
    if (
      rec.entryType === 'LUNCH' ||
      rec.entryType === 'FREE' ||
      (rec.entryType === 'EMPOWERMENT_HOUR' && !rec.classroomCode)
    ) {
      warnings.push({
        type: 'NON_CLASSROOM_SPECIAL',
        severity: 'info',
        message:
          rec.entryType === 'LUNCH'
            ? 'Lunch period — not a classroom booking.'
            : rec.entryType === 'FREE'
            ? 'Free period — not proof a classroom is vacant.'
            : 'Empowerment Hour — no classroom assigned in source.',
      });
      return { ...rec, warnings };
    }

    // 3. Missing classroom checks
    if (!rec.classroomCode) {
      if (rec.sourceRawSubject.includes('#')) {
        warnings.push({
          type: 'MISSING_ROOM_HASH',
          severity: 'warning',
          message: 'Source entry marked "#" with no room assigned. Administrative review required.',
        });
      } else {
        warnings.push({
          type: 'MISSING_ROOM_UNSPECIFIED',
          severity: 'warning',
          message: 'Source timetable left room blank without "#" marker. Administrative review required.',
        });
      }
      return {
        ...rec,
        entryType: rec.verificationStatus === 'APPROVED' ? 'LECTURE' : 'UNASSIGNED_ROOM',
        warnings,
      };
    }

    // 4. Classroom Master check
    const masterRoom = roomByCode.get(rec.classroomCode.trim().toUpperCase());
    if (!masterRoom) {
      warnings.push({
        type: 'ROOM_NOT_IN_MASTER',
        severity: 'error',
        message: `Classroom "${rec.classroomCode}" not found in Classroom Master.`,
      });
    } else if (masterRoom.verificationStatus === 'PENDING_VERIFICATION') {
      warnings.push({
        type: 'ROOM_PENDING_VERIFICATION',
        severity: 'info',
        message: `Classroom ${rec.classroomCode} is in master as Pending Verification (building/floor/capacity unverified).`,
      });
    }

    // 5. Duplicate check
    const dupKey = [
      rec.division,
      rec.dayOfWeek,
      rec.startTime,
      rec.endTime,
      rec.subjectCode,
      rec.batch || '',
      rec.classroomCode.toUpperCase(),
    ].join('|');

    if (seenKeys.has(dupKey)) {
      warnings.push({
        type: 'DUPLICATE_ENTRY',
        severity: 'error',
        message: `Duplicate of extracted record #${seenKeys.get(dupKey)! + 1}.`,
      });
    } else {
      seenKeys.set(dupKey, idx);
    }

    // 6. Cross-division / same-room overlap check
    const overlapping = records.filter((other, otherIdx) => {
      if (otherIdx === idx) return false;
      if (!other.classroomCode) return false;
      if (other.classroomCode.toUpperCase() !== rec.classroomCode!.toUpperCase()) return false;
      if (other.dayOfWeek !== rec.dayOfWeek) return false;
      return timesOverlap(rec.startTime, rec.endTime, other.startTime, other.endTime);
    });

    if (overlapping.length > 0) {
      const firstClash = overlapping[0];
      warnings.push({
        type: 'OVERLAPPING_ALLOCATION',
        severity: 'error',
        message: `Room ${rec.classroomCode} overlaps with Div ${firstClash.division} ${firstClash.subjectCode} (${firstClash.startTime}–${firstClash.endTime}).`,
      });
    }

    return { ...rec, warnings };
  });
}

/**
 * Converts validated/approved PilotExtractedRecord items into canonical TimetableEntry records.
 * Retains pending-review records explicitly labeled PENDING_REVIEW so nothing is silently discarded.
 */
export function convertPilotRecordsToTimetableEntries(
  records: PilotExtractedRecord[],
  classroomsMaster: Classroom[]
): TimetableEntry[] {
  const roomByCode = new Map<string, Classroom>();
  for (const r of classroomsMaster) {
    roomByCode.set(r.roomNumber.trim().toUpperCase(), r);
  }

  const nowIso = new Date().toISOString();

  return records.map((rec) => {
    const matched = rec.classroomCode
      ? roomByCode.get(rec.classroomCode.trim().toUpperCase())
      : undefined;

    return {
      id: `etc-${rec.tempId}`,
      classroomId: matched ? matched.id : rec.classroomCode,
      classroomCode: rec.classroomCode,
      classroomNumber: rec.classroomCode || '',
      buildingId: matched?.buildingId ?? null,
      building: matched?.building || 'Pending Verification',
      dayOfWeek: rec.dayOfWeek,
      startTime: rec.startTime,
      endTime: rec.endTime,
      subjectName: rec.subjectName,
      subjectCode: rec.subjectCode,
      department: rec.department,
      division: rec.division,
      facultyName: rec.facultyInitials,
      facultyInitials: rec.facultyInitials,
      batch: rec.batch,
      entryType: rec.entryType,
      parentSessionId: rec.parentSessionId,
      academicYear: rec.academicYear,
      semester: rec.semester,
      effectiveFrom: rec.effectiveFrom,
      sourceDocument: rec.sourceDocument,
      importBatchId: rec.importBatchId,
      verificationStatus: rec.verificationStatus,
      reviewNotes: rec.reviewNotes,
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });
}
