import { useEffect, useRef, useState } from 'react';
import { isSpeechSupported, createSpeechRecognizer } from './speechRecognition.js';
import { stopReading } from './readAloud.js';

/** Voice typing for one text field. */
export function useDictation(onText) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognizerRef = useRef(null);

  useEffect(() => () => recognizerRef.current?.abort(), []);

  const toggle = () => {
    if (listening) {
      recognizerRef.current?.stop();
      return;
    }
    setError('');
    stopReading();
    if (!isSpeechSupported()) {
      setError('这个手机浏览器听不了说话，请打字');
      return;
    }
    recognizerRef.current = createSpeechRecognizer({
      onStart: () => setListening(true),
      onResult: ({ transcript }) => onText(transcript),
      onError: ({ message }) => {
        setListening(false);
        setError(message);
      },
      onEnd: () => setListening(false)
    });
    try {
      recognizerRef.current.start();
    } catch {
      setListening(false);
    }
  };

  return { listening, error, toggle };
}
