// Voice to text, using the browser's built-in speech recognition (Chrome, Edge, Safari).
// Where the browser has none (Firefox), dictationSupported is false and the mic buttons hide themselves.

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
export const dictationSupported = typeof Recognition === 'function';

const ERRORS = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser settings to use voice.',
  'service-not-allowed': 'Microphone access is blocked. Allow it in your browser settings to use voice.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice needs an internet connection.',
};

// Only one field listens at a time.
let active = null;

export function stopDictation() {
  active?.abort();
  active = null;
}

// Listens for one phrase. onText gets the final words; onEnd runs once with an error message or null.
export function startDictation({ onText, onEnd }) {
  stopDictation();
  const rec = new Recognition();
  rec.lang = document.documentElement.lang || navigator.language || 'en-US';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  let error = null;
  rec.onresult = (event) => {
    const text = Array.from(event.results).map((r) => r[0].transcript).join(' ').trim();
    if (text) onText(text);
  };
  rec.onerror = (event) => {
    if (event.error !== 'no-speech' && event.error !== 'aborted') error = ERRORS[event.error] || 'Voice input stopped. Try again.';
  };
  rec.onend = () => {
    if (active === rec) active = null;
    onEnd(error);
  };
  active = rec;
  rec.start();
  return rec;
}

// Adds dictated words to what's already typed, capitalizing the start of a new entry.
export function appendDictation(current, spoken, maxLength = Infinity) {
  const before = current.trimEnd();
  const words = before ? spoken : spoken.charAt(0).toUpperCase() + spoken.slice(1);
  return (before ? `${before} ${words}` : words).slice(0, maxLength);
}
