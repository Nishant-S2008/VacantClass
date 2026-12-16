import React, { useState, useMemo } from 'react';
import { useClassroom } from '../context/ClassroomContext';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  formatRelativeTime,
  getEffectiveStatus,
  getMinutesUntilExpiration,
  getRoomExpiryMinutes,
  isLabClassroom,
  LAB_STATUS_EXPIRY_MINUTES,
} from '../utils/statusUtils';
import { 
  ShieldCheck, 
  CheckCircle2, 
  Ban, 
  Clock, 
  AlertCircle, 
  Radio, 
  FileText,
  Lock,
  Zap
} from 'lucide-react';

export const CRPortalPage: React.FC = () => {
  const { 
    classrooms, 
    activities, 
    activeCR, 
    setActiveCR, 
    crProfiles, 
    assignedDbRoomNumbers,
    isBackendConnected,
    updateRoomStatus, 
    ttlMinutes,
    setRole,
    simulateAgeTelemetry
  } = useClassroom();

  // Local quick note input per room
  const [quickNotes, setQuickNotes] = useState<Record<string, string>>({});
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Set active role to CR on visiting portal
  React.useEffect(() => {
    setRole('CR');
  }, [setRole]);

  const effectiveAssignedRoomNumbers = useMemo(() => {
    if (isBackendConnected && assignedDbRoomNumbers !== null) {
      return assignedDbRoomNumbers;
    }
    return activeCR.assignedRoomIds;
  }, [isBackendConnected, assignedDbRoomNumbers, activeCR]);

  // Filter classrooms assigned to the currently selected CR
  const assignedClassrooms = useMemo(() => {
    return classrooms.filter((room) =>
      effectiveAssignedRoomNumbers.includes(room.roomNumber)
    );
  }, [classrooms, effectiveAssignedRoomNumbers]);

  // Other non-assigned classrooms (to demonstrate permission boundary)
  const unassignedClassrooms = useMemo(() => {
    return classrooms.filter(
      (room) => !effectiveAssignedRoomNumbers.includes(room.roomNumber)
    );
  }, [classrooms, effectiveAssignedRoomNumbers]);

  const handleNoteChange = (roomNumber: string, text: string) => {
    setQuickNotes((prev) => ({ ...prev, [roomNumber]: text }));
  };

  const handleStatusChange = async (roomNumber: string, newStatus: 'VACANT' | 'OCCUPIED') => {
    const note = quickNotes[roomNumber];
    const res = await updateRoomStatus(roomNumber, newStatus, note);

    if (res.success) {
      setNotification({ type: 'success', message: res.message });
      // clear note for this room
      setQuickNotes((prev) => ({ ...prev, [roomNumber]: '' }));
    } else {
      setNotification({ type: 'error', message: res.message });
    }

    setTimeout(() => setNotification(null), 5000);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-amber-600 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Class Representative Telemetry Dispatch
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111C35] tracking-tight">
            CR Live Attendance & Occupancy Panel
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Single-tap room status updates. Feeds instant vacancy telemetry to faculty looking for extra lecture halls.
          </p>
        </div>

        {/* Active CR Profile Switcher Card */}
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-subtle flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#111C35] text-white flex items-center justify-center font-bold text-sm shadow-xs">
            {activeCR.name.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Simulated CR Profile:
              </span>
            </div>
            <select
              value={activeCR.id}
              onChange={(e) => {
                const cr = crProfiles.find((p) => p.id === e.target.value);
                if (cr) setActiveCR(cr);
              }}
              className="font-bold text-xs sm:text-sm text-slate-900 bg-transparent focus:outline-hidden cursor-pointer"
            >
              {crProfiles.map((cr) => (
                <option key={cr.id} value={cr.id}>
                  {cr.name} ({cr.section})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Global Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Telemetry Integrity Rule Banner (60m Classrooms / 120m Labs Hard TTL) */}
      <div className="bg-gradient-to-r from-sky-50 via-white to-blue-50 border border-sky-200/80 rounded-3xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-2xl bg-brand-blue text-white shadow-xs">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-black text-[#111C35] uppercase tracking-wider">
                Telemetry Integrity Inception Rule
              </h3>
              <span className="text-[10px] bg-sky-100 text-brand-blue font-extrabold px-2 py-0.5 rounded-full uppercase">
                {ttlMinutes}m Classroom • {LAB_STATUS_EXPIRY_MINUTES}m Lab TTL
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              System Rule: Classroom confirmations expire strictly after <strong>{ttlMinutes} minutes</strong>, and Lab confirmations (2-hour practicals) expire strictly after <strong>{LAB_STATUS_EXPIRY_MINUTES} minutes</strong>. Unaffirmed rooms degrade to <strong>UNVERIFIED</strong>.
            </p>
          </div>
        </div>

        {/* Quick Simulation Triggers */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => simulateAgeTelemetry(65)}
            className="text-xs font-bold px-3 py-2 bg-white hover:bg-slate-100 text-amber-800 border border-amber-300 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
            title="Fast-forward mock timestamps to test 60m Classroom expiration"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Expire Classrooms (+65m)</span>
          </button>
          <button
            onClick={() => simulateAgeTelemetry(125)}
            className="text-xs font-bold px-3 py-2 bg-white hover:bg-slate-100 text-rose-800 border border-rose-300 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
            title="Fast-forward mock timestamps to test 120m Lab expiration"
          >
            <Zap className="w-3.5 h-3.5 text-rose-500" />
            <span>Expire Labs (+125m)</span>
          </button>
        </div>
      </div>

      {/* Sector Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Allocated Rooms
          </span>
          <span className="text-2xl font-black text-[#111C35]">
            {assignedClassrooms.length} Rooms
          </span>
          <span className="text-[11px] text-slate-400 block mt-0.5">
            Authorized to {activeCR.name}
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Confirmed Vacant
          </span>
          <span className="text-2xl font-black text-emerald-600">
            {assignedClassrooms.filter(c => getEffectiveStatus(c.currentStatus, c.lastUpdated, getRoomExpiryMinutes(c, ttlMinutes)) === 'VACANT').length} Free
          </span>
          <span className="text-[11px] text-emerald-600 block mt-0.5 font-medium">
            Available for extra lectures
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Active Occupancy
          </span>
          <span className="text-2xl font-black text-rose-600">
            {assignedClassrooms.filter(c => getEffectiveStatus(c.currentStatus, c.lastUpdated, getRoomExpiryMinutes(c, ttlMinutes)) === 'OCCUPIED').length} Busy
          </span>
          <span className="text-[11px] text-rose-600 block mt-0.5 font-medium">
            Classes in session
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Needs Reaffirmation
          </span>
          <span className="text-2xl font-black text-amber-600">
            {assignedClassrooms.filter(c => getEffectiveStatus(c.currentStatus, c.lastUpdated, getRoomExpiryMinutes(c, ttlMinutes)) === 'UNVERIFIED').length} Expired
          </span>
          <span className="text-[11px] text-amber-600 block mt-0.5 font-medium">
            Stale (&gt; {ttlMinutes}m / {LAB_STATUS_EXPIRY_MINUTES}m Lab)
          </span>
        </div>
      </div>

      {/* Main Section: Assigned Classrooms Interactive Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-[#111C35] tracking-tight">
              Assigned Sector Telemetry Grid — {activeCR.name} ({activeCR.section})
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Tap once to update campus monitors instantly. Inputs publish with your verified CR signature.
            </p>
          </div>

          <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
            Auto-Sync Active
          </span>
        </div>

        {/* Assigned Classrooms Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assignedClassrooms.map((room) => {
            const roomExpiry = getRoomExpiryMinutes(room, ttlMinutes);
            const isLab = isLabClassroom(room);
            const eff = getEffectiveStatus(room.currentStatus, room.lastUpdated, roomExpiry);
            const minutesLeft = getMinutesUntilExpiration(room.lastUpdated, roomExpiry);
            const noteValue = quickNotes[room.roomNumber] !== undefined ? quickNotes[room.roomNumber] : '';

            return (
              <div
                key={room.id}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle p-5 flex flex-col justify-between space-y-4 relative overflow-hidden"
              >
                {/* Card Header */}
                <div>
                  <div className="flex items-start justify-between pb-2 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xl font-black text-[#111C35]">
                          {room.roomNumber}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded-sm uppercase ${
                            isLab
                              ? 'bg-sky-100 text-brand-blue'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isLab ? `Lab (${roomExpiry}m TTL)` : `Room (${roomExpiry}m TTL)`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-medium">
                        {room.building} • {room.floor}
                      </p>
                    </div>

                    <StatusBadge status={eff} size="md" />
                  </div>

                  {/* Telemetry Expiration Info */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2.5">
                    <span className="flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3 text-slate-400" />
                      Updated: {formatRelativeTime(room.lastUpdated)}
                    </span>
                    <span
                      className={`font-bold ${
                        minutesLeft > 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {minutesLeft > 0 ? `Expires in ${minutesLeft} mins` : 'Status Expired (UNVERIFIED)'}
                    </span>
                  </div>

                  {/* Note annotation field */}
                  <div className="pt-3 space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Quick Note / Annotation:
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Prof. Mehta finished early / Lab in progress"
                      value={noteValue}
                      onChange={(e) => handleNoteChange(room.roomNumber, e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-brand-blue"
                    />
                  </div>
                </div>

                {/* Primary Action Buttons: MARK VACANT / MARK OCCUPIED */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleStatusChange(room.roomNumber, 'VACANT')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs ${
                        eff === 'VACANT'
                          ? 'bg-emerald-600 text-white ring-2 ring-emerald-300 shadow-md'
                          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>MARK VACANT</span>
                    </button>

                    <button
                      onClick={() => handleStatusChange(room.roomNumber, 'OCCUPIED')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs ${
                        eff === 'OCCUPIED'
                          ? 'bg-rose-600 text-white ring-2 ring-rose-300 shadow-md'
                          : 'bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-200'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>MARK OCCUPIED</span>
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-400 text-center font-medium">
                    Updates propagate live to Dashboard & Floor Map
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Non-Assigned Classrooms Warning / Permission Demonstration */}
      <div className="bg-slate-100/70 rounded-3xl p-5 border border-slate-200 space-y-3">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-500" />
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Sector Permission Boundary (Other Campus Rooms)
          </h3>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          As Class Representative <strong>{activeCR.name}</strong>, you are strictly restricted to updating your assigned cohort classrooms (<strong>{effectiveAssignedRoomNumbers.join(', ') || 'None'}</strong>). To test updating other rooms, switch sample CR accounts in the top right.
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {unassignedClassrooms.slice(0, 8).map((room) => (
            <span
              key={room.id}
              className="text-[11px] font-mono px-2.5 py-1 bg-white border border-slate-200 text-slate-400 rounded-lg flex items-center gap-1"
            >
              <Lock className="w-2.5 h-2.5 text-slate-300" />
              {room.roomNumber} ({room.building.split(' ')[0]})
            </span>
          ))}
          <span className="text-[11px] text-slate-400 self-center">
            +{unassignedClassrooms.length - 8} more locked rooms
          </span>
        </div>
      </div>

      {/* Telemetry Audit Ledger */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-subtle p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-extrabold text-[#111C35] uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-blue" />
              CR Telemetry Audit Ledger
            </h3>
            <p className="text-xs text-slate-400 font-medium">
              Transparent immutable record of human verification signals dispatched across Campus Mesh
            </p>
          </div>

          <span className="text-[11px] font-bold text-brand-blue bg-sky-50 px-3 py-1 rounded-full font-mono">
            Audit Stream
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {activities.slice(0, 8).map((act) => (
            <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    act.status === 'VACANT'
                      ? 'bg-emerald-500'
                      : act.status === 'OCCUPIED'
                      ? 'bg-rose-500'
                      : 'bg-amber-500'
                  }`}
                />
                <span className="font-bold text-slate-800">
                  Room {act.roomNumber}
                </span>
                <span className="text-slate-400">•</span>
                <span className="text-slate-600 font-medium">
                  {act.note || act.action.replace(/_/g, ' ')}
                </span>
              </div>

              <div className="flex items-center gap-3 text-slate-400 text-[11px]">
                <span>
                  Signer: <strong className="text-slate-700">{act.actorName}</strong> ({act.actorRole})
                </span>
                <span>•</span>
                <span className="font-mono">{formatRelativeTime(act.timestamp)}</span>
                {act.hash && (
                  <span className="font-mono text-slate-300 hidden md:inline">
                    {act.hash}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
