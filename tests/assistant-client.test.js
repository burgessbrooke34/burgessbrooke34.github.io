import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toGemini } from '../src/assistant/client.js';

test('chat history converts to Gemini contents, keeping tool calls, results and signatures', () => {
  const { systemInstruction, contents } = toGemini([
    { role: 'system', content: 'Be brief.' },
    { role: 'user', content: 'Take the compost task' },
    { role: 'assistant', content: 'Proposing it.', tool_calls: [{ id: 'c1', type: 'function', function: { name: 'take_task', arguments: '{"task_id":"t1"}' }, thought_signature: 'sig' }] },
    { role: 'tool', tool_call_id: 'c1', content: '{"ok":true}' },
    { role: 'user', content: 'Thanks' },
  ]);
  assert.equal(systemInstruction, 'Be brief.');
  assert.deepEqual(contents, [
    { role: 'user', parts: [{ text: 'Take the compost task' }] },
    { role: 'model', parts: [{ text: 'Proposing it.' }, { functionCall: { name: 'take_task', args: { task_id: 't1' } }, thoughtSignature: 'sig' }] },
    { role: 'user', parts: [{ functionResponse: { name: 'take_task', response: { ok: true } } }, { text: 'Thanks' }] },
  ]);
});

test('bad tool arguments and orphaned tool results are handled safely', () => {
  const { contents } = toGemini([
    { role: 'user', content: 'hi' },
    { role: 'assistant', content: '', tool_calls: [{ id: 'c1', function: { name: 'find_tasks', arguments: '{oops' } }] },
    { role: 'tool', tool_call_id: 'missing', content: '{}' },
  ]);
  assert.deepEqual(contents[1], { role: 'model', parts: [{ functionCall: { name: 'find_tasks', args: {} } }] });
  assert.equal(contents.length, 2);
});

test('tool declarations build with the SDK Schema helpers', async () => {
  const { Schema } = await import('firebase/ai');
  const { toolDeclarations } = await import('../src/assistant/client.js');
  const tools = JSON.parse(JSON.stringify(toolDeclarations(Schema)));
  assert.deepEqual(tools.map((t) => t.name), ['find_tasks', 'take_task', 'set_my_task_status', 'add_comment']);
  assert.deepEqual(tools[2].parameters.required, ['task_id', 'status']);
  assert.deepEqual(tools[0].parameters.required ?? [], []);
  assert.deepEqual(tools[2].parameters.properties.status.enum, ['todo', 'doing', 'done']);
});
