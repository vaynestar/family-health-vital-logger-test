import { useEffect, useRef, useState } from 'react';
import { isSpeechSupported, createSpeechRecognizer } from './speechRecognition.js';
import { stopReading, unlockReading } from './readAloud.js';

const REPLY_PAUSE_MS = 1800; // an answer is over after this much silence
const REPLY_WAIT_MS = 10000; // and the microphone closes if no answer comes

let active = null; // a phone has one microphone, so a new session ends the one before

/**
 * Voice typing for one text field. `onDone` gets the final words once listening ends.
 * With `reply`, it listens for one short answer and ends by itself.
 */
export function useDictation(onText, onDone, { reply = false } = {}) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const sessionRef = useRef(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const cancel = () => sessionRef.current?.cancel();
  useEffect(() => cancel, []);

  /**
   * `quiet` hides problems when the phone started listening by itself.
   * `overSpeech` keeps the phone talking, so she can answer before it has finished.
   */
  const start = (quiet = false, overSpeech = false) => {
    // Listening the phone began by itself never takes the microphone from one she began.
    if (quiet && active && !active.quiet) return;
    active?.cancel();
    setError('');
    if (!overSpeech) stopReading();
    if (!quiet) unlockReading();
    if (!isSpeechSupported()) {
      if (!quiet) setError('这个手机浏览器听不了说话，请打字');
      return;
    }

    const session = { text: '', error: '', done: false, quiet };
    const close = () => {
      session.done = true;
      clearTimeout(session.timer);
      if (active === session) active = null;
      session.recognizer.abort();
      setListening(false);
    };
    session.cancel = () => !session.done && close();
    session.extend = () => !session.done && !session.text && finishIn(REPLY_WAIT_MS);
    session.finish = () => {
      if (session.done) return;
      close();
      if (session.text.trim()) onDoneRef.current?.(session.text.trim());
      else if (!quiet) setError(session.error || '没听到声音。请再按一次，大声一点说。');
    };
    const finishIn = (ms) => {
      if (!reply) return;
      clearTimeout(session.timer);
      session.timer = setTimeout(session.finish, ms);
    };
    session.recognizer = createSpeechRecognizer({
      onStart: () => !session.done && setListening(true),
      onResult: ({ transcript }) => {
        if (session.done) return;
        session.text = transcript;
        onText(transcript);
        finishIn(REPLY_PAUSE_MS);
      },
      onError: ({ message }) => {
        session.error = message;
      },
      onEnd: session.finish
    });
    sessionRef.current = session;
    active = session;
    finishIn(REPLY_WAIT_MS);

    try {
      session.recognizer.start();
    } catch {
      session.error = '麦克风没打开，请再按一次。';
      session.finish();
    }
  };

  const toggle = () => {
    if (listening) {
      const session = sessionRef.current;
      session.recognizer.stop();
      // The last words arrive just after stop(). Some phones never report the end.
      setTimeout(session.finish, 1500);
      return;
    }
    start();
  };

  const isOn = () => Boolean(sessionRef.current && !sessionRef.current.done);
  /** Gives her the full time to answer, counted from now. */
  const extend = () => sessionRef.current?.extend?.();

  return { listening, error, toggle, start, cancel, isOn, extend };
}
