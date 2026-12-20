import React, { useEffect, useRef } from 'react';
import { CircleCheck } from 'lucide-react';
import { getBPCategory } from '../lib/bpCategory.js';
import { readAloud, stopReading } from '../lib/readAloud.js';
import { LevelTag, Screen, VITALS } from './ui.jsx';

export default function SavedScreen({ record, onDone }) {
  const category = getBPCategory(record.systolic, record.diastolic);

  // The second half of a double tap on the save button lands on “知道了”.
  const shownAt = useRef(Date.now());
  const done = () => Date.now() - shownAt.current > 700 && onDone();

  useEffect(() => {
    readAloud(`存好了。这次血压${category.plain}。`);
    return stopReading;
  }, []);

  return (
    <Screen
      title="这次的记录"
      onBack={onDone}
      footer={
        <button type="button" onClick={done} className="btn btn-main min-h-[4.5rem] text-2xl">
          知道了
        </button>
      }
    >
      <div role="status" className="flex flex-col items-center text-center">
        <CircleCheck className="h-24 w-24 text-good" strokeWidth={2} aria-hidden="true" />
        <h2 className="mt-2 text-4xl font-bold">存好了</h2>
      </div>

      <dl className="mt-5 divide-y-2 divide-line rounded-2xl border-2 border-line bg-white px-5">
        {VITALS.map(({ key, name }) => (
          <div key={key} className="flex items-center justify-between py-2">
            <dt className="text-xl">{name}</dt>
            <dd className="text-3xl font-bold">{record[key]}</dd>
          </div>
        ))}
      </dl>

      {record.notes && <p className="mt-4 break-words text-xl">补充：{record.notes}</p>}

      <p className="mt-5 flex items-center gap-3 text-xl font-bold">
        这次血压 <LevelTag category={category} className="text-xl" />
      </p>
      <p className="mt-2 text-lg">{category.advice}</p>
    </Screen>
  );
}
