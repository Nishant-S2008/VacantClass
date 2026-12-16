import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ETC_PILOT_CLASSROOMS,
  ETC_PILOT_CLASSROOM_CODES,
} from '../data/etcPilotClassrooms';
import { ETC_PILOT_RAW_ROWS } from '../data/etcPilotTimetableSource';
import {
  convertPilotRecordsToTimetableEntries,
  extractPilotTimetableRecords,
  validatePilotExtractedRecords,
} from '../services/pilotImportService';
import { evaluateClassroomAvailability } from '../services/availabilityEngine';
import { LAB_STATUS_EXPIRY_MINUTES, STATUS_EXPIRY_MINUTES } from '../config/constants';
import { getEffectiveStatus, getRoomExpiryMinutes, isLabClassroom } from '../utils/statusUtils';
import { Reservation } from '../types';

const extracted = extractPilotTimetableRecords(ETC_PILOT_RAW_ROWS, ETC_PILOT_CLASSROOMS);
const timetableEntries = convertPilotRecordsToTimetableEntries(extracted, ETC_PILOT_CLASSROOMS);

// Monday 2026-09-28 (effective date of the timetable) at 09:30 local time
const MON_EFFECTIVE_NOW = new Date(2026, 8, 28, 9, 30, 0, 0);
const MON_EFFECTIVE_DATE = '2026-09-28';
// Tuesday 2026-09-29
const TUE_DATE = '2026-09-29';
// Wednesday 2026-09-30
const WED_DATE = '2026-09-30';
// Thursday 2026-10-01
const THU_DATE = '2026-10-01';
// Friday 2026-10-02
const FRI_DATE = '2026-10-02';

function minutesAgoFrom(mins: number, base: Date): string {
  return new Date(base.getTime() - mins * 60 * 1000).toISOString();
}

test('Classroom Master contains exact 27 unique source codes with confirmed 60-seat capacity and no inferred building/floor/facilities', () => {
  assert.equal(ETC_PILOT_CLASSROOM_CODES.length, 27);
  assert.equal(ETC_PILOT_CLASSROOMS.length, 27);

  for (const room of ETC_PILOT_CLASSROOMS) {
    assert.equal(room.id, room.roomNumber);
    assert.equal(room.verificationStatus, 'PENDING_VERIFICATION');
    assert.equal(room.building, 'Pending Verification');
    assert.equal(room.floor, 'Pending Verification');
    assert.equal(room.capacity, 60);
    assert.deepEqual(room.facilities, []);
    assert.equal(room.currentStatus, 'UNVERIFIED');
  }
});

test('Division D timetable extraction and schedule blocking', () => {
  const divD = extracted.filter((r) => r.division === 'D');
  assert.equal(divD.length, 42);

  // Monday 11:10-12:10 LAUC by LAS in 6501CR
  const monLauc = divD.find(
    (r) => r.dayOfWeek === 1 && r.startTime === '11:10' && r.subjectCode === 'LAUC'
  );
  assert.ok(monLauc);
  assert.equal(monLauc.facultyInitials, 'LAS');
  assert.equal(monLauc.classroomCode, '6501CR');
  assert.equal(monLauc.effectiveFrom, '2026-09-28');

  const room6501 = ETC_PILOT_CLASSROOMS.find((c) => c.id === '6501CR')!;
  const avail = evaluateClassroomAvailability(
    {
      classroomId: room6501.id,
      requestedDate: MON_EFFECTIVE_DATE,
      requestedStartTime: '11:15',
      requestedEndTime: '12:00',
      referenceNow: MON_EFFECTIVE_NOW,
    },
    room6501,
    timetableEntries,
    [],
    []
  );
  assert.equal(avail.timetable_conflict, true);
  assert.equal(avail.availability_status, 'CONFLICTING_SCHEDULE');
  assert.equal(avail.is_bookable, false);
});

test('Division E timetable extraction including Free periods and blank-room LAUC', () => {
  const divE = extracted.filter((r) => r.division === 'E');
  assert.equal(divE.length, 44);

  // Tuesday 09:00-10:00 Free and Friday 09:00-11:00 Free
  const freePeriods = divE.filter((r) => r.entryType === 'FREE');
  assert.equal(freePeriods.length, 2);

  // Wednesday 09:00-10:00 LAUC (RGT, blank room) flagged for review
  const wedBlankLauc = divE.find(
    (r) => r.dayOfWeek === 3 && r.startTime === '09:00' && r.subjectCode === 'LAUC'
  );
  assert.ok(wedBlankLauc);
  assert.equal(wedBlankLauc.classroomCode, null);
  assert.equal(wedBlankLauc.verificationStatus, 'PENDING_REVIEW');
  assert.ok(wedBlankLauc.warnings.some((w) => w.type === 'MISSING_ROOM_UNSPECIFIED'));
});

test('Division F timetable extraction including NEW-CC3 and 6515CR', () => {
  const divF = extracted.filter((r) => r.division === 'F');
  assert.equal(divF.length, 42);

  // Thursday 11:10-13:10 Lab: ECH-1 / LAUC-2 / FEE-3 -> 6408L / NEW-CC3 / 6507L
  const thuLab = divF.filter(
    (r) => r.dayOfWeek === 4 && r.startTime === '11:10' && r.endTime === '13:10'
  );
  assert.equal(thuLab.length, 3);
  assert.equal(thuLab[1].batch, '2');
  assert.equal(thuLab[1].subjectCode, 'LAUC');
  assert.equal(thuLab[1].facultyInitials, 'SRS');
  assert.equal(thuLab[1].classroomCode, 'NEW-CC3');

  const newCc3 = ETC_PILOT_CLASSROOMS.find((c) => c.id === 'NEW-CC3')!;
  const availThu = evaluateClassroomAvailability(
    {
      classroomId: newCc3.id,
      requestedDate: THU_DATE,
      requestedStartTime: '11:30',
      requestedEndTime: '12:30',
      referenceNow: MON_EFFECTIVE_NOW,
    },
    newCc3,
    timetableEntries,
    [],
    []
  );
  assert.equal(availThu.timetable_conflict, true);
  assert.equal(availThu.is_bookable, false);
});

test('Practical batch room assignments create 3 separate records sharing parentSessionId', () => {
  // Div D Monday 9:00-11:00 Lab: ECH-1 / LS-2 / FEE-3 | SKJ / BSS / VVP | 6407L / 6401CR / 6506L
  const monLabBatches = timetableEntries.filter(
    (e) => e.division === 'D' && e.dayOfWeek === 1 && e.startTime === '09:00'
  );
  assert.equal(monLabBatches.length, 3);
  assert.ok(monLabBatches.every((b) => b.entryType === 'PRACTICAL_BATCH'));
  assert.equal(new Set(monLabBatches.map((b) => b.parentSessionId)).size, 1);

  assert.deepEqual(
    monLabBatches.map((b) => [b.batch, b.subjectCode, b.facultyInitials, b.classroomCode]),
    [
      ['1', 'ECH', 'SKJ', '6407L'],
      ['2', 'LS', 'BSS', '6401CR'],
      ['3', 'FEE', 'VVP', '6506L'],
    ]
  );

  // Each of the 3 rooms is separately blocked during 09:00-11:00 on Monday
  for (const code of ['6407L', '6401CR', '6506L']) {
    const room = ETC_PILOT_CLASSROOMS.find((c) => c.id === code)!;
    const res = evaluateClassroomAvailability(
      {
        classroomId: room.id,
        requestedDate: MON_EFFECTIVE_DATE,
        requestedStartTime: '09:30',
        requestedEndTime: '10:30',
        referenceNow: MON_EFFECTIVE_NOW,
      },
      room,
      timetableEntries,
      [],
      []
    );
    assert.equal(res.timetable_conflict, true);
    assert.equal(res.availability_status, 'CONFLICTING_SCHEDULE');
  }
});

test('Missing room entries marked # are preserved as PENDING_REVIEW and never auto-assigned', () => {
  const hashEntries = extracted.filter((r) => r.sourceRawSubject.includes('#'));
  assert.equal(hashEntries.length, 11);

  for (const h of hashEntries) {
    assert.equal(h.classroomCode, null);
    assert.equal(h.entryType, 'UNASSIGNED_ROOM');
    assert.equal(h.verificationStatus, 'PENDING_REVIEW');
    assert.ok(h.warnings.some((w) => w.type === 'MISSING_ROOM_HASH'));
  }

  // Total manual review count = 11 (#) + 1 (Div E Wed LAUC blank room) = 12
  const allReview = extracted.filter((r) => r.verificationStatus === 'PENDING_REVIEW');
  assert.equal(allReview.length, 12);
});

test('Free periods do NOT prove any room is vacant', () => {
  // On Tuesday 09:00-10:00, Div E has Free, while Div D has Lab in 6508L/6506L/6505L
  // and Div F has Lab in 6408L/6502CR/6405CR.
  // An unscheduled room (e.g. 6401CR on Tuesday 09:00-10:00) without CR confirmation MUST remain UNVERIFIED.
  const room6401 = ETC_PILOT_CLASSROOMS.find((c) => c.id === '6401CR')!;
  const res = evaluateClassroomAvailability(
    {
      classroomId: room6401.id,
      requestedDate: TUE_DATE,
      requestedStartTime: '09:00',
      requestedEndTime: '10:00',
      referenceNow: new Date(2026, 8, 29, 9, 10, 0, 0),
    },
    room6401,
    timetableEntries,
    [],
    []
  );
  assert.equal(res.timetable_conflict, false);
  assert.equal(res.cr_verification_status, 'UNVERIFIED');
  assert.equal(res.availability_status, 'UNVERIFIED');
  assert.notEqual(res.availability_status, 'CONFIRMED_AVAILABLE_NOW');
});

test('Lunch periods and Empowerment Hour are non-classroom entries and do not block classrooms', () => {
  const lunches = extracted.filter((r) => r.entryType === 'LUNCH');
  const emps = extracted.filter((r) => r.entryType === 'EMPOWERMENT_HOUR');
  assert.equal(lunches.length, 15);
  assert.equal(emps.length, 3);
  assert.ok(lunches.every((l) => l.classroomCode === null));
  assert.ok(emps.every((e) => e.classroomCode === null));

  // Verify 6501CR at 12:10-13:10 on Monday (Lunch hour) is NOT blocked by Lunch
  const room6501 = {
    ...ETC_PILOT_CLASSROOMS.find((c) => c.id === '6501CR')!,
    currentStatus: 'VACANT' as const,
    lastUpdated: minutesAgoFrom(5, new Date(2026, 8, 28, 12, 20, 0, 0)),
  };
  const availLunch = evaluateClassroomAvailability(
    {
      classroomId: room6501.id,
      requestedDate: MON_EFFECTIVE_DATE,
      requestedStartTime: '12:15',
      requestedEndTime: '13:05',
      referenceNow: new Date(2026, 8, 28, 12, 20, 0, 0),
    },
    room6501,
    timetableEntries,
    [],
    []
  );
  assert.equal(availLunch.timetable_conflict, false);
  assert.equal(availLunch.availability_status, 'CONFIRMED_AVAILABLE_NOW');
});

test('Duplicate entries and overlapping room allocations are detected by validator', () => {
  // Confirm zero duplicates and zero cross-division overlaps in clean PDF extraction
  const sourceErrors = extracted.filter((r) =>
    r.warnings.some((w) => w.type === 'DUPLICATE_ENTRY' || w.type === 'OVERLAPPING_ALLOCATION')
  );
  assert.equal(sourceErrors.length, 0);

  // Inject a duplicate and an overlapping allocation for 6501CR on Monday 11:10-12:10
  const baseSample = extracted.find(
    (r) => r.division === 'D' && r.dayOfWeek === 1 && r.startTime === '11:10'
  )!;

  const duplicateRow = { ...baseSample, tempId: 'dup-test' };
  const overlapRow = {
    ...baseSample,
    tempId: 'ov-test',
    division: 'E' as const,
    subjectCode: 'TEST-OV',
    startTime: '11:30',
    endTime: '12:30',
  };

  const revalidated = validatePilotExtractedRecords(
    [baseSample, duplicateRow, overlapRow],
    ETC_PILOT_CLASSROOMS
  );

  assert.ok(revalidated[1].warnings.some((w) => w.type === 'DUPLICATE_ENTRY'));
  assert.ok(revalidated[2].warnings.some((w) => w.type === 'OVERLAPPING_ALLOCATION'));
});

test('60-minute classroom expiry vs 120-minute lab expiry rule', () => {
  assert.equal(STATUS_EXPIRY_MINUTES, 60);
  assert.equal(LAB_STATUS_EXPIRY_MINUTES, 120);

  const lab6407 = ETC_PILOT_CLASSROOMS.find((c) => c.id === '6407L')!;
  const labCc3 = ETC_PILOT_CLASSROOMS.find((c) => c.id === 'NEW-CC3')!;
  const room6501 = ETC_PILOT_CLASSROOMS.find((c) => c.id === '6501CR')!;

  assert.equal(isLabClassroom(lab6407), true);
  assert.equal(isLabClassroom(labCc3), true);
  assert.equal(isLabClassroom(room6501), false);
  assert.equal(getRoomExpiryMinutes(lab6407), 120);
  assert.equal(getRoomExpiryMinutes(labCc3), 120);
  assert.equal(getRoomExpiryMinutes(room6501), 60);

  // Regular classroom: 60m valid, 61m expired
  const ts60 = minutesAgoFrom(60, MON_EFFECTIVE_NOW);
  const ts61 = minutesAgoFrom(61, MON_EFFECTIVE_NOW);
  assert.equal(getEffectiveStatus('VACANT', ts60, getRoomExpiryMinutes(room6501), MON_EFFECTIVE_NOW), 'VACANT');
  assert.equal(getEffectiveStatus('VACANT', ts61, getRoomExpiryMinutes(room6501), MON_EFFECTIVE_NOW), 'UNVERIFIED');

  // Lab: 90m and 120m still valid for both VACANT and OCCUPIED, 121m expired to UNVERIFIED
  const ts90 = minutesAgoFrom(90, MON_EFFECTIVE_NOW);
  const ts120 = minutesAgoFrom(120, MON_EFFECTIVE_NOW);
  const ts121 = minutesAgoFrom(121, MON_EFFECTIVE_NOW);

  const labVacant90 = { ...lab6407, currentStatus: 'VACANT' as const, lastUpdated: ts90 };
  const labOccupied120 = { ...labCc3, currentStatus: 'OCCUPIED' as const, lastUpdated: ts120 };
  const labExpired121 = { ...lab6407, currentStatus: 'VACANT' as const, lastUpdated: ts121 };

  // Evaluate at Wednesday 15:30 (when 6407L and NEW-CC3 have no scheduled lab)
  const wedAfternoon = new Date(2026, 8, 30, 15, 30, 0, 0);
  const wedVacant90 = { ...labVacant90, lastUpdated: minutesAgoFrom(90, wedAfternoon) };
  const wedOccupied120 = { ...labOccupied120, lastUpdated: minutesAgoFrom(120, wedAfternoon) };
  const wedExpired121 = { ...labExpired121, lastUpdated: minutesAgoFrom(121, wedAfternoon) };

  const res90 = evaluateClassroomAvailability(
    {
      classroomId: wedVacant90.id,
      requestedDate: WED_DATE,
      requestedStartTime: '15:30',
      requestedEndTime: '16:30',
      referenceNow: wedAfternoon,
    },
    wedVacant90,
    timetableEntries,
    [],
    []
  );
  assert.equal(res90.cr_verification_status, 'VACANT');
  assert.equal(res90.availability_status, 'CONFIRMED_AVAILABLE_NOW');

  const res120 = evaluateClassroomAvailability(
    {
      classroomId: wedOccupied120.id,
      requestedDate: WED_DATE,
      requestedStartTime: '15:30',
      requestedEndTime: '16:30',
      referenceNow: wedAfternoon,
    },
    wedOccupied120,
    timetableEntries,
    [],
    []
  );
  assert.equal(res120.cr_verification_status, 'OCCUPIED');
  assert.equal(res120.availability_status, 'OCCUPIED');

  const res121 = evaluateClassroomAvailability(
    {
      classroomId: wedExpired121.id,
      requestedDate: WED_DATE,
      requestedStartTime: '15:30',
      requestedEndTime: '16:30',
      referenceNow: wedAfternoon,
    },
    wedExpired121,
    timetableEntries,
    [],
    []
  );
  assert.equal(res121.cr_verification_status, 'UNVERIFIED');
  assert.equal(res121.availability_status, 'UNVERIFIED');
});

test('Timetable and reservation conflicts block both immediate and future bookings', () => {
  const room6501 = {
    ...ETC_PILOT_CLASSROOMS.find((c) => c.id === '6501CR')!,
    currentStatus: 'VACANT' as const,
    lastUpdated: minutesAgoFrom(5, MON_EFFECTIVE_NOW),
  };

  // Future Monday (2026-10-05) 11:10-12:10 blocked by official Div D LAUC timetable
  const futureTimetableClash = evaluateClassroomAvailability(
    {
      classroomId: room6501.id,
      requestedDate: '2026-10-05',
      requestedStartTime: '11:10',
      requestedEndTime: '12:10',
      referenceNow: MON_EFFECTIVE_NOW,
    },
    room6501,
    timetableEntries,
    [],
    []
  );
  assert.equal(futureTimetableClash.is_future_query, true);
  assert.equal(futureTimetableClash.timetable_conflict, true);
  assert.equal(futureTimetableClash.is_bookable, false);

  // Future Friday (2026-10-02) 15:30-16:30 in 6501CR has no timetable lecture,
  // but an active reservation blocks it independently of current CR status
  const resConflict: Reservation = {
    id: 'res-pilot-1',
    classroomId: '6501CR',
    classroomNumber: '6501CR',
    building: 'Pending Verification',
    floor: 'Pending Verification',
    date: FRI_DATE,
    startTime: '15:00',
    endTime: '16:30',
    purpose: 'Extra Tutorial',
    subjectCode: 'LAUC-EXTRA',
    studentCount: 50,
    instructorName: 'LAS',
    instructorEmail: 'las@pccoe.edu',
    status: 'CONFIRMED',
    createdAt: MON_EFFECTIVE_NOW.toISOString(),
  };

  const futureResClash = evaluateClassroomAvailability(
    {
      classroomId: room6501.id,
      requestedDate: FRI_DATE,
      requestedStartTime: '15:30',
      requestedEndTime: '16:30',
      referenceNow: MON_EFFECTIVE_NOW,
    },
    room6501,
    timetableEntries,
    [],
    [resConflict]
  );
  assert.equal(futureResClash.reservation_conflict, true);
  assert.equal(futureResClash.availability_status, 'CONFLICTING_SCHEDULE');
  assert.equal(futureResClash.is_bookable, false);

  // Future Wednesday (2026-09-30) 15:30-16:30 in 6501CR is free of timetable & reservations
  const futureClear = evaluateClassroomAvailability(
    {
      classroomId: room6501.id,
      requestedDate: WED_DATE,
      requestedStartTime: '15:30',
      requestedEndTime: '16:30',
      referenceNow: MON_EFFECTIVE_NOW,
    },
    room6501,
    timetableEntries,
    [],
    [resConflict]
  );
  assert.equal(futureClear.is_future_query, true);
  assert.equal(futureClear.availability_status, 'SCHEDULED_FUTURE_AVAILABLE');
  assert.equal(futureClear.is_bookable, true);
});
