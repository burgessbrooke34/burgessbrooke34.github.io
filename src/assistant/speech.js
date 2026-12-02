// Text to speech for assistant replies, using the browser's built-in speech synthesis.
// Nothing leaves the device and no key is needed. Where the browser has no voices, the feature hides itself.
import { parseMarkdown } from './markdown.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
export const speechSupported = Boolean(synth && typeof window.SpeechSynthesisUtterance === 'function');

function inlineText(nodes) {
  return nodes.map((n) => (n.children ? inlineText(n.children) : n.text)).join('');
}

// Turns a Markdown reply into plain sentences, so symbols like ** and # are never read out.
export function toSpeech(markdown) {
  const parts = [];
  for (const block of parseMarkdown(markdown)) {
    if (block.type === 'pre') parts.push(block.text);
    else if (block.type === 'h') parts.push(inlineText(block.children));
    else if (block.type === 'ul' || block.type === 'ol') parts.push(...block.items.map(inlineText));
    else parts.push(...block.lines.map(inlineText));
  }
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    // End each piece with a stop so list items and lines get a pause between them.
    .map((p) => (/[.!?:;]$/.test(p) ? p : `${p}.`))
    .join(' ');
}

// Some browsers cut a single long utterance off after about 15 seconds, so speak it in sentence-sized pieces.
function chunks(text, max = 200) {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [text];
  const out = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && (cur + s).length > max) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

let session = 0;

export function stopSpeaking() {
  session++;
  if (speechSupported) synth.cancel();
}

// Speaks the text, replacing anything already being spoken. onEnd runs once, when it finishes or is stopped.
export function speak(markdown, { onEnd } = {}) {
  stopSpeaking();
  const text = speechSupported ? toSpeech(markdown) : '';
  if (!text) {
    onEnd?.();
    return;
  }
  const mine = ++session;
  const pieces = chunks(text);
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd?.();
  };
  pieces.forEach((piece, i) => {
    const u = new SpeechSynthesisUtterance(piece);
    u.lang = document.documentElement.lang || navigator.language || 'en-US';
    const last = i === pieces.length - 1;
    u.onend = () => {
      if (last || session !== mine) finish();
    };
    u.onerror = finish;
    synth.speak(u);
  });
  // cancel() doesn't always fire onend, so also finish when a newer session takes over.
  const watch = setInterval(() => {
    if (session !== mine || ended) {
      clearInterval(watch);
      finish();
    }
  }, 250);
}
