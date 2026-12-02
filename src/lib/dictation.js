// Voice to text, using the browser's built-in speech recognition (Chrome, Edge, Safari).
// Where the browser has none (Firefox), dictationSupported is false and the mic buttons hide themselves.

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
export const dictationSupported = typeof Recognition === 'function';

const ERRORS = {
  'not-allowed': 'Microphone access is blocked. Click the mic or lock icon in the address bar and allow the microphone.',
  'service-not-allowed': 'Microphone access is blocked. Allow it in your browser settings to use voice.',
  'audio-capture': 'No microphone was found.',
  network: "Couldn't reach the speech service. Check your internet connection, or try Chrome or Edge.",
  'no-speech': "I didn't hear anything. Check that the right microphone is selected: click the mic icon in the address bar.",
};

// Only one field listens at a time.
let active = null;

export function stopDictation() {
  if (active) active.stoppedByUser = true;
  active?.abort();
  active = null;
}

function silentStop(gotAudio, gotSound) {
  if (!gotAudio) return "The microphone didn't start. Close other apps that may be using it (Zoom, Teams, Discord), check that it's on in Windows microphone settings, then try again.";
  if (!gotSound) return "The microphone is on but sends no sound. Click the mic icon in the address bar and pick the microphone you're using, and check it isn't muted.";
  return "I heard sound but couldn't make out words. Try again and speak clearly, a little closer to the mic.";
}

// Listens for one phrase. onHeard gets the words so far while speaking, onText the final words,
// and onEnd runs once with an error message or null.
export function startDictation({ onText, onHeard, onEnd }) {
  stopDictation();
  const rec = new Recognition();
  rec.lang = document.documentElement.lang || navigator.language || 'en-US';
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let error = null;
  let finalText = '';
  let heard = '';
  // Which stage it reached, so a silent stop can still say what went wrong.
  let gotAudio = false;
  let gotSound = false;
  rec.onaudiostart = () => { gotAudio = true; };
  rec.onsoundstart = () => { gotSound = true; };
  rec.onresult = (event) => {
    const all = Array.from(event.results);
    finalText = all.filter((r) => r.isFinal).map((r) => r[0].transcript).join(' ').trim();
    heard = all.map((r) => r[0].transcript).join(' ').trim();
    onHeard?.(heard);
  };
  rec.onerror = (event) => {
    if (event.error === 'aborted' && rec.stoppedByUser) return;
    error = ERRORS[event.error] || `Voice input stopped (${event.error}). Try again.`;
  };
  rec.onend = () => {
    if (active === rec) active = null;
    // Stopping early can end before the last words are final; keep what was heard.
    const text = finalText || heard;
    if (text) onText(text);
    onEnd(text || rec.stoppedByUser ? null : error || silentStop(gotAudio, gotSound));
  };
  active = rec;
  try {
    rec.start();
  } catch {
    active = null;
    onEnd('Voice input could not start. Try again.');
  }
  return rec;
}

// Adds dictated words to what's already typed, capitalizing the start of a new entry.
export function appendDictation(current, spoken, maxLength = Infinity) {
  const before = current.trimEnd();
  const words = before ? spoken : spoken.charAt(0).toUpperCase() + spoken.slice(1);
  return (before ? `${before} ${words}` : words).slice(0, maxLength);
}
