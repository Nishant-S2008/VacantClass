import React from 'react';
import { useClassroom } from '../../context/ClassroomContext';

export const UtilizationBar: React.FC = () => {
  const { stats } = useClassroom();

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-subtle space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#111C35] tracking-tight">
            Live Campus Hall Utilization Rate
          </h3>
          <p className="text-xs text-slate-500 font-medium">
            Calculated dynamically across {stats.total} monitored lecture spaces & labs
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-700">Vacant ({stats.vacantPercent}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="text-slate-700">Occupied ({stats.occupiedPercent}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-slate-700">Unverified ({stats.unverifiedPercent}%)</span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
        <div
          style={{ width: `${stats.vacantPercent}%` }}
          className="bg-emerald-500 transition-all duration-500 relative group"
          title={`Vacant: ${stats.vacant} rooms (${stats.vacantPercent}%)`}
        />
        <div
          style={{ width: `${stats.occupiedPercent}%` }}
          className="bg-rose-500 transition-all duration-500 relative group"
          title={`Occupied: ${stats.occupied} rooms (${stats.occupiedPercent}%)`}
        />
        <div
          style={{ width: `${stats.unverifiedPercent}%` }}
          className="bg-amber-400 transition-all duration-500 relative group"
          title={`Unverified: ${stats.unverified} rooms (${stats.unverifiedPercent}%)`}
        />
      </div>

      {/* Day Schedule Markers */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium pt-1">
        <span>09:00 AM Academic Start</span>
        <span className="font-bold text-slate-600">PCCOE E&amp;TC First Year Pilot (Div D, E, F)</span>
        <span>05:10 PM Day Close</span>
      </div>
    </div>
  );
};
