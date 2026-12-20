export function isSpeechSupported() {
  return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
}

const bare = (text) => text.replace(/[\s，。！？、,.]/g, '');
const ENDS_IN_NUMBER = /[\d零〇一幺二两三四五六七八九]$/;
const STARTS_WITH_NUMBER = /^[\d零〇一幺二两三四五六七八九十]/;

/** Keeps "135" and "85" apart when they were said with a pause between them. */
export function joinSpeech(before, next) {
  const a = before.trim();
  const b = next.trim();
  return ENDS_IN_NUMBER.test(a) && STARTS_WITH_NUMBER.test(b) ? `${a} ${b}` : a + b;
}

/**
 * Some Android phones send each longer guess as a new result ("高压135", then
 * "高压135低压85"), so a result that repeats the words so far replaces them.
 * The same number said twice (85, 85) is kept: only a repeat has confidence 0.
 */
export function joinResults(results) {
  let text = '';
  for (const [{ transcript, confidence }] of Array.from(results)) {
    const heard = bare(text);
    const next = bare(transcript);
    const repeats = heard && next.startsWith(heard) && (next.length > heard.length || confidence === 0);
    text = repeats ? transcript : joinSpeech(text, transcript);
  }
  return text;
}

export function createSpeechRecognizer({ onResult, onError, onEnd, onStart }) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    return null;
  }

  const recognition = new SpeechRecognition();
  // continuous = true allows long speech with pauses without auto-stopping prematurely!
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'zh-CN';

  recognition.onstart = () => {
    if (onStart) onStart();
  };

  recognition.onresult = (event) => {
    if (onResult) onResult({ transcript: joinResults(event.results) });
  };

  recognition.onerror = (event) => {
    console.warn('Speech recognition error:', event.error);
    let userMsg = '没听成。请再按一次，或者按数字填。';
    if (event.error === 'no-speech') {
      userMsg = '没听到声音。请再按一次，大声一点说。';
    } else if (event.error === 'audio-capture') {
      userMsg = '手机的麦克风用不了。请按数字填，或者找家人帮忙。';
    } else if (event.error === 'network') {
      userMsg = '现在没有网络，听不了说话。请按数字填。';
    } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      userMsg = '手机没让用麦克风。请按数字填，或者找家人打开麦克风权限。';
    }
    if (onError) onError({ error: event.error, message: userMsg });
  };

  recognition.onend = () => {
    if (onEnd) onEnd();
  };

  return recognition;
}
