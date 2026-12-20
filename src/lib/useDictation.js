import { useEffect, useRef, useState } from 'react';
import { isSpeechSupported, createSpeechRecognizer } from './speechRecognition.js';
import { stopReading, unlockReading } from './readAloud.js';

/** Voice typing for one text field. `onDone` gets the final words once listening ends. */
export function useDictation(onText, onDone) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const sessionRef = useRef(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => () => {
    const session = sessionRef.current;
    if (!session || session.done) return;
    session.done = true;
    session.recognizer.abort();
  }, []);

  const toggle = () => {
    if (listening) {
      const session = sessionRef.current;
      session.recognizer.stop();
      // The last words arrive just after stop(). Some phones never report the end.
      setTimeout(session.finish, 1500);
      return;
    }
    setError('');
    stopReading();
    unlockReading();
    if (!isSpeechSupported()) {
      setError('这个手机浏览器听不了说话，请打字');
      return;
    }

    const session = { text: '', error: '', done: false };
    session.finish = () => {
      if (session.done) return;
      session.done = true;
      session.recognizer.abort();
      setListening(false);
      if (session.text.trim()) onDoneRef.current?.(session.text.trim());
      else setError(session.error || '没听到声音。请再按一次，大声一点说。');
    };
    session.recognizer = createSpeechRecognizer({
      onStart: () => !session.done && setListening(true),
      onResult: ({ transcript }) => {
        if (session.done) return;
        session.text = transcript;
        onText(transcript);
      },
      onError: ({ message }) => {
        session.error = message;
      },
      onEnd: session.finish
    });
    sessionRef.current = session;

    try {
      session.recognizer.start();
    } catch {
      session.error = '麦克风没打开，请再按一次。';
      session.finish();
    }
  };

  return { listening, error, toggle };
}
