export function isSpeechSupported() {
  return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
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
    let finalTranscript = '';
    let interimTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript;
      } else {
        interimTranscript += event.results[i][0].transcript;
      }
    }

    // Accumulate total transcript across all continuous speech chunks
    let totalText = '';
    for (let i = 0; i < event.results.length; ++i) {
      totalText += event.results[i][0].transcript;
    }

    const currentText = totalText || finalTranscript || interimTranscript;
    if (onResult) {
      onResult({
        transcript: currentText,
        isFinal: !!finalTranscript
      });
    }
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
