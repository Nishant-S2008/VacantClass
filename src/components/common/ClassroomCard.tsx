import React from 'react';
import { AvailabilityResult, Classroom } from '../../types';
import { StatusBadge } from './StatusBadge';
import {
  Users,
  Tv,
  Wind,
  Mic,
  Clock,
  UserCheck,
  ArrowRight,
  Maximize2,
  Calendar,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { formatRelativeTime, getEffectiveStatus, getRoomExpiryMinutes } from '../../utils/statusUtils';
import { useClassroom } from '../../context/ClassroomContext';

interface ClassroomCardProps {
  classroom: Classroom;
  availability?: AvailabilityResult;
  onSelect?: (classroom: Classroom) => void;
  onReserve?: (classroom: Classroom) => void;
}

export const ClassroomCard: React.FC<ClassroomCardProps> = ({
  classroom,
  availability,
  onSelect,
  onReserve,
}) => {
  const { ttlMinutes } = useClassroom();
  const roomExpiry = getRoomExpiryMinutes(classroom, ttlMinutes);
  const effectiveStatus = availability
    ? availability.cr_verification_status
    : getEffectiveStatus(classroom.currentStatus, classroom.lastUpdated, roomExpiry);

  const renderFacilityIcon = (facility: string) => {
    switch (facility) {
      case 'Projector':
        return <Tv className="w-3.5 h-3.5 text-slate-500" />;
      case 'Smart Board':
        return <Sparkles className="w-3.5 h-3.5 text-slate-500" />;
      case 'Air Conditioning':
        return <Wind className="w-3.5 h-3.5 text-slate-500" />;
      case 'Audio/PA System':
        return <Mic className="w-3.5 h-3.5 text-slate-500" />;
      default:
        return null;
    }
  };

  const reserveDisabled = availability
    ? !availability.is_bookable
    : effectiveStatus === 'OCCUPIED';

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-subtle hover:shadow-card hover:border-slate-300 transition-all duration-200 flex flex-col justify-between overflow-hidden group">
      {/* Top Banner / Image Area */}
      <div className="p-4 pb-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {classroom.building} • {classroom.floor}
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-[#111C35] tracking-tight group-hover:text-brand-blue transition-colors">
              {classroom.roomNumber}
            </h3>
            <p className="text-xs text-slate-500 truncate max-w-[220px]">
              {classroom.name}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1">
            <StatusBadge
              status={effectiveStatus}
              subText={
                availability?.available_time_window
                  ? `Free ${availability.available_time_window.label}`
                  : effectiveStatus === 'VACANT' && classroom.freeUntil
                  ? `Free ${classroom.freeUntil}`
                  : undefined
              }
            />
            <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1 mt-1">
              <Clock className="w-3 h-3" />
              {formatRelativeTime(classroom.lastUpdated)}
            </span>
          </div>
        </div>
      </div>

      {/* Body Specs */}
      <div className="p-4 space-y-3.5 flex-1">
        {/* Capacity & Type */}
        <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50/80 rounded-xl p-2.5 border border-slate-100">
          <div className="flex items-center gap-1.5 font-semibold text-slate-700">
            <Users className="w-4 h-4 text-brand-blue" />
            <span>
              {classroom.capacity !== null ? `${classroom.capacity} Seats` : 'Capacity Pending'}
            </span>
          </div>
          <span className="text-slate-400">|</span>
          <span className="text-slate-600 font-medium">{classroom.type}</span>
        </div>

        {/* Facilities tags */}
        <div className="flex flex-wrap gap-1.5">
          {classroom.facilities.length > 0 ? (
            classroom.facilities.map((fac) => (
              <span
                key={fac}
                className="inline-flex items-center gap-1 text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md"
              >
                {renderFacilityIcon(fac)}
                {fac}
              </span>
            ))
          ) : (
            <span className="text-[11px] italic text-slate-400">
              Facilities pending admin verification
            </span>
          )}
        </div>

        {/* Smart Availability Reason (when evaluated for a slot) */}
        {availability && (
          <div
            className={`text-[11px] rounded-xl p-2.5 border flex items-start gap-2 ${
              availability.availability_status === 'CONFIRMED_AVAILABLE_NOW' ||
              availability.availability_status === 'SCHEDULED_FUTURE_AVAILABLE'
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : availability.availability_status === 'UNVERIFIED'
                ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                : 'bg-rose-50/70 border-rose-200 text-rose-900'
            }`}
          >
            {availability.availability_status === 'CONFIRMED_AVAILABLE_NOW' ||
            availability.availability_status === 'SCHEDULED_FUTURE_AVAILABLE' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <span className="font-bold block">
                {availability.availability_status.replace(/_/g, ' ')}
              </span>
              <p className="leading-snug opacity-90">{availability.explanation}</p>
            </div>
          </div>
        )}

        {/* Verification Credit / Note */}
        <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-1.5 truncate max-w-[240px]">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
            <span className="truncate">
              {classroom.updatedByCR ? (
                <>
                  Verified by CR <strong className="text-slate-700">{classroom.updatedByCR.name}</strong> (
                  {classroom.updatedByCR.dept})
                </>
              ) : (
                <span className="italic">Telemetry verification pending</span>
              )}
            </span>
          </div>
        </div>

        {/* Next Scheduled Note if available */}
        {classroom.nextScheduledClass && !availability && (
          <div className="text-[11px] bg-amber-50/70 border border-amber-200/60 rounded-lg p-2 text-amber-900 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
            <span className="truncate">
              Next: <strong>{classroom.nextScheduledClass.subject}</strong> at{' '}
              {classroom.nextScheduledClass.time}
            </span>
          </div>
        )}
      </div>

      {/* Card Action Buttons */}
      <div className="p-4 pt-2 border-t border-slate-100 bg-slate-50/40 flex items-center gap-2">
        <button
          onClick={() => onSelect?.(classroom)}
          className="flex-1 py-2 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-center gap-1 shadow-xs"
        >
          <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
          <span>Details</span>
        </button>

        <button
          onClick={() => onReserve?.(classroom)}
          className={`flex-[1.5] py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm ${
            reserveDisabled
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
              : 'bg-[#111C35] hover:bg-[#176B9A] text-white'
          }`}
          disabled={reserveDisabled}
          title={
            reserveDisabled
              ? availability?.conflict_reason || 'Room is currently unavailable for this slot'
              : 'Reserve room for extra lecture'
          }
        >
          <span>1-Click Reserve</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
