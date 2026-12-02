// Backup voice input: records the microphone, converts it to a small WAV file, and has Gemini
// (Firebase AI Logic, the same setup as the assistant) write down what was said.
// Used where the browser's own speech service is missing or unreachable.

const MODEL = 'gemini-3.5-flash-lite';
const MAX_SECONDS = 30;
const RATE = 16000;

export const recordingSupported =
  typeof window !== 'undefined' && typeof window.MediaRecorder === 'function' && Boolean(navigator.mediaDevices?.getUserMedia);

let model = null;
async function getModel() {
  if (model) return model;
  const [{ getAI, getGenerativeModel, GoogleAIBackend }, { app }] = await Promise.all([import('firebase/ai'), import('../firebase.js')]);
  model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { model: MODEL, generationConfig: { temperature: 0 } });
  return model;
}

// 16 kHz mono 16-bit WAV: small, and a format Gemini accepts everywhere.
export function toWav(buffer) {
  const ratio = buffer.sampleRate / RATE;
  const length = Math.floor(buffer.length / ratio);
  const input = buffer.getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + length * 2, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(view.buffer);
}

function toBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

async function transcribe(blob) {
  const ctx = new AudioContext();
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    const m = await getModel();
    const result = await m.generateContent([
      { text: 'Transcribe the speech in this recording exactly as spoken, with normal punctuation. Reply with only the words. If there is no speech, reply with nothing.' },
      { inlineData: { mimeType: 'audio/wav', data: toBase64(toWav(audio)) } },
    ]);
    return result.response.text().trim().replace(/^["']|["']$/g, '');
  } finally {
    ctx.close();
  }
}

// Same shape as the browser recognizer in dictation.js: stop() finishes and transcribes, abort() discards.
export function startRecording({ onText, onStatus, onEnd }) {
  let recorder = null;
  let stream = null;
  let timer = null;
  let discarded = false;
  const chunks = [];
  const release = () => {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
  };
  const control = {
    stoppedByUser: false,
    stop: () => recorder?.state === 'recording' && recorder.stop(),
    abort: () => {
      discarded = true;
      if (recorder?.state === 'recording') recorder.stop();
      release();
    },
  };

  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((s) => {
      stream = s;
      if (discarded) return release();
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = async () => {
        release();
        if (discarded) return;
        onStatus('Turning your speech into text…');
        try {
          const text = await transcribe(new Blob(chunks, { type: recorder.mimeType }));
          if (text) onText(text);
          onEnd(text ? null : "I didn't catch any words. Try again, a little closer to the mic.");
        } catch (error) {
          console.error(error);
          onEnd(navigator.onLine ? "Couldn't turn that into text. Try again." : 'Voice input needs an internet connection.');
        }
      };
      recorder.start();
      onStatus('Recording… tap the mic again when you’re done');
      timer = setTimeout(control.stop, MAX_SECONDS * 1000);
    })
    .catch((error) => {
      onEnd(
        error?.name === 'NotAllowedError'
          ? 'Microphone access is blocked. Click the mic or lock icon in the address bar and allow the microphone.'
          : "The microphone didn't start. Close other apps that may be using it, then try again.",
      );
    });

  return control;
}
