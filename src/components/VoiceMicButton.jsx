import React from 'react';
import { Keyboard, Loader2, Mic, Square } from 'lucide-react';
import { VITALS } from './ui.jsx';

const EXAMPLE = { systolic: 135, diastolic: 85, heart_rate: 72 };

export default function VoiceMicButton({
  isListening,
  isProcessing,
  transcript,
  errorMsg,
  roundNumber,
  onStartListening,
  onStopListening,
  onOpenManualEntry,
  onFinishRounds
}) {
  const title = isListening
    ? '我在听，请说'
    : isProcessing
      ? '听到了，请等一下'
      : roundNumber > 1
        ? `歇一会儿，再量第${roundNumber}次`
        : '量好血压了吗？';

  return (
    <section aria-label="记血压">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-lg text-ink-soft">
        {isListening ? '念血压计上的三个数，比如：' : '按蓝色按钮，再念数字，比如：'}
      </p>

      <div className="mt-3 grid grid-cols-3 divide-x-2 divide-line rounded-2xl border-2 border-line bg-white py-2.5 text-center">
        {VITALS.map(({ key, name, where }) => (
          <div key={key}>
            <div className="whitespace-nowrap text-xl font-bold">
              {name} {EXAMPLE[key]}
            </div>
            <div className="text-base leading-snug text-ink-soft">{where}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-lg text-ink-soft">也可以接着说：“吃过药了”</p>

      <button
        type="button"
        onClick={isListening ? onStopListening : onStartListening}
        disabled={isProcessing}
        className={`plate mt-4 min-h-[11rem] ${
          isListening ? 'plate-live bg-rec' : 'bg-plate hover:bg-plate-deep'
        }`}
      >
        {isListening ? (
          <Square className="h-14 w-14 fill-current" aria-hidden="true" />
        ) : isProcessing ? (
          <Loader2 className="h-16 w-16 animate-spin" aria-hidden="true" />
        ) : (
          <Mic className="h-16 w-16" strokeWidth={2.25} aria-hidden="true" />
        )}
        <span className="text-3xl font-bold">
          {isListening ? '说完了，按这里' : isProcessing ? '正在整理' : '按一下，说话'}
        </span>
      </button>

      {(isListening || isProcessing) && (
        <div aria-live="polite" className="mt-4 min-h-[5rem] rounded-2xl border-2 border-line bg-white px-4 py-3">
          <p className="text-base text-ink-soft">听到的话：</p>
          <p className="text-xl font-bold">{transcript || '还没听到，请大声一点'}</p>
        </div>
      )}

      {errorMsg && !isListening && (
        <p role="alert" className="mt-4 rounded-2xl bg-rec-tint px-4 py-3 text-lg font-bold text-rec-deep">
          {errorMsg}
        </p>
      )}

      {!isListening && !isProcessing && (
        <div className="mt-4 space-y-3">
          <button type="button" onClick={onOpenManualEntry} className="btn btn-plain">
            <Keyboard className="h-7 w-7" aria-hidden="true" />
            不说话，按数字填
          </button>
          {roundNumber > 1 && (
            <button type="button" onClick={onFinishRounds} className="btn btn-plain">
              不再量了，存前面量的
            </button>
          )}
        </div>
      )}
    </section>
  );
}
