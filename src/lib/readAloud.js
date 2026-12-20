/** Reads short Chinese sentences aloud with the phone's own voice. */
const synth = typeof window !== 'undefined' && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;

let current = null; // some browsers drop the speech if nothing holds on to it
let unlocked = false;

const langOf = (voice) => voice.lang.replace('_', '-').toLowerCase();

function chineseVoice() {
  const voices = synth.getVoices();
  const mandarin = voices.filter((v) => ['zh-cn', 'cmn-cn', 'cmn-hans-cn'].includes(langOf(v)));
  return mandarin.find((v) => v.localService) || mandarin[0] || voices.find((v) => /^(zh|cmn)/.test(langOf(v)));
}

/** False when the phone has no Chinese voice. An empty list only means "not loaded yet". */
export function canReadAloud() {
  return !!synth && (synth.getVoices().length === 0 || !!chineseVoice());
}

export function stopReading() {
  if (synth && (synth.speaking || synth.pending)) synth.cancel();
}

export function readAloud(text) {
  if (!canReadAloud()) return;
  stopReading();
  current = new SpeechSynthesisUtterance(text);
  current.lang = 'zh-CN';
  current.rate = 0.85;
  const voice = chineseVoice();
  if (voice) current.voice = voice;
  synth.speak(current);
}

/** iPhones only speak after a tap has started speech once, so the talk button does it silently. */
export function unlockReading() {
  if (!synth || unlocked) return;
  unlocked = true;
  const silent = new SpeechSynthesisUtterance(' ');
  silent.volume = 0;
  synth.speak(silent);
}
