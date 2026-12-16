import React from 'react';
import { ClassroomStatus } from '../../types';
import { CheckCircle2, AlertCircle, Ban } from 'lucide-react';

interface StatusBadgeProps {
  status: ClassroomStatus;
  subText?: string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  subText,
  size = 'md',
  showIcon = true,
}) => {
  const getStyles = () => {
    switch (status) {
      case 'VACANT':
        return {
          bg: 'bg-emerald-50 text-emerald-800 border border-emerald-200/80',
          dot: 'bg-emerald-500 ring-2 ring-emerald-300 animate-pulse',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
          label: 'VACANT',
        };
      case 'OCCUPIED':
        return {
          bg: 'bg-rose-50 text-rose-800 border border-rose-200/80',
          dot: 'bg-rose-500',
          icon: <Ban className="w-3.5 h-3.5 text-rose-600" />,
          label: 'OCCUPIED',
        };
      case 'UNVERIFIED':
      default:
        return {
          bg: 'bg-amber-50 text-amber-800 border border-amber-200/80',
          dot: 'bg-amber-500',
          icon: <AlertCircle className="w-3.5 h-3.5 text-amber-600" />,
          label: 'UNVERIFIED',
        };
    }
  };

  const style = getStyles();

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1 font-semibold',
    lg: 'text-sm px-3.5 py-1.5 font-bold',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full whitespace-nowrap ${style.bg} ${sizeClasses} tracking-wide transition-all shadow-sm`}
    >
      <span className={`w-2 h-2 rounded-full ${style.dot} flex-shrink-0`} />
      {showIcon && <span className="flex-shrink-0">{style.icon}</span>}
      <span>{style.label}</span>
      {subText && (
        <>
          <span className="opacity-40">•</span>
          <span className="font-medium text-[11px] opacity-90">{subText}</span>
        </>
      )}
    </span>
  );
};
