import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Edit3,
  Check,
  X,
  Upload,
  ShieldAlert,
  Layers,
  Filter,
  Building2,
  FileText,
} from 'lucide-react';
import { useClassroom } from '../context/ClassroomContext';
import {
  ETC_PILOT_RAW_ROWS,
  ETC_PILOT_SOURCE_METADATA,
} from '../data/etcPilotTimetableSource';
import { ETC_PILOT_CLASSROOM_CODES } from '../data/etcPilotClassrooms';
import {
  extractPilotTimetableRecords,
  validatePilotExtractedRecords,
} from '../services/pilotImportService';
import { PilotExtractedRecord } from '../types';
import { DAYS_OF_WEEK } from '../config/constants';
import { TimetableCsvImport } from '../components/timetable/TimetableCsvImport';

const IMPORT_REVIEW_STORAGE_KEY = 'vacantclass_etc_pilot_v5_import_review';

export const ImportReviewPage: React.FC = () => {
  const {
    classrooms,
    currentRole,
    importPilotTimetableRecords,
  } = useClassroom();

  const isAdmin = currentRole === 'Admin';

  const [records, setRecords] = useState<PilotExtractedRecord[]>(() => {
    try {
      const saved = localStorage.getItem(IMPORT_REVIEW_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return validatePilotExtractedRecords(parsed, classrooms);
        }
      }
    } catch {}
    return extractPilotTimetableRecords(ETC_PILOT_RAW_ROWS, classrooms);
  });

  React.useEffect(() => {
    try {
      localStorage.setItem(IMPORT_REVIEW_STORAGE_KEY, JSON.stringify(records));
    } catch {}
  }, [records]);

  const [divisionFilter, setDivisionFilter] = useState<'ALL' | 'D' | 'E' | 'F'>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PENDING_REVIEW' | 'VERIFIED_OR_APPROVED' | 'HAS_ERRORS' | 'SPECIAL'
  >('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRoom, setEditRoom] = useState<string>('');
  const [editStart, setEditStart] = useState<string>('');
  const [editEnd, setEditEnd] = useState<string>('');
  const [editSubject, setEditSubject] = useState<string>('');
  const [editFaculty, setEditFaculty] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const stats = useMemo(() => {
    const total = records.length;
    const practicalBatches = records.filter((r) => r.entryType === 'PRACTICAL_BATCH').length;
    const pendingReview = records.filter((r) => r.verificationStatus === 'PENDING_REVIEW').length;
    const verifiedOrApproved = records.filter(
      (r) => r.verificationStatus === 'VERIFIED' || r.verificationStatus === 'APPROVED'
    ).length;
    const errorCount = records.filter((r) =>
      r.warnings.some((w) => w.severity === 'error')
    ).length;
    const specialCount = records.filter((r) =>
      ['LUNCH', 'FREE', 'EMPOWERMENT_HOUR'].includes(r.entryType)
    ).length;
    const uniqueRooms = new Set(
      records.map((r) => r.classroomCode).filter((c): c is string => Boolean(c))
    ).size;

    return {
      total,
      practicalBatches,
      pendingReview,
      verifiedOrApproved,
      errorCount,
      specialCount,
      uniqueRooms,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (divisionFilter !== 'ALL' && rec.division !== divisionFilter) return false;
      if (statusFilter === 'PENDING_REVIEW' && rec.verificationStatus !== 'PENDING_REVIEW') {
        return false;
      }
      if (
        statusFilter === 'VERIFIED_OR_APPROVED' &&
        rec.verificationStatus !== 'VERIFIED' &&
        rec.verificationStatus !== 'APPROVED'
      ) {
        return false;
      }
      if (
        statusFilter === 'HAS_ERRORS' &&
        !rec.warnings.some((w) => w.severity === 'error' || w.severity === 'warning')
      ) {
        return false;
      }
      if (
        statusFilter === 'SPECIAL' &&
        !['LUNCH', 'FREE', 'EMPOWERMENT_HOUR'].includes(rec.entryType)
      ) {
        return false;
      }
      return true;
    });
  }, [records, divisionFilter, statusFilter]);

  const startEdit = (rec: PilotExtractedRecord) => {
    setEditingId(rec.tempId);
    setEditRoom(rec.classroomCode || '');
    setEditStart(rec.startTime);
    setEditEnd(rec.endTime);
    setEditSubject(rec.subjectCode);
    setEditFaculty(rec.facultyInitials);
    setEditNotes(rec.reviewNotes);
  };

  const saveEdit = (tempId: string) => {
    const trimmedRoom = editRoom.trim() || null;
    const next = records.map((r) => {
      if (r.tempId !== tempId) return r;
      const isNowAssigned = Boolean(trimmedRoom);
      return {
        ...r,
        classroomCode: trimmedRoom,
        startTime: editStart,
        endTime: editEnd,
        subjectCode: editSubject.trim() || r.subjectCode,
        subjectName:
          r.entryType === 'PRACTICAL_BATCH'
            ? `Lab: ${editSubject.trim() || r.subjectCode} (Batch ${r.batch})`
            : editSubject.trim() || r.subjectCode,
        facultyInitials: editFaculty.trim(),
        entryType:
          r.entryType === 'UNASSIGNED_ROOM' && isNowAssigned ? 'LECTURE' : r.entryType,
        verificationStatus: isNowAssigned ? ('APPROVED' as const) : ('PENDING_REVIEW' as const),
        approvedForImport: isNowAssigned,
        reviewNotes:
          editNotes.trim() ||
          (isNowAssigned ? `Room ${trimmedRoom} assigned during admin review.` : r.reviewNotes),
      };
    });

    setRecords(validatePilotExtractedRecords(next, classrooms));
    setEditingId(null);
  };

  const handleSetStatus = (
    tempId: string,
    status: 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED'
  ) => {
    const next = records.map((r) => {
      if (r.tempId !== tempId) return r;
      return {
        ...r,
        verificationStatus: status,
        approvedForImport: status === 'APPROVED',
      };
    });
    setRecords(validatePilotExtractedRecords(next, classrooms));
  };

  const handleConfirmImport = async () => {
    setIsSaving(true);
    setFeedback(null);
    const res = await importPilotTimetableRecords(records);
    setIsSaving(false);
    setFeedback({ type: res.success ? 'success' : 'error', message: res.message });
  };

  const getDayLabel = (dow: number) =>
    DAYS_OF_WEEK.find((d) => d.value === dow)?.short || String(dow);

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl p-8 border border-slate-200 shadow-card text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-black text-[#111C35]">Administrator Authorization Required</h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Timetable extraction review and classroom master verification are restricted strictly to{' '}
          <strong>Admin</strong> accounts. Switch to <strong>Admin</strong> role or sign in as an administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-wider flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5" />
              Admin Timetable Import & Verification Review
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111C35] tracking-tight">
            E&TC First Year Pilot — Import Review
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Source: <strong>{ETC_PILOT_SOURCE_METADATA.sourceDocument}</strong> •{' '}
            {ETC_PILOT_SOURCE_METADATA.institution}, Dept. of {ETC_PILOT_SOURCE_METADATA.department} •{' '}
            {ETC_PILOT_SOURCE_METADATA.semester}, AY {ETC_PILOT_SOURCE_METADATA.academicYear} • W.E.F.{' '}
            {ETC_PILOT_SOURCE_METADATA.effectiveLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowCsvPanel((p) => !p)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{showCsvPanel ? 'Hide Generic CSV Importer' : 'Generic CSV Import'}</span>
          </button>

          <button
            onClick={handleConfirmImport}
            disabled={isSaving}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isSaving
                ? 'Importing...'
                : `Commit Reviewed Timetable (${records.filter((r) => r.verificationStatus !== 'REJECTED').length} Records)`}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {showCsvPanel && (
        <TimetableCsvImport
          onSuccess={(msg) => setFeedback({ type: 'success', message: msg })}
          onClose={() => setShowCsvPanel(false)}
        />
      )}

      {/* Extraction & Validation Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">
            Extracted Records
          </span>
          <span className="text-2xl font-black text-[#111C35]">{stats.total}</span>
          <span className="text-[11px] text-slate-500 block">Div D, E & F combined</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-subtle">
          <span className="text-[10px] font-bold text-emerald-700 uppercase block">
            Verified / Approved
          </span>
          <span className="text-2xl font-black text-emerald-700">{stats.verifiedOrApproved}</span>
          <span className="text-[11px] text-emerald-700 block">
            Incl. {stats.specialCount} Lunch/Free/Emp
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-subtle">
          <span className="text-[10px] font-bold text-amber-700 uppercase block">
            Manual Review Needed
          </span>
          <span className="text-2xl font-black text-amber-700">{stats.pendingReview}</span>
          <span className="text-[11px] text-amber-700 block"># &amp; blank room rows</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-sky-200 shadow-subtle">
          <span className="text-[10px] font-bold text-brand-blue uppercase block">
            Practical Batches
          </span>
          <span className="text-2xl font-black text-brand-blue">{stats.practicalBatches}</span>
          <span className="text-[11px] text-slate-500 block">18 sessions × 3 batches</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">
            Unique Room Codes
          </span>
          <span className="text-2xl font-black text-[#111C35]">{stats.uniqueRooms}</span>
          <span className="text-[11px] text-slate-500 block">All Pending Verification</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-subtle">
          <span className="text-[10px] font-bold text-rose-700 uppercase block">
            Overlaps / Errors
          </span>
          <span className="text-2xl font-black text-rose-700">{stats.errorCount}</span>
          <span className="text-[11px] text-rose-700 block">Time / Master / Clashes</span>
        </div>
      </div>

      {/* Classroom Master Pending Verification Banner */}
      <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 text-xs text-slate-700 space-y-2">
        <div className="flex items-center gap-2 font-bold text-[#111C35]">
          <Building2 className="w-4 h-4 text-brand-blue" />
          <span>
            Classroom Master ({ETC_PILOT_CLASSROOM_CODES.length} Source Codes — Pending Verification)
          </span>
        </div>
        <p className="text-[11px] text-slate-600">
          Exact source codes are registered as <code className="font-mono font-bold">classroom_id</code> without inferring building, floor, capacity, or facilities:
        </p>
        <div className="flex flex-wrap gap-1.5">
          {ETC_PILOT_CLASSROOM_CODES.map((code) => (
            <span
              key={code}
              className="px-2 py-0.5 rounded-md bg-white border border-sky-200 font-mono text-[11px] font-bold text-[#111C35]"
            >
              {code}
            </span>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 uppercase flex items-center gap-1 mr-1">
            <Filter className="w-3.5 h-3.5" />
            Division:
          </span>
          {(['ALL', 'D', 'E', 'F'] as const).map((div) => (
            <button
              key={div}
              onClick={() => setDivisionFilter(div)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                divisionFilter === div
                  ? 'bg-[#111C35] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {div === 'ALL' ? 'All (D, E, F)' : `Division ${div}`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 uppercase mr-1">Review Filter:</span>
          {[
            { key: 'ALL', label: `All (${records.length})` },
            { key: 'PENDING_REVIEW', label: `Needs Review (${stats.pendingReview})` },
            { key: 'HAS_ERRORS', label: 'Warnings & Clashes' },
            { key: 'SPECIAL', label: `Lunch / Free / Emp (${stats.specialCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                statusFilter === tab.key
                  ? 'bg-brand-blue text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Review Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle overflow-hidden">
        <div className="overflow-x-auto max-h-[650px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold sticky top-0 z-10">
              <tr>
                <th className="py-3 px-2.5">Source</th>
                <th className="py-3 px-2">Div</th>
                <th className="py-3 px-2.5">Day &amp; Time</th>
                <th className="py-3 px-2.5">Subject</th>
                <th className="py-3 px-2">Faculty</th>
                <th className="py-3 px-2">Batch</th>
                <th className="py-3 px-2.5">Room</th>
                <th className="py-3 px-2.5">Status &amp; Warnings</th>
                <th className="py-3 px-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((rec) => {
                const isEditing = editingId === rec.tempId;
                const hasError = rec.warnings.some((w) => w.severity === 'error');
                const isPending = rec.verificationStatus === 'PENDING_REVIEW';

                return (
                  <tr
                    key={rec.tempId}
                    className={
                      hasError
                        ? 'bg-rose-50/50'
                        : isPending
                        ? 'bg-amber-50/50'
                        : rec.verificationStatus === 'REJECTED'
                        ? 'bg-slate-100/70 opacity-60'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="py-2.5 px-3 font-mono text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="w-3 h-3 text-slate-400" />
                        P{rec.sourcePage}:R{rec.sourceRowIndex}
                      </span>
                      {rec.parentSessionId && (
                        <span className="block text-[9px] text-brand-blue truncate max-w-[110px]">
                          {rec.parentSessionId}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 font-black text-[#111C35]">Div {rec.division}</td>

                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <span className="font-bold text-slate-800">{getDayLabel(rec.dayOfWeek)}</span>{' '}
                      {isEditing ? (
                        <div className="flex items-center gap-1 mt-1">
                          <input
                            type="time"
                            value={editStart}
                            onChange={(e) => setEditStart(e.target.value)}
                            className="px-1.5 py-0.5 border border-slate-300 rounded text-[11px]"
                          />
                          <span>–</span>
                          <input
                            type="time"
                            value={editEnd}
                            onChange={(e) => setEditEnd(e.target.value)}
                            className="px-1.5 py-0.5 border border-slate-300 rounded text-[11px]"
                          />
                        </div>
                      ) : (
                        <span className="text-slate-600">
                          {rec.startTime}–{rec.endTime}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editSubject}
                          onChange={(e) => setEditSubject(e.target.value)}
                          className="w-24 px-2 py-1 border border-slate-300 rounded text-xs font-bold"
                        />
                      ) : (
                        <div>
                          <span className="font-bold text-[#111C35]">{rec.subjectCode}</span>
                          <span className="block text-[10px] text-slate-400">
                            {rec.entryType.replace(/_/g, ' ')}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-3 font-semibold text-slate-700">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editFaculty}
                          onChange={(e) => setEditFaculty(e.target.value)}
                          className="w-16 px-2 py-1 border border-slate-300 rounded text-xs"
                        />
                      ) : (
                        rec.facultyInitials || '—'
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      {rec.batch ? (
                        <span className="px-2 py-0.5 rounded-full bg-sky-100 text-brand-blue font-bold text-[10px] inline-flex items-center gap-1">
                          <Layers className="w-2.5 h-2.5" />
                          Batch {rec.batch}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 font-mono font-bold">
                      {isEditing ? (
                        <input
                          type="text"
                          list="etc-master-rooms"
                          value={editRoom}
                          onChange={(e) => setEditRoom(e.target.value)}
                          placeholder="e.g. 6401CR"
                          className="w-24 px-2 py-1 border border-brand-blue rounded text-xs font-mono"
                        />
                      ) : rec.classroomCode ? (
                        <span className="px-2 py-0.5 rounded bg-[#111C35] text-white text-[11px]">
                          {rec.classroomCode}
                        </span>
                      ) : (
                        <span className="text-amber-700 italic">Unassigned</span>
                      )}
                    </td>

                    <td className="py-2.5 px-2.5 max-w-[200px]">
                      <span
                        className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase mb-1 ${
                          rec.verificationStatus === 'VERIFIED' ||
                          rec.verificationStatus === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rec.verificationStatus === 'PENDING_REVIEW'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {rec.verificationStatus.replace(/_/g, ' ')}
                      </span>

                      {rec.warnings.map((w, i) => (
                        <div
                          key={i}
                          className={`text-[11px] flex items-start gap-1 ${
                            w.severity === 'error'
                              ? 'text-rose-700 font-semibold'
                              : w.severity === 'warning'
                              ? 'text-amber-800 font-medium'
                              : 'text-slate-500'
                          }`}
                        >
                          <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                          <span>{w.message}</span>
                        </div>
                      ))}

                      {isEditing && (
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Review note..."
                          className="w-full mt-1 px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                      )}
                    </td>

                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => saveEdit(rec.tempId)}
                            className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                            title="Save & Approve"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300"
                            title="Cancel Edit"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEdit(rec)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold inline-flex items-center gap-1"
                            title="Correct Record"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {rec.verificationStatus === 'PENDING_REVIEW' && (
                            <button
                              onClick={() => handleSetStatus(rec.tempId, 'APPROVED')}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold"
                              title="Approve as-is"
                            >
                              Approve
                            </button>
                          )}
                          {rec.verificationStatus !== 'REJECTED' && (
                            <button
                              onClick={() => handleSetStatus(rec.tempId, 'REJECTED')}
                              className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold"
                              title="Exclude from import"
                            >
                              Exclude
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <datalist id="etc-master-rooms">
        {ETC_PILOT_CLASSROOM_CODES.map((code) => (
          <option key={code} value={code} />
        ))}
      </datalist>
    </div>
  );
};
