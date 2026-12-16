import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATUS_EXPIRY_MINUTES,
} from '../config/constants';
import {
  getEffectiveStatus,
  isStatusExpired,
} from '../utils/statusUtils';
import {
  evaluateClassroomAvailability,
  formatDateLocal,
  getDayOfWeekFromDate,
} from '../services/availabilityEngine';
import {
  inferCsvColumnMapping,
  parseCsvText,
  validateTimetableCsvRows,
} from '../services/csvTimetableService';
import {
  Classroom,
  Reservation,
  TimetableEntry,
  TimetableException,
} from '../types';

// Fixed reference clock: Monday, 2026-12-07 at 10:30:00 local time
const REF_NOW = new Date(2026, 11, 7, 10, 30, 0, 0);
const TODAY = formatDateLocal(REF_NOW); // '2026-12-07'
const TODAY_DOW = getDayOfWeekFromDate(TODAY); // 1 (Monday)
const FUTURE_DATE = '2026-12-14'; // Next Monday

function minutesAgoIso(mins: number, from: Date = REF_NOW): string {
  return new Date(from.getTime() - mins * 60 * 1000).toISOString();
}

function makeRoom(overrides: Partial<Classroom> = {}): Classroom {
  return {
    id: 'room-a201',
    roomNumber: 'A-201',
    name: 'Standard Lecture Hall A-201',
    building: 'Engineering Block',
    buildingId: 'b0000000-0000-0000-0000-000000000001',
    floor: 'Second Floor',
    capacity: 60,
    type: 'Standard Classroom',
    facilities: ['Projector', 'Air Conditioning', 'Audio/PA System'],
    currentStatus: 'VACANT',
    lastUpdated: minutesAgoIso(10),
    note: 'Verified clear',
    ...overrides,
  };
}

function makeTimetableEntry(overrides: Partial<TimetableEntry> = {}): TimetableEntry {
  return {
    id: 'tt-1',
    classroomId: 'room-a201',
    classroomNumber: 'A-201',
    building: 'Engineering Block',
    dayOfWeek: TODAY_DOW,
    startTime: '10:00',
    endTime: '11:00',
    subjectName: 'Operating Systems',
    subjectCode: 'CS302',
    department: 'Computer Science',
    division: 'CS-A',
    facultyName: 'Dr. Sarah Jenkins',
    academicYear: '2026-27',
    semester: 'Term II',
    entryType: 'LECTURE',
    verificationStatus: 'VERIFIED',
    createdAt: REF_NOW.toISOString(),
    updatedAt: REF_NOW.toISOString(),
    ...overrides,
  };
}

function makeReservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'res-1',
    classroomId: 'room-a201',
    classroomNumber: 'A-201',
    building: 'Engineering Block',
    floor: 'Second Floor',
    date: TODAY,
    startTime: '10:00',
    endTime: '11:00',
    purpose: 'Extra Makeup Lecture',
    subjectCode: 'CS399',
    studentCount: 40,
    instructorName: 'Dr. Sarah Jenkins',
    instructorEmail: 's.jenkins@campus.edu',
    status: 'CONFIRMED',
    createdAt: REF_NOW.toISOString(),
    ...overrides,
  };
}

test('Centralized expiry configuration is strictly 60 minutes', () => {
  assert.equal(STATUS_EXPIRY_MINUTES, 60);
});

test('1. Classroom has no scheduled lecture and recent VACANT confirmation', () => {
  const room = makeRoom({
    currentStatus: 'VACANT',
    lastUpdated: minutesAgoIso(15),
  });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      expectedStudentCount: 45,
      requiredFacilities: ['Projector'],
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );

  assert.equal(result.availability_status, 'CONFIRMED_AVAILABLE_NOW');
  assert.equal(result.timetable_conflict, false);
  assert.equal(result.reservation_conflict, false);
  assert.equal(result.cr_verification_status, 'VACANT');
  assert.equal(result.capacity_suitable, true);
  assert.equal(result.facilities_suitable, true);
  assert.equal(result.is_bookable, true);
  assert.equal(result.conflict_reason, null);
});

test('2. Classroom has a scheduled lecture', () => {
  const room = makeRoom({
    currentStatus: 'VACANT',
    lastUpdated: minutesAgoIso(10),
  });
  const entry = makeTimetableEntry({ startTime: '10:00', endTime: '11:30' });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [entry],
    [],
    []
  );

  assert.equal(result.timetable_conflict, true);
  assert.equal(result.availability_status, 'CONFLICTING_SCHEDULE');
  assert.equal(result.is_bookable, false);
  assert.ok(result.conflict_reason?.includes('CS302'));
});

test('3. Classroom has an active reservation', () => {
  const room = makeRoom({
    currentStatus: 'VACANT',
    lastUpdated: minutesAgoIso(5),
  });
  const reservation = makeReservation({ startTime: '10:15', endTime: '11:15' });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    [reservation]
  );

  assert.equal(result.reservation_conflict, true);
  assert.equal(result.availability_status, 'CONFLICTING_SCHEDULE');
  assert.equal(result.is_bookable, false);
  assert.ok(result.conflict_reason?.includes('Active Faculty Reservation'));
});

test('4. Classroom has recent OCCUPIED confirmation', () => {
  const room = makeRoom({
    currentStatus: 'OCCUPIED',
    lastUpdated: minutesAgoIso(20),
    note: 'Seminar ongoing',
  });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );

  assert.equal(result.cr_verification_status, 'OCCUPIED');
  assert.equal(result.availability_status, 'OCCUPIED');
  assert.equal(result.is_bookable, false);
});

test('5. Classroom has no CR confirmation', () => {
  const room = makeRoom({
    currentStatus: 'UNVERIFIED',
    lastUpdated: '',
  });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );

  assert.equal(result.cr_verification_status, 'UNVERIFIED');
  assert.equal(result.availability_status, 'UNVERIFIED');
  assert.notEqual(result.availability_status, 'CONFIRMED_AVAILABLE_NOW');
});

test('6. CR confirmation is 59 minutes old (still valid)', () => {
  const ts59 = minutesAgoIso(59);
  assert.equal(isStatusExpired(ts59, STATUS_EXPIRY_MINUTES, REF_NOW), false);
  assert.equal(getEffectiveStatus('VACANT', ts59, STATUS_EXPIRY_MINUTES, REF_NOW), 'VACANT');

  const room = makeRoom({ currentStatus: 'VACANT', lastUpdated: ts59 });
  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );
  assert.equal(result.cr_verification_status, 'VACANT');
  assert.equal(result.availability_status, 'CONFIRMED_AVAILABLE_NOW');
});

test('7. CR confirmation is exactly 60 minutes old (still valid; expired strictly when > 60)', () => {
  const ts60 = minutesAgoIso(60);
  assert.equal(isStatusExpired(ts60, STATUS_EXPIRY_MINUTES, REF_NOW), false);
  assert.equal(getEffectiveStatus('VACANT', ts60, STATUS_EXPIRY_MINUTES, REF_NOW), 'VACANT');

  const room = makeRoom({ currentStatus: 'VACANT', lastUpdated: ts60 });
  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );
  assert.equal(result.cr_verification_status, 'VACANT');
  assert.equal(result.availability_status, 'CONFIRMED_AVAILABLE_NOW');
});

test('8. CR confirmation is older than 60 minutes (becomes UNVERIFIED)', () => {
  const ts61 = minutesAgoIso(61);
  assert.equal(isStatusExpired(ts61, STATUS_EXPIRY_MINUTES, REF_NOW), true);
  assert.equal(getEffectiveStatus('VACANT', ts61, STATUS_EXPIRY_MINUTES, REF_NOW), 'UNVERIFIED');

  const room = makeRoom({ currentStatus: 'VACANT', lastUpdated: ts61 });
  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );
  assert.equal(result.cr_verification_status, 'UNVERIFIED');
  assert.equal(result.availability_status, 'UNVERIFIED');
});

test('9. Lecture finishes early and CR submits a new VACANT confirmation without deleting timetable', () => {
  const entry = makeTimetableEntry({ startTime: '10:00', endTime: '11:00' });
  const roomAfterEarlyFinish = makeRoom({
    currentStatus: 'VACANT',
    lastUpdated: minutesAgoIso(2),
    note: 'Lecture finished early at 10:28',
  });

  // During the original timetable window (10:30-11:00): CR status is VACANT,
  // official timetable conflict is preserved & flagged, and confirmed availability is NOT falsely claimed.
  const duringLectureSlot = evaluateClassroomAvailability(
    {
      classroomId: roomAfterEarlyFinish.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    roomAfterEarlyFinish,
    [entry],
    [],
    []
  );

  assert.equal(duringLectureSlot.cr_verification_status, 'VACANT');
  assert.equal(duringLectureSlot.timetable_conflict, true);
  assert.equal(duringLectureSlot.availability_status, 'CONFLICTING_SCHEDULE');
  assert.ok(duringLectureSlot.early_finish_note?.includes('Lecture finished early'));

  // Immediately after official lecture end (11:00-12:00), no timetable conflict and CR VACANT is active
  const afterLectureSlot = evaluateClassroomAvailability(
    {
      classroomId: roomAfterEarlyFinish.id,
      requestedDate: TODAY,
      requestedStartTime: '11:00',
      requestedEndTime: '12:00',
      referenceNow: REF_NOW,
    },
    roomAfterEarlyFinish,
    [entry],
    [],
    []
  );
  assert.equal(afterLectureSlot.timetable_conflict, false);
  assert.equal(afterLectureSlot.cr_verification_status, 'VACANT');
  assert.equal(afterLectureSlot.availability_status, 'CONFIRMED_AVAILABLE_NOW');
});

test('10. Two reservations overlap', () => {
  const room = makeRoom();
  const existingRes = makeReservation({
    date: FUTURE_DATE,
    startTime: '14:00',
    endTime: '15:30',
  });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: FUTURE_DATE,
      requestedStartTime: '15:00',
      requestedEndTime: '16:00',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    [existingRes]
  );

  assert.equal(result.reservation_conflict, true);
  assert.equal(result.availability_status, 'CONFLICTING_SCHEDULE');
  assert.equal(result.is_bookable, false);
});

test('11. Expected student count exceeds room capacity', () => {
  const room = makeRoom({ capacity: 60 });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      expectedStudentCount: 85,
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );

  assert.equal(result.capacity_suitable, false);
  assert.equal(result.is_bookable, false);
  assert.ok(result.conflict_reason?.includes('Insufficient Seating Capacity'));
});

test('12. Required facility is missing', () => {
  const room = makeRoom({ facilities: ['Projector', 'Air Conditioning'] });

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      requiredFacilities: ['Projector', 'Smart Board'],
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );

  assert.equal(result.facilities_suitable, false);
  assert.equal(result.is_bookable, false);
  assert.ok(result.conflict_reason?.includes('Smart Board'));
});

test('13. Timetable import contains invalid records', () => {
  const csv = [
    'Room,Weekday,From,To,CourseCode,CourseTitle,Instructor,Dept,Div',
    'A-201,Monday,09:00,10:00,CS101,Intro to CS,Dr. Rao,CSE,A',
    'UNKNOWN-999,Monday,09:00,10:00,CS102,Bad Room,Dr. Rao,CSE,A',
    'A-201,Funday,09:00,10:00,CS103,Bad Day,Dr. Rao,CSE,A',
    'A-201,Tuesday,11:00,10:00,CS104,Bad Time Order,Dr. Rao,CSE,A',
  ].join('\n');

  const parsed = parseCsvText(csv);
  const mapping = inferCsvColumnMapping(parsed.headers);
  const rooms = [makeRoom()];
  const validated = validateTimetableCsvRows(parsed.rows, mapping, rooms, []);

  assert.equal(validated.length, 4);
  assert.equal(validated[0].status, 'VALID');
  assert.equal(validated[1].status, 'INVALID');
  assert.ok(validated[1].errors.some((e) => e.includes('Unknown classroom')));
  assert.equal(validated[2].status, 'INVALID');
  assert.ok(validated[2].errors.some((e) => e.includes('Invalid day of week')));
  assert.equal(validated[3].status, 'INVALID');
  assert.ok(validated[3].errors.some((e) => e.includes('end time')));
});

test('14. Two timetable entries overlap', () => {
  const csv = [
    'classroom_number,day_of_week,start_time,end_time,subject_code,subject_name,faculty_name',
    'A-201,Monday,09:00,10:30,CS201,Data Structures,Prof. A',
    'A-201,Monday,10:00,11:00,CS202,Algorithms,Prof. B',
  ].join('\n');

  const parsed = parseCsvText(csv);
  const mapping = inferCsvColumnMapping(parsed.headers);
  const rooms = [makeRoom()];
  const validated = validateTimetableCsvRows(parsed.rows, mapping, rooms, []);

  assert.equal(validated[0].status, 'VALID');
  assert.equal(validated[1].status, 'OVERLAP');
  assert.ok(validated[1].errors.some((e) => e.includes('Overlaps CSV row #1')));

  // Also test overlap against existing timetable entries
  const existing = [makeTimetableEntry({ dayOfWeek: 1, startTime: '09:00', endTime: '10:30' })];
  const validatedAgainstExisting = validateTimetableCsvRows(
    [parsed.rows[1]],
    mapping,
    rooms,
    existing
  );
  assert.equal(validatedAgainstExisting[0].status, 'OVERLAP');
});

test('15. Timetable exception cancels a scheduled lecture', () => {
  const room = makeRoom({
    currentStatus: 'VACANT',
    lastUpdated: minutesAgoIso(10),
  });
  const entry = makeTimetableEntry({ startTime: '10:00', endTime: '11:30' });
  const cancellation: TimetableException = {
    id: 'ex-cancel-1',
    timetableEntryId: entry.id,
    classroomId: room.id,
    classroomNumber: room.roomNumber,
    exceptionDate: TODAY,
    exceptionType: 'CANCELLED',
    startTime: '10:00',
    endTime: '11:30',
    reason: 'Faculty attending academic senate',
    createdAt: REF_NOW.toISOString(),
  };

  const result = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: TODAY,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [entry],
    [cancellation],
    []
  );

  assert.equal(result.timetable_conflict, false);
  assert.equal(result.availability_status, 'CONFIRMED_AVAILABLE_NOW');
  assert.equal(result.is_bookable, true);
  assert.equal(result.applied_exceptions.length, 1);
});

test('Future query does not use today CR confirmation as proof of future availability', () => {
  const room = makeRoom({
    currentStatus: 'VACANT',
    lastUpdated: minutesAgoIso(5),
  });

  const futureResult = evaluateClassroomAvailability(
    {
      classroomId: room.id,
      requestedDate: FUTURE_DATE,
      requestedStartTime: '10:30',
      requestedEndTime: '11:30',
      referenceNow: REF_NOW,
    },
    room,
    [],
    [],
    []
  );

  assert.equal(futureResult.is_future_query, true);
  assert.equal(futureResult.availability_status, 'SCHEDULED_FUTURE_AVAILABLE');
  assert.notEqual(futureResult.availability_status, 'CONFIRMED_AVAILABLE_NOW');
});
