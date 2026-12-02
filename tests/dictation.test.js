import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendDictation } from '../src/lib/dictation.js';

test('dictation capitalizes a new entry and appends to existing text', () => {
  assert.equal(appendDictation('', 'bring two tables'), 'Bring two tables');
  assert.equal(appendDictation('Bring tables ', 'and chairs'), 'Bring tables and chairs');
  assert.equal(appendDictation('abc', 'defgh', 7), 'abc def');
});
