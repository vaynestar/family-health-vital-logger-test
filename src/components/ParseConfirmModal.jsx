import React, { useEffect, useRef, useState } from 'react';
import { Check, Clock, Mic, Volume2 } from 'lucide-react';
import { getBPCategory } from '../lib/bpCategory.js';
import { canReadAloud, readAloud, stopReading } from '../lib/readAloud.js';
import { formatToDatetimeLocal, parseSpokenDate } from '../lib/dateParser.js';
import { formatWhen } from '../lib/formatTime.js';
import { readReply, stripEcho } from '../lib/reply.js';
import { useDictation } from '../lib/useDictation.js';
import WhenField, { FUTURE, isFuture } from './WhenField.jsx';
import { checkVitals, focusFirstProblem, LevelTag, NotesField, Screen, VITALS, VitalsFields } from './ui.jsx';

const pick = (r) => ({ systolic: r.systolic ?? '', diastolic: r.diastolic ?? '', heart_rate: r.heart_rate ?? '' });

/** What the phone says: the numbers, the level and the note, then what to do next. */
function spokenCheck(values, notes) {
  const problems = checkVitals(values);
  const numbers = VITALS.filter(({ key }) => values[key] !== '').map(({ key, name }) => `${name}${values[key]}`);
  const missing = VITALS.filter(({ key }) => values[key] === '').map(({ name }) => name);
  const wrong = VITALS.filter(({ key }) => values[key] !== '' && problems[key]).map(({ key }) => problems[key]);

  let next = '对吗？';
  if (missing.length) next = `没听清${missing.join('和')}，请再说一遍，或者填上。`;
  else if (wrong.length) next = `${wrong[0]}。`;
  const note = notes?.trim() ? `补充：${notes.trim()}。` : '';
  const level = Object.keys(problems).length ? '' : `这次血压${getBPCategory(values.systolic, values.diastolic).plain}。`;
  return `${numbers.join('，')}。${level}${note}${next}`;
}

// iPhones stop reading aloud when the microphone opens, so there she answers after it has finished.
const TALK_OVER = !/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
const ECHO_RETRIES = 3;

const WHICH_IS_WRONG = '哪个不对？请说正确的数，比如：高压145。';

/** `rounds` holds every reading of this sitting; the last one is the newest. */
export default function ParseConfirmModal({ rounds, saveError, onSave, onBack, onMeasureAgain }) {
  const newest = rounds[rounds.length - 1];
  const [selected, setSelected] = useState(rounds.length - 1);
  const [values, setValues] = useState(() => pick(newest));
  const [notes, setNotes] = useState(newest.notes || '');
  const [problems, setProblems] = useState(() =>
    Object.fromEntries(
      VITALS.filter(({ key }) => newest[key] === null).map(({ key, name }) => [key, `没听清${name}，请填上`])
    )
  );

  const [when, setWhen] = useState(''); // empty means "now"
  const [changingWhen, setChangingWhen] = useState(false);
  const [whenProblem, setWhenProblem] = useState('');

  // She can answer "对吗？" out loud, even while the phone is still reading:
  // "对" saves, a number or a time corrects, and the phone checks again.
  const [question, setQuestion] = useState('');
  const [heard, setHeard] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const askedRef = useRef({});
  const unclearRef = useRef(0);
  const spokenRef = useRef(''); // what the phone is saying
  const echoOfRef = useRef(''); // filtered out of this listening only, because it began while the phone talked
  const herWordsRef = useRef(false);
  const speakingRef = useRef(false);
  const echoRef = useRef(0);

  const setSpeakingNow = (on) => {
    speakingRef.current = on;
    setSpeaking(on);
  };
  const mine = (text) => (echoOfRef.current ? stripEcho(text, echoOfRef.current) : text.trim());

  const reply = useDictation(
    (text) => {
      const words = mine(text);
      if (!words) return;
      herWordsRef.current = true;
      if (speakingRef.current) {
        stopReading(); // she is talking, so the phone stops
        setSpeakingNow(false);
      }
      setHeard(words);
    },
    (text) => {
      const words = mine(text);
      if (words) return handleReply(words);
      // Only the phone's own voice was heard. Keep listening for her.
      if (echoRef.current++ < ECHO_RETRIES) listen(speakingRef.current, true);
    },
    { reply: true }
  );

  const listen = (overSpeech = false, retry = false) => {
    if (!retry) echoRef.current = 0;
    setHeard('');
    herWordsRef.current = false;
    echoOfRef.current = overSpeech ? spokenRef.current : '';
    reply.start(true, overSpeech);
  };

  const ask = (text, { asked = {}, show = text, listen: wait = true } = {}) => {
    reply.cancel();
    askedRef.current = asked;
    setQuestion(show);
    setHeard('');
    if (!canReadAloud()) {
      setSpeakingNow(false);
      if (show && wait) listen();
      return;
    }
    spokenRef.current = text;
    setSpeakingNow(true);
    readAloud(text, () => {
      setSpeakingNow(false);
      if (!wait) return;
      // Keep listening if the microphone is still open, so the start of her answer is not cut off.
      if (reply.isOn()) reply.extend();
      else listen();
    });
    if (wait && TALK_OVER) listen(true);
  };
  const askCheck = (v, n, lead = '') => ask(lead + spokenCheck(v, n), { show: lead });
  const quiet = () => {
    stopReading();
    setSpeakingNow(false);
    reply.cancel();
    setQuestion('');
  };

  function handleReply(text) {
    const answer = readReply(text, values, askedRef.current);
    if (answer.type !== 'unclear') unclearRef.current = 0;

    if (answer.type === 'set') {
      const next = { ...values, ...answer.changes };
      setValues(next);
      setProblems({});
      askCheck(next, notes, '改好了。');
    } else if (answer.type === 'note') {
      const next = [notes.trim(), answer.notes].filter(Boolean).join('，');
      setNotes(next);
      askCheck(values, next, '记下了。');
    } else if (answer.type === 'yes') {
      if (complete) save();
      else askCheck(values, notes);
    } else if (answer.type === 'when') {
      const parsed = parseSpokenDate(text, new Date(when || Date.now()));
      if (isFuture(parsed)) return ask('这个时间还没到。是什么时候量的？', { asked: askedRef.current });
      if (Math.abs(parsed - new Date(when || Date.now())) < 60000) return ask('是几点量的？比如：早上8点。');
      setWhen(formatToDatetimeLocal(parsed));
      setWhenProblem('');
      askCheck(values, notes, `改好了。时间是${formatWhen(parsed)}。`);
    } else if (answer.type === 'howMuch') {
      ask(`${VITALS.find(({ key }) => key === answer.key).name}应该是多少？`, { asked: { key: answer.key } });
    } else if (answer.type === 'which') {
      ask(`${answer.number}是高压、低压，还是心率？`, { asked: { number: answer.number } });
    } else if (answer.type === 'no') {
      ask(WHICH_IS_WRONG);
    } else {
      unclearRef.current += 1;
      if (unclearRef.current < 3) ask('没听清。对的话，请说“对”。不对的话，请说正确的数。', { asked: askedRef.current });
      else ask('还是没听清。请按下面的按钮。', { listen: false });
    }
  }

  useEffect(() => {
    askCheck(pick(newest), newest.notes);
    return stopReading;
  }, []);

  const canAverage = rounds.length > 1 && rounds.every((r) => Object.keys(checkVitals(pick(r))).length === 0);

  const choose = (index) => {
    setSelected(index);
    setProblems({});
    let next;
    let nextNotes;
    if (index === 'average') {
      const mean = (key) => Math.round(rounds.reduce((sum, r) => sum + Number(r[key]), 0) / rounds.length);
      next = { systolic: mean('systolic'), diastolic: mean('diastolic'), heart_rate: mean('heart_rate') };
      const said = new Set(rounds.map((r) => r.notes).filter(Boolean));
      nextNotes = [`${rounds.length}次测量的平均值`, ...said].join('，');
    } else {
      next = pick(rounds[index]);
      nextNotes = rounds[index].notes || '';
    }
    setValues(next);
    setNotes(nextNotes);
    askCheck(next, nextNotes);
  };

  const ifValid = (action) => () => {
    quiet();
    const found = checkVitals(values);
    setProblems(found);
    if (Object.keys(found).length) return focusFirstProblem(found);
    action({
      systolic: Number(values.systolic),
      diastolic: Number(values.diastolic),
      heart_rate: Number(values.heart_rate),
      notes: notes.trim()
    });
  };

  const complete = Object.keys(checkVitals(values)).length === 0;
  const save = () => {
    if (isFuture(when)) {
      quiet();
      setChangingWhen(true);
      setWhenProblem(FUTURE);
      return;
    }
    ifValid((v) => onSave({ ...v, timestamp: when ? new Date(when).toISOString() : new Date().toISOString() }))();
  };

  return (
    <Screen
      title="看看对不对"
      onBack={onBack}
      footer={
        <>
          {saveError && <p role="alert" className="text-lg font-bold text-rec">{saveError}</p>}
          <VoiceStatus speaking={speaking} listening={reply.listening} question={question} heard={heard} />
          <button
            type="button"
            onClick={save}
            className="btn btn-main min-h-[4.5rem] text-2xl"
          >
            <Check className="h-8 w-8" strokeWidth={3} aria-hidden="true" />
            对，存起来
          </button>
          <button type="button" onClick={() => ask(WHICH_IS_WRONG)} className="btn btn-plain">不对，我来改</button>
        </>
      }
    >
      {rounds.length > 1 && (
        <div className="mb-4">
          <p className="mb-2 text-lg font-bold">量了 {rounds.length} 次，存哪个？</p>
          <div className="flex flex-wrap gap-2">
            {[...rounds.keys(), ...(canAverage ? ['average'] : [])].map((index) => (
              <button
                key={index}
                type="button"
                aria-pressed={selected === index}
                onClick={() => choose(index)}
                className={`min-h-[3.5rem] rounded-xl border-2 border-plate px-4 text-lg font-bold ${
                  selected === index ? 'bg-plate text-white' : 'bg-white text-plate'
                }`}
              >
                {index === 'average' ? '平均数' : `第${index + 1}次`}
              </button>
            ))}
          </div>
        </div>
      )}

      {canReadAloud() && (
        <button type="button" onClick={() => askCheck(values, notes)} className="btn btn-plain mb-4">
          <Volume2 className="h-7 w-7" strokeWidth={2.25} aria-hidden="true" />
          念给我听
        </button>
      )}

      <VitalsFields
        values={values}
        problems={problems}
        onChange={(key, value) => {
          quiet(); // the number being read has just changed
          setValues((v) => ({ ...v, [key]: value }));
          setProblems((p) => ({ ...p, [key]: undefined }));
        }}
      />

      {complete && (
        <p className="mt-4 flex items-center gap-3 text-xl font-bold">
          这次血压 <LevelTag category={getBPCategory(values.systolic, values.diastolic)} className="text-xl" />
        </p>
      )}

      <div className="mt-5 rounded-2xl border-2 border-line bg-white px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-lg">
            <span className="block text-ink-soft">量的时间</span>
            <span className="font-bold">{when ? formatWhen(when) : `现在，${formatWhen(new Date())}`}</span>
          </p>
          {!changingWhen && (
            <button
              type="button"
              onClick={() => {
                quiet();
                setChangingWhen(true);
                if (!when) setWhen(formatToDatetimeLocal(new Date()));
              }}
              className="flex min-h-[3.5rem] shrink-0 items-center gap-1.5 rounded-xl bg-plate-tint px-4 text-lg font-bold text-plate"
            >
              <Clock className="h-6 w-6" aria-hidden="true" />
              改时间
            </button>
          )}
        </div>
        {changingWhen && (
          <div className="mt-4 border-t-2 border-line pt-4">
            <WhenField
              value={when}
              onChange={(value) => {
                setWhen(value);
                setWhenProblem('');
              }}
              problem={whenProblem}
            />
          </div>
        )}
      </div>

      <div className="mt-5">
        <NotesField value={notes} onChange={setNotes} />
      </div>

      {selected === rounds.length - 1 && (
        <button
          type="button"
          onClick={ifValid(onMeasureAgain)}
          className="mt-5 min-h-[3.5rem] text-lg font-bold text-plate underline decoration-2 underline-offset-4"
        >
          先不存，再量一次
        </button>
      )}
    </Screen>
  );
}

/** Says plainly whether the phone is talking, listening, or waiting for a tap. */
function VoiceStatus({ speaking, listening, question, heard }) {
  if (!speaking && !listening && !question) return null;
  const tone = listening && !speaking ? 'bg-rec-tint text-rec-deep' : 'bg-plate-tint text-plate';
  return (
    <div aria-live="polite" className={`rounded-2xl px-4 py-2.5 text-lg font-bold ${tone}`}>
      {question && <p className="text-ink">{question}</p>}
      {speaking ? (
        <p className="flex items-center gap-2">
          <Volume2 className="h-7 w-7 shrink-0 animate-pulse" aria-hidden="true" />
          {TALK_OVER && listening ? '正在念。想改的话，可以直接说' : '正在念给您听，请听完再说'}
        </p>
      ) : listening ? (
        <p className="flex items-center gap-2">
          <Mic className="h-7 w-7 shrink-0 animate-pulse" aria-hidden="true" />
          {heard ? `听到：${heard}` : '我在听，请说“对”，或者说正确的数'}
        </p>
      ) : (
        <p className="text-ink-soft">没在听。想改的话，按“不对，我来改”</p>
      )}
    </div>
  );
}
