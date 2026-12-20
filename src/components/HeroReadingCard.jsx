import React from 'react';
import { getBPCategory } from '../lib/bpCategory.js';
import { formatWhen } from '../lib/formatTime.js';
import { LevelTag } from './ui.jsx';

export default function HeroReadingCard({ latestRecord }) {
  if (!latestRecord) {
    return <p className="mt-5 text-lg text-ink-soft">还没有记录。存好第一次以后，会显示在这里。</p>;
  }

  return (
    <section aria-label="上次存好的血压" className="mt-5 rounded-2xl border-2 border-line bg-white px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">上次存的</h2>
        <p className="text-base text-ink-soft">{formatWhen(latestRecord.timestamp)}</p>
      </div>
      <Reading record={latestRecord} />
    </section>
  );
}

export function Reading({ record }) {
  return (
    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p className="text-2xl font-bold">
        {record.systolic}<span className="mx-1 font-normal text-ink-soft">/</span>{record.diastolic}
        <span className="ml-3 whitespace-nowrap text-lg">心率 {record.heart_rate}</span>
      </p>
      <LevelTag category={getBPCategory(record.systolic, record.diastolic)} />
    </div>
  );
}
