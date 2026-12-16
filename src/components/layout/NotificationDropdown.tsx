import React, { useState } from 'react';
import { Bell, CheckCircle2, AlertCircle, Ban, ArrowRight, X } from 'lucide-react';
import { useClassroom } from '../../context/ClassroomContext';
import { formatRelativeTime } from '../../utils/statusUtils';
import { Link } from 'react-router-dom';

export const NotificationDropdown: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { activities } = useClassroom();

  const unreadCount = Math.min(activities.length, 4);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
        title="View Live Activity Feed"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white animate-pulse" />
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 z-40 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-xs text-[#111C35] uppercase tracking-wider">
                  Live Campus Activity Feed
                </span>
                <span className="text-[10px] bg-brand-blue/10 text-brand-blue font-bold px-1.5 py-0.5 rounded-full">
                  Real-time
                </span>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {activities.slice(0, 6).map((item) => (
                <div key={item.id} className="p-3.5 hover:bg-slate-50/70 transition-colors text-xs flex items-start gap-3">
                  <div className="mt-0.5 flex-shrink-0">
                    {item.status === 'VACANT' && (
                      <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                    )}
                    {item.status === 'OCCUPIED' && (
                      <div className="w-6 h-6 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                        <Ban className="w-3.5 h-3.5" />
                      </div>
                    )}
                    {item.status === 'UNVERIFIED' && (
                      <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
                        <AlertCircle className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-bold text-slate-800 truncate">
                        Room {item.roomNumber} marked {item.status}
                      </span>
                      <span className="text-[10px] text-slate-400 flex-shrink-0 font-medium">
                        {formatRelativeTime(item.timestamp)}
                      </span>
                    </div>
                    <p className="text-slate-500 text-[11px] line-clamp-2">
                      {item.note || `Update reported by ${item.actorName}`}
                    </p>
                    <span className="text-[10px] text-brand-blue font-medium mt-1 block">
                      Actor: {item.actorName} ({item.actorRole})
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
              <Link
                to="/cr-portal"
                onClick={() => setIsOpen(false)}
                className="text-xs font-semibold text-brand-blue hover:text-brand-blueHover inline-flex items-center gap-1"
              >
                <span>View Full Telemetry Ledger in CR Portal</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
