import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Mic, Minus, Plus, Square } from 'lucide-react';
import { VITAL_RANGES } from '../lib/gemini.js';
import { readAloud } from '../lib/readAloud.js';
import { useDictation } from '../lib/useDictation.js';

/** Full-screen step. Every one has the same "返回" in the same corner. */
export function Screen({ title, onBack, children, footer }) {
  const ref = useRef(null);
  const titleRef = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    titleRef.current.focus();
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onBack();
      }}
      className="m-0 h-[100dvh] max-h-none w-full max-w-none bg-ground p-0 text-ink"
    >
      <div className="mx-auto flex min-h-full max-w-xl flex-col">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b-2 border-line bg-ground px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[3.5rem] shrink-0 items-center gap-1 rounded-xl pr-3 text-lg font-bold text-plate"
          >
            <ArrowLeft className="h-7 w-7" strokeWidth={2.5} aria-hidden="true" />
            返回
          </button>
          <h1 ref={titleRef} tabIndex={-1} className="text-xl font-bold outline-none">{title}</h1>
        </header>
        <div className="flex-1 px-4 py-5">{children}</div>
        {footer && (
          <footer className="sticky bottom-0 space-y-3 border-t-2 border-line bg-ground px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}

export const VITALS = [
  { key: 'systolic', name: '高压', where: '最上面的数' },
  { key: 'diastolic', name: '低压', where: '中间的数' },
  { key: 'heart_rate', name: '心率', where: '最下面的数' }
];

/** Returns a plain-language problem per field, or an empty object. */
export function checkVitals(values) {
  const problems = {};
  for (const { key, name } of VITALS) {
    const raw = values[key];
    const n = Number(raw);
    const [min, max] = VITAL_RANGES[key];
    if (raw === '' || raw === null) problems[key] = `请填上${name}`;
    else if (!Number.isInteger(n) || n < min || n > max) problems[key] = `${name}不对，请看血压计再填一次`;
  }
  if (!problems.systolic && !problems.diastolic && Number(values.systolic) <= Number(values.diastolic)) {
    problems.diastolic = '低压应该比高压小，请看看是不是填反了';
  }
  return problems;
}

export function focusFirstProblem(problems) {
  const first = VITALS.find(({ key }) => problems[key]);
  if (first) document.getElementById(`vital-${first.key}`)?.focus();
}

/** Three numbers in the same top-to-bottom order as the monitor. */
export function VitalsFields({ values, problems, onChange }) {
  return (
    <div className="divide-y-2 divide-line rounded-2xl border-2 border-line bg-white px-3">
      {VITALS.map(({ key, name, where }) => {
        const value = values[key];
        const problem = problems[key];
        const empty = value === '' || value === null;
        const [min, max] = VITAL_RANGES[key];
        const step = (by) => onChange(key, String(Math.min(max, Math.max(min, Number(value) + by))));

        return (
          <div key={key} className="py-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`vital-${key}`} className="min-w-0">
                <span className="block whitespace-nowrap text-xl font-bold">{name}</span>
                <span className="block whitespace-nowrap text-base leading-snug text-ink-soft">{where.replace('的数', '')}</span>
              </label>
              <div className="flex shrink-0 items-center gap-1.5">
                <StepButton label={`${name}减一`} icon={Minus} disabled={empty} onClick={() => step(-1)} />
                <input
                  id={`vital-${key}`}
                  type="number"
                  inputMode="numeric"
                  value={value ?? ''}
                  onChange={(e) => onChange(key, e.target.value.slice(0, 3))}
                  onFocus={(e) => e.target.select()}
                  aria-invalid={!!problem}
                  aria-describedby={problem ? `vital-${key}-problem` : undefined}
                  className={`h-16 w-[5.25rem] rounded-xl border-2 text-center text-3xl font-bold ${
                    problem ? 'border-rec bg-rec-tint' : 'border-line bg-ground'
                  }`}
                />
                <StepButton label={`${name}加一`} icon={Plus} disabled={empty} onClick={() => step(1)} />
              </div>
            </div>
            {problem && (
              <p id={`vital-${key}-problem`} role="alert" className="mt-2 text-lg font-bold text-rec">
                {problem}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function StepButton({ label, icon: Icon, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex h-14 w-12 items-center justify-center rounded-xl bg-plate-tint text-plate active:bg-line min-[360px]:w-14 disabled:opacity-35"
      {...props}
    >
      <Icon className="h-7 w-7" strokeWidth={3} aria-hidden="true" />
    </button>
  );
}

export function NotesField({ value, onChange }) {
  const { listening, error, toggle } = useDictation(onChange, (text) => readAloud(`补充：${text}。`));

  return (
    <div>
      <label htmlFor="notes" className="mb-2 block text-lg font-bold">
        想补充什么？<span className="font-normal text-ink-soft">（可以不填）</span>
      </label>
      <div className="flex gap-2">
        <input
          id="notes"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="比如：吃过药了"
          className="field min-w-0 flex-1"
        />
        <button
          type="button"
          onClick={toggle}
          aria-pressed={listening}
          className={`flex min-h-[3.75rem] shrink-0 items-center gap-1.5 rounded-xl px-4 text-lg font-bold ${
            listening ? 'bg-rec text-white' : 'bg-plate-tint text-plate'
          }`}
        >
          {listening ? <Square className="h-6 w-6 fill-current" aria-hidden="true" /> : <Mic className="h-6 w-6" aria-hidden="true" />}
          {listening ? '说完了' : '用说的'}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-base font-bold text-rec">{error}</p>}
    </div>
  );
}

export function LevelTag({ category, className = '' }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-lg px-3 py-0.5 text-lg font-bold ${category.tone} ${className}`}>
      {category.plain}
    </span>
  );
}

/** The monitor's own screen, so the parent can match it by eye. */
export function MonitorPicture() {
  const rows = [
    { code: 'SYS', value: '135', name: '高压', where: '最上面' },
    { code: 'DIA', value: '85', name: '低压', where: '中间' },
    { code: 'PULSE', value: '72', name: '心率', where: '最下面' }
  ];
  return (
    <div className="rounded-[1.75rem] border-2 border-line bg-white p-3">
      <div className="divide-y-2 divide-ink/20 rounded-2xl bg-lcd px-4">
        {rows.map((r) => (
          <div key={r.code} className="flex items-center justify-between py-3">
            <div>
              <div className="text-xl font-bold">{r.where}是{r.name}</div>
              <div className="text-base text-ink-soft">机器上写着 {r.code}</div>
            </div>
            <div className="text-4xl font-bold">{r.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
