import React from 'react';
import { CircleHelp } from 'lucide-react';

export default function Header({ onOpenGuide }) {
  const now = new Date();
  const weekday = now.toLocaleDateString('zh-CN', { weekday: 'long' });

  return (
    <header className="flex items-center justify-between px-4 pb-1 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <p className="text-lg font-bold">
        {now.getMonth() + 1}月{now.getDate()}日 {weekday}
      </p>
      <button
        type="button"
        onClick={onOpenGuide}
        className="flex min-h-[3.5rem] items-center gap-1.5 rounded-xl pl-3 text-lg font-bold text-plate"
      >
        <CircleHelp className="h-7 w-7" strokeWidth={2.25} aria-hidden="true" />
        怎么用
      </button>
    </header>
  );
}
