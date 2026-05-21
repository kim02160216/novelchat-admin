'use client';

import type { DDayInfo } from '../lib/types';

const STYLES: Record<DDayInfo['level'], string> = {
  safe: 'bg-emerald-50 text-emerald-800 border-emerald-100',
  warn: 'bg-amber-50 text-amber-800 border-amber-100',
  danger: 'bg-red-50 text-red-800 border-red-100',
  overdue: 'bg-red-900 text-red-50 border-red-900',
  done: 'bg-stone-100 text-stone-400 line-through border-stone-100',
  none: 'bg-stone-50 text-stone-500 border-stone-100',
};

export default function DDayBadge({ info }: { info: DDayInfo }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <span
        className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md border ${STYLES[info.level]}`}
      >
        {info.level !== 'done' && info.level !== 'none' && <span>⏰</span>}
        {info.label}
      </span>
      {info.date && (
        <span className="text-[10px] text-stone-400">{info.date}</span>
      )}
    </div>
  );
}
