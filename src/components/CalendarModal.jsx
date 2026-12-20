import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getBPCategory } from '../lib/bpCategory.js';
import { formatClock } from '../lib/formatTime.js';
import { LevelTag, Screen, VITALS } from './ui.jsx';
import { Reading } from './HeroReadingCard.jsx';

const dateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// A day takes the colour of its most worrying reading.
const SEVERITY = ['normal', 'elevated', 'low', 'high1', 'high2'];
const worstOf = (list) =>
  list
    .map((r) => getBPCategory(r.systolic, r.diastolic))
    .reduce((a, b) => (SEVERITY.indexOf(b.level) > SEVERITY.indexOf(a.level) ? b : a));

// One reading per level, only to draw the legend.
const LEGEND = [[80, 50], [110, 70], [125, 70], [135, 70], [150, 70]].map(([s, d]) => getBPCategory(s, d));

export default function CalendarModal({ records, onBack }) {
  const today = new Date();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(dateKey(today));

  const byDate = {};
  for (const r of records) {
    const key = dateKey(new Date(r.timestamp));
    (byDate[key] ||= []).push(r);
  }

  const moveMonth = (by) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const dayRecords = byDate[selected] || [];
  const [, selMonth, selDay] = selected.split('-').map(Number);

  const stats = VITALS.map(({ key, name }) => {
    const list = dayRecords.map((r) => Number(r[key]));
    return {
      name,
      average: Math.round(list.reduce((a, b) => a + b, 0) / list.length),
      low: Math.min(...list),
      high: Math.max(...list)
    };
  });

  return (
    <Screen title="按日历看" onBack={onBack}>
      <div className="flex items-center justify-between">
        <MonthButton label="上个月" icon={ChevronLeft} onClick={() => moveMonth(-1)} />
        <h2 aria-live="polite" className="text-xl font-bold">{month.getFullYear()}年{month.getMonth() + 1}月</h2>
        <MonthButton label="下个月" icon={ChevronRight} onClick={() => moveMonth(1)} />
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {['日', '一', '二', '三', '四', '五', '六'].map((d) => (
          <span key={d} className="pb-1 text-base text-ink-soft">{d}</span>
        ))}
        {Array.from({ length: month.getDay() }, (_, i) => <span key={`empty-${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const key = dateKey(new Date(month.getFullYear(), month.getMonth(), i + 1));
          const category = byDate[key] && worstOf(byDate[key]);
          const isSelected = key === selected;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={isSelected}
              aria-label={`${month.getMonth() + 1}月${i + 1}日，${category ? `血压${category.plain}` : '没有记录'}`}
              className={`h-14 rounded-xl text-lg ${category ? `font-bold ${category.tone}` : 'text-ink-soft'} ${
                isSelected ? 'ring-4 ring-inset ring-ink' : ''
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {LEGEND.map((category) => <LevelTag key={category.level} category={category} />)}
      </div>

      <section className="mt-7" aria-live="polite">
        <h2 className="text-xl font-bold">
          {selMonth}月{selDay}日{dayRecords.length > 0 && `，量了 ${dayRecords.length} 次`}
        </h2>

        {dayRecords.length === 0 ? (
          <p className="mt-2 text-lg text-ink-soft">这天没有记录。</p>
        ) : (
          <>
            {dayRecords.length > 1 && (
              <table className="mt-3 w-full text-left text-lg">
                <thead className="text-base text-ink-soft">
                  <tr>
                    <th className="font-normal">这一天</th>
                    <th className="font-normal">平均</th>
                    <th className="font-normal">最低到最高</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-line border-y-2 border-line">
                  {stats.map((s) => (
                    <tr key={s.name}>
                      <th className="py-2.5 font-bold">{s.name}</th>
                      <td className="text-xl font-bold">{s.average}</td>
                      <td>{s.low} 到 {s.high}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <ul className="mt-4 divide-y-2 divide-line rounded-2xl border-2 border-line bg-white px-4">
              {dayRecords.map((r) => (
                <li key={r.id} className="py-3">
                  <p className="text-base text-ink-soft">{formatClock(r.timestamp)}</p>
                  <Reading record={r} />
                  {r.notes && <p className="mt-1 break-words text-lg">{r.notes}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </Screen>
  );
}

function MonthButton({ label, icon: Icon, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-14 w-14 items-center justify-center rounded-xl bg-plate-tint text-plate active:bg-line"
    >
      <Icon className="h-8 w-8" strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
}
