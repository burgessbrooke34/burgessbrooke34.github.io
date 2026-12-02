import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendDictation } from '../src/lib/dictation.js';

test('dictation capitalizes a new entry and appends to existing text', () => {
  assert.equal(appendDictation('', 'bring two tables'), 'Bring two tables');
  assert.equal(appendDictation('Bring tables ', 'and chairs'), 'Bring tables and chairs');
  assert.equal(appendDictation('abc', 'defgh', 7), 'abc def');
});

test('backup recordings convert to 16 kHz mono 16-bit WAV', async () => {
  const { toWav } = await import('../src/lib/transcribe.js');
  const samples = new Float32Array(48000).map((_, i) => Math.sin(i / 10));
  const wav = toWav({ sampleRate: 48000, length: samples.length, getChannelData: () => samples });
  const view = new DataView(wav.buffer);
  const tag = (at) => String.fromCharCode(...wav.subarray(at, at + 4));
  assert.equal(tag(0), 'RIFF');
  assert.equal(tag(8), 'WAVE');
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(40, true), 16000 * 2);
  assert.equal(wav.length, 44 + 32000);
});
