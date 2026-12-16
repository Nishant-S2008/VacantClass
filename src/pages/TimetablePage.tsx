import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Plus,
  Upload,
  Edit3,
  Trash2,
  Clock,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Lock,
  Calendar,
  Filter,
  X,
  Layers,
  FileCheck2,
} from 'lucide-react';
import { useClassroom } from '../context/ClassroomContext';
import {
  Building,
  TimetableEntry,
  TimetableExceptionType,
} from '../types';
import { DAYS_OF_WEEK } from '../config/constants';
import {
  formatDateLocal,
  getDayOfWeekFromDate,
} from '../services/availabilityEngine';
import { TimetableCsvImport } from '../components/timetable/TimetableCsvImport';

const EXCEPTION_LABELS: Record<TimetableExceptionType, string> = {
  CANCELLED: 'Cancelled Lecture',
  RESCHEDULED: 'Rescheduled Lecture',
  EXTRA_LECTURE: 'Extra Lecture',
  ROOM_CHANGE: 'Room Change',
  HOLIDAY: 'College Holiday',
  SPECIAL_EVENT: 'Special Event',
};

export const TimetablePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    classrooms,
    timetableEntries,
    timetableExceptions,
    currentRole,
    selectedBuilding,
    setSelectedBuilding,
    addTimetableEntry,
    updateTimetableEntry,
    deleteTimetableEntry,
    addTimetableException,
    deleteTimetableException,
    isLoading,
  } = useClassroom();

  const isAdmin = currentRole === 'Admin';

  // View & Filter states
  const [viewMode, setViewMode] = useState<'WEEKLY' | 'DAILY'>('WEEKLY');
  const [selectedDivision, setSelectedDivision] = useState<'ALL' | 'D' | 'E' | 'F'>('D');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>('2026-09-28'); // Effective date W.E.F. 28/09/2026
  const [selectedDay, setSelectedDay] = useState<number>(1); // Monday

  // Admin panels
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [showExceptionModal, setShowExceptionModal] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Entry form state
  const [formRoom, setFormRoom] = useState<string>('6501CR');
  const [formDay, setFormDay] = useState<number>(1);
  const [formStart, setFormStart] = useState<string>('09:00');
  const [formEnd, setFormEnd] = useState<string>('10:00');
  const [formSubjectName, setFormSubjectName] = useState<string>('');
  const [formSubjectCode, setFormSubjectCode] = useState<string>('');
  const [formFaculty, setFormFaculty] = useState<string>('');
  const [formDiv, setFormDiv] = useState<'D' | 'E' | 'F'>('D');
  const [formBatch, setFormBatch] = useState<string>('');
  const [formEffFrom, setFormEffFrom] = useState<string>('2026-09-28');
  const [formEffUntil, setFormEffUntil] = useState<string>('');

  // Exception form state
  const [exDate, setExDate] = useState<string>(formatDateLocal(new Date()));
  const [exType, setExType] = useState<TimetableExceptionType>('CANCELLED');
  const [exRoom, setExRoom] = useState<string>('6501CR');
  const [exReplRoom, setExReplRoom] = useState<string>('');
  const [exEntryId, setExEntryId] = useState<string>('');
  const [exStart, setExStart] = useState<string>('09:00');
  const [exEnd, setExEnd] = useState<string>('10:00');
  const [exSubject, setExSubject] = useState<string>('');
  const [exFaculty, setExFaculty] = useState<string>('');
  const [exReason, setExReason] = useState<string>('');

  const buildings = useMemo<(Building | 'All Buildings')[]>(
    () => ['All Buildings', ...Array.from(new Set(classrooms.map((c) => c.building)))],
    [classrooms]
  );

  const buildingRooms = useMemo(() => {
    return selectedBuilding === 'All Buildings'
      ? classrooms
      : classrooms.filter((c) => c.building === selectedBuilding);
  }, [classrooms, selectedBuilding]);

  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    if (newDate) {
      const dow = getDayOfWeekFromDate(newDate);
      setSelectedDay(dow >= 1 && dow <= 5 ? dow : 1);
    }
  };

  // Filtered entries
  const filteredEntries = useMemo(() => {
    return timetableEntries
      .filter((entry) => {
        if (selectedDivision !== 'ALL' && entry.division !== selectedDivision) {
          return false;
        }
        if (
          selectedBuilding !== 'All Buildings' &&
          entry.classroomNumber &&
          entry.building !== selectedBuilding
        ) {
          return false;
        }
        if (selectedRoomFilter !== 'ALL' && entry.classroomNumber !== selectedRoomFilter) {
          return false;
        }
        if (viewMode === 'DAILY' && entry.dayOfWeek !== selectedDay) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const timeCmp = a.startTime.localeCompare(b.startTime);
        if (timeCmp !== 0) return timeCmp;
        return (a.batch || '').localeCompare(b.batch || '');
      });
  }, [
    timetableEntries,
    selectedDivision,
    selectedBuilding,
    selectedRoomFilter,
    viewMode,
    selectedDay,
  ]);

  const dateExceptions = useMemo(() => {
    return timetableExceptions.filter((ex) => {
      if (ex.exceptionDate !== selectedDate) return false;
      if (
        selectedRoomFilter !== 'ALL' &&
        ex.classroomNumber &&
        ex.classroomNumber !== selectedRoomFilter &&
        ex.replacementClassroomNumber !== selectedRoomFilter
      ) {
        return false;
      }
      return true;
    });
  }, [timetableExceptions, selectedDate, selectedRoomFilter]);

  const pendingReviewCount = useMemo(
    () => timetableEntries.filter((e) => e.verificationStatus === 'PENDING_REVIEW').length,
    [timetableEntries]
  );

  const openAddEntryModal = () => {
    setEditingEntry(null);
    setFormRoom(selectedRoomFilter !== 'ALL' ? selectedRoomFilter : '6501CR');
    setFormDay(selectedDay >= 1 && selectedDay <= 5 ? selectedDay : 1);
    setFormStart('09:00');
    setFormEnd('10:00');
    setFormSubjectName('');
    setFormSubjectCode('');
    setFormFaculty('');
    setFormDiv(selectedDivision === 'ALL' ? 'D' : selectedDivision);
    setFormBatch('');
    setFormEffFrom('2026-09-28');
    setFormEffUntil('');
    setShowEntryModal(true);
  };

  const openEditEntryModal = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setFormRoom(entry.classroomNumber);
    setFormDay(entry.dayOfWeek);
    setFormStart(entry.startTime);
    setFormEnd(entry.endTime);
    setFormSubjectName(entry.subjectName);
    setFormSubjectCode(entry.subjectCode);
    setFormFaculty(entry.facultyInitials || entry.facultyName);
    setFormDiv((entry.division as 'D' | 'E' | 'F') || 'D');
    setFormBatch(entry.batch || '');
    setFormEffFrom(entry.effectiveFrom || '2026-09-28');
    setFormEffUntil(entry.effectiveUntil || '');
    setShowEntryModal(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const room = formRoom ? classrooms.find((c) => c.roomNumber === formRoom) : undefined;

    const payload: Omit<TimetableEntry, 'id' | 'createdAt' | 'updatedAt'> = {
      classroomId: room ? room.id : null,
      classroomCode: room ? room.roomNumber : null,
      classroomNumber: room ? room.roomNumber : '',
      buildingId: room?.buildingId ?? null,
      building: room ? room.building : 'Pending Verification',
      dayOfWeek: formDay,
      startTime: formStart,
      endTime: formEnd,
      subjectName: (formSubjectName || formSubjectCode).trim(),
      subjectCode: formSubjectCode.trim(),
      department: 'AS&H',
      division: formDiv,
      facultyName: formFaculty.trim(),
      facultyInitials: formFaculty.trim(),
      batch: formBatch.trim() || null,
      entryType: !room
        ? 'UNASSIGNED_ROOM'
        : formBatch.trim()
        ? 'PRACTICAL_BATCH'
        : 'LECTURE',
      parentSessionId: editingEntry?.parentSessionId ?? null,
      academicYear: '2026–27',
      semester: 'Semester I',
      effectiveFrom: formEffFrom || '2026-09-28',
      effectiveUntil: formEffUntil || undefined,
      sourceDocument: editingEntry?.sourceDocument || 'Admin Manual Entry',
      verificationStatus: room ? 'APPROVED' : 'PENDING_REVIEW',
      isDemo: false,
    };

    const res = editingEntry
      ? await updateTimetableEntry(editingEntry.id, payload)
      : await addTimetableEntry(payload);

    if (res.success) {
      setFeedback({ type: 'success', message: res.message });
      setShowEntryModal(false);
    } else {
      setFeedback({ type: 'error', message: res.message });
    }
  };

  const handleDeleteEntry = async (id: string) => {
    const res = await deleteTimetableEntry(id);
    setFeedback({ type: res.success ? 'success' : 'error', message: res.message });
  };

  const handleSaveException = async (e: React.FormEvent) => {
    e.preventDefault();
    const room = exRoom ? classrooms.find((c) => c.roomNumber === exRoom) : undefined;
    const replRoom = exReplRoom ? classrooms.find((c) => c.roomNumber === exReplRoom) : undefined;

    const res = await addTimetableException({
      timetableEntryId: exEntryId || undefined,
      classroomId: exType === 'HOLIDAY' && !exRoom ? undefined : room?.id,
      classroomNumber: exType === 'HOLIDAY' && !exRoom ? undefined : room?.roomNumber,
      buildingId: room?.buildingId ?? undefined,
      building: room?.building,
      exceptionDate: exDate,
      exceptionType: exType,
      startTime: exType === 'HOLIDAY' ? undefined : exStart,
      endTime: exType === 'HOLIDAY' ? undefined : exEnd,
      replacementClassroomId: exType === 'ROOM_CHANGE' ? replRoom?.id : undefined,
      replacementClassroomNumber: exType === 'ROOM_CHANGE' ? replRoom?.roomNumber : undefined,
      subjectName: exSubject || undefined,
      subjectCode: exSubject || undefined,
      facultyName: exFaculty || undefined,
      reason: exReason.trim() || EXCEPTION_LABELS[exType],
      isDemo: false,
    });

    if (res.success) {
      setFeedback({ type: 'success', message: res.message });
      setShowExceptionModal(false);
    } else {
      setFeedback({ type: 'error', message: res.message });
    }
  };

  const renderEntryCard = (entry: TimetableEntry) => {
    const cancelledOnSelectedDate = timetableExceptions.some(
      (ex) =>
        ex.exceptionDate === selectedDate &&
        (ex.exceptionType === 'CANCELLED' || ex.exceptionType === 'HOLIDAY') &&
        (ex.timetableEntryId === entry.id ||
          (!ex.timetableEntryId &&
            (!ex.classroomNumber || ex.classroomNumber === entry.classroomNumber)))
    );

    const isSpecial = ['LUNCH', 'FREE', 'EMPOWERMENT_HOUR'].includes(entry.entryType);
    const isUnassigned =
      entry.entryType === 'UNASSIGNED_ROOM' || entry.verificationStatus === 'PENDING_REVIEW';

    return (
      <div
        key={entry.id}
        className={`p-3.5 rounded-2xl border text-xs space-y-1.5 transition-all ${
          cancelledOnSelectedDate
            ? 'bg-amber-50/50 border-amber-200'
            : isSpecial
            ? 'bg-slate-100/70 border-slate-200/80'
            : isUnassigned
            ? 'bg-amber-50/70 border-amber-300/80'
            : 'bg-slate-50/70 border-slate-200/80 hover:border-brand-blue/40'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-brand-blue">
            <Clock className="w-3 h-3" />
            <span>
              {entry.startTime} – {entry.endTime}
            </span>
          </div>

          <div className="flex items-center gap-1 flex-wrap justify-end">
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-200 text-slate-700">
              Div {entry.division}
            </span>
            {entry.batch && (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-sky-100 text-brand-blue inline-flex items-center gap-0.5">
                <Layers className="w-2.5 h-2.5" />
                Batch {entry.batch}
              </span>
            )}
            {entry.classroomNumber ? (
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-[#111C35] text-white font-mono">
                {entry.classroomNumber}
              </span>
            ) : isSpecial ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200 text-slate-600">
                Non-Room
              </span>
            ) : (
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-200 text-amber-900">
                Pending Room
              </span>
            )}
          </div>
        </div>

        <div>
          <div className="font-extrabold text-[#111C35] flex items-center gap-1.5">
            <span className={cancelledOnSelectedDate ? 'line-through opacity-60' : ''}>
              {entry.entryType === 'PRACTICAL_BATCH'
                ? `${entry.subjectCode} (Lab Batch ${entry.batch})`
                : entry.subjectName || entry.subjectCode}
            </span>
          </div>
          {cancelledOnSelectedDate && (
            <span className="text-[10px] font-bold text-amber-700 block">
              Cancelled / Holiday on {selectedDate}
            </span>
          )}
          {isUnassigned && (
            <span className="text-[10px] font-semibold text-amber-800 block">
              {entry.reviewNotes || 'Requires admin room verification'}
            </span>
          )}
        </div>

        {!isSpecial && (
          <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-200/60">
            <span className="truncate font-medium">
              Faculty: <strong>{entry.facultyInitials || entry.facultyName || 'TBD'}</strong>
            </span>
            <span className="font-semibold text-slate-400 flex-shrink-0">
              {entry.department}
            </span>
          </div>
        )}

        {isAdmin && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={() => openEditEntryModal(entry)}
              className="text-[11px] font-bold text-slate-500 hover:text-brand-blue inline-flex items-center gap-1"
            >
              <Edit3 className="w-3 h-3" />
              Edit
            </button>
            <button
              onClick={() => handleDeleteEntry(entry.id)}
              className="text-[11px] font-bold text-slate-500 hover:text-rose-600 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-wider flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" />
              PCCOE • Dept. of AS&amp;H • E&amp;TC First Year
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111C35] tracking-tight">
            E&amp;TC Master Timetable (Divisions D, E, F)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Semester I, Academic Year 2026–27 • W.E.F. 28/09/2026 • Source: ETC_Timetable_Div_D_E_F.pdf
          </p>
        </div>

        {/* Admin Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <>
              <button
                onClick={() => navigate('/import-review')}
                className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-amber-600" />
                <span>Import Review ({pendingReviewCount} Pending)</span>
              </button>
              <button
                onClick={openAddEntryModal}
                className="px-3.5 py-2 rounded-xl bg-[#111C35] hover:bg-brand-blue text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Entry</span>
              </button>
              <button
                onClick={() => setShowExceptionModal(true)}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Add Exception</span>
              </button>
              <button
                onClick={() => setShowCsvImport((prev) => !prev)}
                className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-brand-blue text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{showCsvImport ? 'Hide CSV' : 'CSV Import'}</span>
              </button>
            </>
          ) : (
            <div className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-600 font-semibold inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Read-Only View (Admins can edit or review imports)</span>
            </div>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* CSV Import Drawer (Admin Only) */}
      {showCsvImport && isAdmin && (
        <TimetableCsvImport
          onSuccess={(msg) => setFeedback({ type: 'success', message: msg })}
          onClose={() => setShowCsvImport(false)}
        />
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          {/* Division Selector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-[#111C35] uppercase tracking-wider flex items-center gap-1.5 mr-1">
              <Filter className="w-4 h-4 text-brand-blue" />
              E&amp;TC Division:
            </span>
            {(['D', 'E', 'F', 'ALL'] as const).map((div) => (
              <button
                key={div}
                onClick={() => setSelectedDivision(div)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedDivision === div
                    ? 'bg-[#111C35] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {div === 'ALL' ? 'All Divisions (D, E, F)' : `Division ${div}`}
              </button>
            ))}
          </div>

          {/* Weekly vs Daily Switcher */}
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setViewMode('WEEKLY')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'WEEKLY'
                  ? 'bg-[#111C35] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Weekly Grid (Mon–Fri)
            </button>
            <button
              onClick={() => setViewMode('DAILY')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'DAILY'
                  ? 'bg-[#111C35] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily Schedule
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Classroom */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-400 uppercase block">Classroom</label>
            <select
              value={selectedRoomFilter}
              onChange={(e) => setSelectedRoomFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            >
              <option value="ALL">All Classrooms</option>
              {buildingRooms.map((r) => (
                <option key={r.id} value={r.roomNumber}>
                  {r.roomNumber} ({r.capacity !== null ? `${r.capacity} seats` : 'Pending Verification'})
                </option>
              ))}
            </select>
          </div>

          {/* Building */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-400 uppercase block">Building Filter</label>
            <select
              value={selectedBuilding}
              onChange={(e) => {
                setSelectedBuilding(e.target.value as Building | 'All Buildings');
                setSelectedRoomFilter('ALL');
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            >
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Day */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-400 uppercase block">
              Day (Daily View)
            </label>
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
              disabled={viewMode === 'WEEKLY'}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 disabled:opacity-50"
            >
              {DAYS_OF_WEEK.slice(0, 5).map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          {/* Exception Date */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-400 uppercase block">
              Check Date / Exceptions
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800"
            />
          </div>
        </div>
      </div>

      {isLoading && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center text-xs font-semibold text-slate-500">
          Syncing official timetable records...
        </div>
      )}

      {/* Active Exceptions for Selected Date */}
      {dateExceptions.length > 0 && (
        <div className="bg-white rounded-3xl p-5 border border-amber-200/90 shadow-subtle space-y-3">
          <h3 className="text-xs font-black text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-amber-600" />
            Date-Specific Exceptions on {selectedDate} ({dateExceptions.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {dateExceptions.map((ex) => (
              <div
                key={ex.id}
                className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 text-xs flex items-start justify-between gap-2"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 uppercase">
                    {EXCEPTION_LABELS[ex.exceptionType]}
                  </span>
                  <p className="font-bold text-slate-800">
                    {ex.classroomNumber ? `Room ${ex.classroomNumber}` : 'Campus-Wide'}
                    {ex.replacementClassroomNumber ? ` → ${ex.replacementClassroomNumber}` : ''}
                    {ex.startTime && ex.endTime ? ` (${ex.startTime}–${ex.endTime})` : ' (Full Day)'}
                  </p>
                  <p className="text-[11px] text-slate-600">{ex.reason}</p>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => deleteTimetableException(ex.id)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                    title="Remove Exception"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weekly Calendar Grid OR Daily Schedule View (Monday–Friday) */}
      {viewMode === 'WEEKLY' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {DAYS_OF_WEEK.slice(0, 5).map((day) => {
            const dayEntries = filteredEntries.filter((e) => e.dayOfWeek === day.value);
            return (
              <div
                key={day.value}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle p-5 flex flex-col space-y-3"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-[#111C35]">{day.label}</span>
                    {day.value === getDayOfWeekFromDate(selectedDate) && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-brand-blue">
                        Selected Date
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">
                    {dayEntries.length} Records
                  </span>
                </div>

                {dayEntries.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 italic">
                    No entries matching filter.
                  </div>
                ) : (
                  <div className="space-y-2.5">{dayEntries.map(renderEntryCard)}</div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-black text-[#111C35]">
                Daily Schedule — {DAYS_OF_WEEK.find((d) => d.value === selectedDay)?.label} (
                {selectedDivision === 'ALL' ? 'Divisions D, E, F' : `Division ${selectedDivision}`})
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredEntries.length} records (effective from 28/09/2026)
              </p>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No scheduled entries found for this day and filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold">
                  <tr>
                    <th className="py-3 px-4">Time Slot</th>
                    <th className="py-3 px-4">Div</th>
                    <th className="py-3 px-4">Classroom</th>
                    <th className="py-3 px-4">Subject / Batch</th>
                    <th className="py-3 px-4">Faculty</th>
                    <th className="py-3 px-4">Status</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-brand-blue">
                        {entry.startTime} – {entry.endTime}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#111C35]">Div {entry.division}</td>
                      <td className="py-3 px-4">
                        {entry.classroomNumber ? (
                          <span className="font-mono font-extrabold text-[#111C35]">
                            {entry.classroomNumber}
                          </span>
                        ) : ['LUNCH', 'FREE', 'EMPOWERMENT_HOUR'].includes(entry.entryType) ? (
                          <span className="text-slate-400 italic">Non-classroom</span>
                        ) : (
                          <span className="text-amber-700 font-semibold italic">Unassigned (#)</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">{entry.subjectName}</div>
                        {entry.batch && (
                          <span className="text-[10px] font-bold text-brand-blue">
                            Batch {entry.batch} ({entry.parentSessionId})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">
                        {entry.facultyInitials || entry.facultyName || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                            entry.verificationStatus === 'PENDING_REVIEW'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {entry.verificationStatus.replace(/_/g, ' ')}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right space-x-2">
                          <button
                            onClick={() => openEditEntryModal(entry)}
                            className="text-slate-500 hover:text-brand-blue font-bold"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteEntry(entry.id)}
                            className="text-slate-500 hover:text-rose-600 font-bold"
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Admin Add / Edit Entry Modal */}
      {showEntryModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEntry}
            className="bg-white rounded-3xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-black text-[#111C35]">
                {editingEntry ? 'Edit Timetable Entry' : 'Add Timetable Entry (AS&H E&TC)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowEntryModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Division *</label>
                <select
                  value={formDiv}
                  onChange={(e) => setFormDiv(e.target.value as 'D' | 'E' | 'F')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                >
                  <option value="D">Division D</option>
                  <option value="E">Division E</option>
                  <option value="F">Division F</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Day *</label>
                <select
                  value={formDay}
                  onChange={(e) => setFormDay(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                >
                  {DAYS_OF_WEEK.slice(0, 5).map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Batch</label>
                <input
                  type="text"
                  value={formBatch}
                  onChange={(e) => setFormBatch(e.target.value)}
                  placeholder="1, 2, 3 or blank"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Classroom</label>
                <select
                  value={formRoom}
                  onChange={(e) => setFormRoom(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                >
                  <option value="">Unassigned (Pending)</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.roomNumber}>
                      {c.roomNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Start *</label>
                <input
                  type="time"
                  value={formStart}
                  onChange={(e) => setFormStart(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">End *</label>
                <input
                  type="time"
                  value={formEnd}
                  onChange={(e) => setFormEnd(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Subject Code *</label>
                <input
                  type="text"
                  value={formSubjectCode}
                  onChange={(e) => setFormSubjectCode(e.target.value)}
                  required
                  placeholder="e.g. LAUC"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Subject Name</label>
                <input
                  type="text"
                  value={formSubjectName}
                  onChange={(e) => setFormSubjectName(e.target.value)}
                  placeholder="Optional full title"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Faculty Initials</label>
                <input
                  type="text"
                  value={formFaculty}
                  onChange={(e) => setFormFaculty(e.target.value)}
                  placeholder="e.g. SKJ"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Effective From</label>
                <input
                  type="date"
                  value={formEffFrom}
                  onChange={(e) => setFormEffFrom(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Effective Until</label>
                <input
                  type="date"
                  value={formEffUntil}
                  onChange={(e) => setFormEffUntil(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowEntryModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#111C35] hover:bg-brand-blue text-white rounded-xl"
              >
                {editingEntry ? 'Save Changes' : 'Create Entry'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Add Exception Modal */}
      {showExceptionModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveException}
            className="bg-white rounded-3xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-black text-[#111C35]">
                Add Date-Specific Timetable Exception
              </h3>
              <button
                type="button"
                onClick={() => setShowExceptionModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Exception Type *</label>
                <select
                  value={exType}
                  onChange={(e) => setExType(e.target.value as TimetableExceptionType)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                >
                  {(Object.keys(EXCEPTION_LABELS) as TimetableExceptionType[]).map((k) => (
                    <option key={k} value={k}>
                      {EXCEPTION_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Date *</label>
                <input
                  type="date"
                  value={exDate}
                  onChange={(e) => setExDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">
                  Classroom {exType === 'HOLIDAY' ? '(Optional)' : '*'}
                </label>
                <select
                  value={exRoom}
                  onChange={(e) => setExRoom(e.target.value)}
                  required={exType !== 'HOLIDAY'}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                >
                  {exType === 'HOLIDAY' && <option value="">Entire Campus</option>}
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.roomNumber}>
                      {c.roomNumber}
                    </option>
                  ))}
                </select>
              </div>

              {exType === 'ROOM_CHANGE' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">
                    Replacement Room *
                  </label>
                  <select
                    value={exReplRoom}
                    onChange={(e) => setExReplRoom(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  >
                    <option value="">Select target room</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.roomNumber}>
                        {c.roomNumber}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {exType !== 'HOLIDAY' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">Start Time</label>
                  <input
                    type="time"
                    value={exStart}
                    onChange={(e) => setExStart(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 uppercase">End Time</label>
                  <input
                    type="time"
                    value={exEnd}
                    onChange={(e) => setExEnd(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 uppercase">
                Linked Timetable Entry (Optional)
              </label>
              <select
                value={exEntryId}
                onChange={(e) => setExEntryId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              >
                <option value="">-- Match by room &amp; time --</option>
                {timetableEntries
                  .filter((t) => t.classroomNumber)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      Div {t.division} • {t.classroomNumber} • {t.subjectCode} ({t.startTime}–
                      {t.endTime})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Subject / Event</label>
                <input
                  type="text"
                  value={exSubject}
                  onChange={(e) => setExSubject(e.target.value)}
                  placeholder="Optional title"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Faculty</label>
                <input
                  type="text"
                  value={exFaculty}
                  onChange={(e) => setExFaculty(e.target.value)}
                  placeholder="Optional faculty"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 uppercase">Reason / Note *</label>
              <input
                type="text"
                value={exReason}
                onChange={(e) => setExReason(e.target.value)}
                required
                placeholder="e.g. Lecture cancelled due to academic workshop"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowExceptionModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#111C35] hover:bg-brand-blue text-white rounded-xl"
              >
                Save Exception
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
