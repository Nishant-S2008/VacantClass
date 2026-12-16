import React from 'react';
import { useClassroom } from '../../context/ClassroomContext';
import { formatRelativeTime } from '../../utils/statusUtils';
import { 
  CheckCircle2, 
  Ban, 
  AlertCircle, 
  UserCheck, 
  ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface ActivityStreamProps {
  onSelectRoom?: (roomNumber: string) => void;
}

export const ActivityStream: React.FC<ActivityStreamProps> = ({ onSelectRoom }) => {
  const { activities, isBackendConnected } = useClassroom();

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-subtle p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <h3 className="text-sm font-extrabold text-[#111C35] uppercase tracking-wider">
              Live Activity Stream
            </h3>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
            {isBackendConnected ? 'SUPABASE REALTIME' : 'LOCAL TELEMETRY'}
          </span>
        </div>

        {/* Stream List */}
        <div className="space-y-3.5 max-h-[480px] overflow-y-auto pr-1">
          {activities.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 space-y-1.5">
              <p className="font-semibold text-slate-500">No live CR updates recorded yet.</p>
              <p className="text-[11px]">
                Updates submitted in the CR Portal or faculty reservations will appear here in real time.
              </p>
            </div>
          ) : (
            activities.slice(0, 7).map((item) => {
            const isVacant = item.status === 'VACANT';
            const isOccupied = item.status === 'OCCUPIED';
            const isUnverified = item.status === 'UNVERIFIED';

            return (
              <div
                key={item.id}
                className="group p-3 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50/60 transition-all text-xs"
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    {isVacant && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />}
                    {isOccupied && <Ban className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />}
                    {isUnverified && <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />}
                    
                    <button
                      onClick={() => onSelectRoom?.(item.roomNumber)}
                      className="text-slate-800 hover:text-brand-blue hover:underline text-left cursor-pointer"
                    >
                      Room {item.roomNumber}
                    </button>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-extrabold uppercase ${
                        isVacant
                          ? 'bg-emerald-100 text-emerald-800'
                          : isOccupied
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <span className="text-[10px] text-slate-400 font-medium flex-shrink-0">
                    {formatRelativeTime(item.timestamp)}
                  </span>
                </div>

                <p className="text-slate-600 text-[11px] leading-relaxed mb-1.5">
                  {item.note || `Classroom occupancy transitioned by ${item.actorName}`}
                </p>

                <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100/80 pt-1">
                  <span className="truncate max-w-[170px]">
                    Actor: <strong className="text-slate-600 font-semibold">{item.actorName}</strong>
                  </span>
                  {item.hash && (
                    <span className="font-mono text-slate-300 group-hover:text-slate-500 transition-colors">
                      {item.hash}
                    </span>
                  )}
                </div>
              </div>
            );
          })
          )}
        </div>
      </div>

        {/* Quick CR Fast Ping Prompt */}
        <div className="mt-4 pt-3 border-t border-slate-100">
          <div className="p-3 bg-gradient-to-r from-sky-50 to-blue-50 border border-sky-100 rounded-xl text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-brand-blue" />
                CR Quick Verification
              </span>
              <span className="text-[10px] bg-brand-blue text-white px-1.5 py-0.2 rounded font-semibold">
                Self-Report
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-tight">
              Are you in a lecture hall right now? Update occupancy in the CR Portal to help teachers find vacant rooms.
            </p>
            <Link
              to="/cr-portal"
              className="text-xs font-bold text-brand-blue hover:text-brand-blueHover inline-flex items-center gap-1 pt-0.5"
            >
              <span>Go to CR Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
    </div>
  );
};
