import React from 'react';
import { Classroom } from '../../types';
import { StatusBadge } from './StatusBadge';
import { 
  X, 
  Users, 
  MapPin, 
  Tv, 
  Sparkles, 
  Wind, 
  Mic, 
  Clock, 
  Calendar, 
  ArrowRight, 
  ShieldCheck
} from 'lucide-react';
import {
  formatRelativeTime,
  getEffectiveStatus,
  getMinutesUntilExpiration,
  getRoomExpiryMinutes,
} from '../../utils/statusUtils';
import { useClassroom } from '../../context/ClassroomContext';
import { useNavigate } from 'react-router-dom';

interface RoomDetailModalProps {
  classroom: Classroom | null;
  onClose: () => void;
}

export const RoomDetailModal: React.FC<RoomDetailModalProps> = ({
  classroom,
  onClose,
}) => {
  const { activities, ttlMinutes } = useClassroom();
  const navigate = useNavigate();

  if (!classroom) return null;

  const roomExpiry = getRoomExpiryMinutes(classroom, ttlMinutes);
  const effectiveStatus = getEffectiveStatus(classroom.currentStatus, classroom.lastUpdated, roomExpiry);
  const minutesLeft = getMinutesUntilExpiration(classroom.lastUpdated, roomExpiry);

  // Filter activities for this room
  const roomLogs = activities
    .filter(a => a.roomNumber === classroom.roomNumber)
    .slice(0, 5);

  const handleBook = () => {
    onClose();
    navigate(`/book?room=${classroom.roomNumber}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between bg-gradient-to-r from-slate-50 via-white to-slate-50">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-brand-blue" />
                {classroom.building} • {classroom.floor} • {classroom.wing || 'Main Wing'}
              </span>
            </div>
            <h2 className="text-2xl font-black text-[#111C35] tracking-tight">
              {classroom.roomNumber} — {classroom.name}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge status={effectiveStatus} size="lg" />
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Key Specifications Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block mb-1">Capacity</span>
              <div className="flex items-center gap-1.5 text-slate-800 font-bold text-base">
                <Users className="w-4 h-4 text-brand-blue" />
                <span>
                  {classroom.capacity !== null ? `${classroom.capacity} Seats` : 'Pending Verification'}
                </span>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block mb-1">Classroom Type</span>
              <span className="text-slate-800 font-bold text-sm block truncate">
                {classroom.type}
              </span>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block mb-1">Last Telemetry</span>
              <div className="flex items-center gap-1 text-slate-800 font-bold text-xs truncate">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>{formatRelativeTime(classroom.lastUpdated)}</span>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block mb-1">Verification TTL</span>
              <span className={`text-xs font-bold block ${minutesLeft > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                {minutesLeft > 0 ? `${minutesLeft}m valid left` : 'Expired to Unverified'}
              </span>
            </div>
          </div>

          {/* Verification Audit Note */}
          <div className="bg-sky-50/60 border border-sky-100 rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-brand-blue flex-shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 space-y-1">
              <div className="font-bold text-slate-900">
                Latest Telemetry Confirmation
              </div>
              <p>
                {classroom.note || 'Classroom state affirmed through standard student representative check-in.'}
              </p>
              {classroom.updatedByCR && (
                <p className="text-slate-500 pt-0.5">
                  Affirmed by CR <strong>{classroom.updatedByCR.name}</strong> ({classroom.updatedByCR.dept})
                </p>
              )}
            </div>
          </div>

          {/* Facilities Details */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Installed Audiovisual & Comfort Amenities
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {classroom.facilities.map((fac) => (
                <div
                  key={fac}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs font-medium text-slate-700"
                >
                  {fac === 'Projector' && <Tv className="w-4 h-4 text-brand-blue" />}
                  {fac === 'Smart Board' && <Sparkles className="w-4 h-4 text-emerald-600" />}
                  {fac === 'Air Conditioning' && <Wind className="w-4 h-4 text-sky-600" />}
                  {fac === 'Audio/PA System' && <Mic className="w-4 h-4 text-purple-600" />}
                  <span>{fac}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Next Class Timeline Warning */}
          {classroom.nextScheduledClass && (
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-xs text-amber-900">
                <Calendar className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <div>
                  <span className="font-bold block">Next Institutional Booking</span>
                  <span>{classroom.nextScheduledClass.subject} ({classroom.nextScheduledClass.time})</span>
                </div>
              </div>
              <span className="text-xs font-semibold px-2 py-1 rounded bg-amber-100 text-amber-800">
                Starts {classroom.nextScheduledClass.time}
              </span>
            </div>
          )}

          {/* Recent Audit Ledger for this specific room */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Recent Verification History ({classroom.roomNumber})
            </h4>
            {roomLogs.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No recent log entries for this room.</p>
            ) : (
              <div className="space-y-2">
                {roomLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl border border-slate-100 bg-white shadow-xs text-xs flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className={`w-2 h-2 rounded-full ${
                        log.status === 'VACANT' ? 'bg-emerald-500' : log.status === 'OCCUPIED' ? 'bg-rose-500' : 'bg-amber-500'
                      }`} />
                      <span className="font-semibold text-slate-800">{log.action.replace(/_/g, ' ')}</span>
                      <span className="text-slate-500 truncate">— {log.actorName}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 flex-shrink-0">
                      {formatRelativeTime(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 px-6 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl transition-colors"
          >
            Close Details
          </button>
          <button
            onClick={handleBook}
            className="px-5 py-2.5 text-xs font-bold bg-[#111C35] hover:bg-[#176B9A] text-white rounded-xl transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <span>Proceed to Reservation</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
