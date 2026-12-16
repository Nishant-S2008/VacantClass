import { TimetableEntry, TimetableException } from '../types';
import { formatDateLocal } from '../services/availabilityEngine';

/**
 * Legacy Phase 3 demonstration helper (kept for reference only;
 * active pilot uses ETC_Timetable_Div_D_E_F.pdf via etcPilotTimetableSource.ts).
 */
export function createDemoTimetableEntries(): TimetableEntry[] {
  const now = new Date();
  const todayDow = now.getDay();
  const nowIso = now.toISOString();

  return [
    {
      id: 'demo-tt-1',
      classroomId: 'room-a202',
      classroomNumber: 'A-202',
      building: 'Engineering Block',
      dayOfWeek: todayDow,
      startTime: '09:00',
      endTime: '10:30',
      subjectName: 'Database Architecture [Demo]',
      subjectCode: 'DEMO-CS204',
      department: 'Computer Science',
      division: 'CS-A',
      facultyName: 'Prof. K. Verma (Demo)',
      entryType: 'LECTURE',
      verificationStatus: 'VERIFIED',
      academicYear: '2026-27',
      semester: 'Demo Term',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function createDemoTimetableExceptions(): TimetableException[] {
  const todayStr = formatDateLocal(new Date());
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'demo-ex-1',
      timetableEntryId: 'demo-tt-1',
      classroomId: 'room-a202',
      classroomNumber: 'A-202',
      building: 'Engineering Block',
      exceptionDate: todayStr,
      exceptionType: 'CANCELLED',
      startTime: '09:00',
      endTime: '10:30',
      subjectName: 'Database Architecture [Demo]',
      subjectCode: 'DEMO-CS204',
      facultyName: 'Prof. K. Verma (Demo)',
      reason: 'Demonstration cancellation',
      isDemo: true,
      createdAt: nowIso,
    },
  ];
}
