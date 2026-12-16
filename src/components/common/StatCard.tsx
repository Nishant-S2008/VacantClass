import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: number | string;
  subtitle: string;
  icon: LucideIcon;
  badge?: {
    text: string;
    variant: 'green' | 'red' | 'amber' | 'blue';
  };
  onClick?: () => void;
  accentColor?: 'navy' | 'green' | 'red' | 'amber' | 'blue';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  onClick,
  accentColor = 'navy',
}) => {
  const badgeStyles = {
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    red: 'bg-rose-50 text-rose-700 border-rose-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    blue: 'bg-sky-50 text-sky-700 border-sky-200',
  }[badge?.variant || 'blue'];

  const iconBgStyles = {
    navy: 'bg-[#111C35]/5 text-[#111C35]',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-rose-50 text-rose-600',
    amber: 'bg-amber-50 text-amber-600',
    blue: 'bg-sky-50 text-sky-600',
  }[accentColor];

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-slate-200/80 shadow-subtle hover:shadow-card transition-all duration-200 ${
        onClick ? 'cursor-pointer hover:border-brand-blue/40' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <div className={`p-2 rounded-xl ${iconBgStyles}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="flex items-baseline gap-3 mb-2">
        <span className="text-3xl font-extrabold text-[#111C35] tracking-tight">
          {value}
        </span>
        {badge && (
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${badgeStyles}`}
          >
            {badge.text}
          </span>
        )}
      </div>

      <p className="text-xs text-slate-500 font-medium truncate">{subtitle}</p>
    </div>
  );
};
