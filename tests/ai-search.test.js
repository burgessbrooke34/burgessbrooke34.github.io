import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, pickResults } from '../src/lib/ai-search.js';

const members = [{ id: 'm1', name: 'Ana', email: 'ana@example.com' }, { id: 'm2', name: 'Ben', email: 'ben@example.com' }];
const issues = [{ id: 'i1', title: 'Garden prep', status: 'open', dueDate: '2026-12-10', ownerId: 'm1', description: 'Beds' }];
const tasks = [
  { id: 't1', issueId: 'i1', title: 'Order compost', status: 'todo', assigneeId: null, dueDate: null },
  { id: 't2', issueId: 'i1', title: 'Fix hose', status: 'doing', assigneeId: 'm2', dueDate: '2026-12-01' },
  { id: 't3', issueId: 'gone', title: 'Orphan', status: 'todo', assigneeId: null },
];

test('context lists records with names, unclaimed tasks, and skips orphaned tasks', () => {
  const ctx = buildContext({ members, issues, tasks, meId: 'm1', today: '2026-12-02' });
  assert.match(ctx, /Today is 2026-12-02\. The person asking is Ana/);
  assert.match(ctx, /t1 \| i1 \| Order compost \| todo \| none \| unclaimed/);
  assert.match(ctx, /t2 \| i1 \| Fix hose \| doing \| 2026-12-01 \| Ben/);
  assert.match(ctx, /m2 \| Ben \| ben@example.com \| 1/);
  assert.doesNotMatch(ctx, /Orphan/);
});

test('results keep only real ids, in order, without repeats', () => {
  const r = pickResults({ answer: ' Found it. ', taskIds: ['t2', 'nope', 't1', 't2'], issueIds: 'i1', memberIds: ['m1'] }, { members, issues, tasks });
  assert.equal(r.answer, 'Found it.');
  assert.deepEqual(r.tasks.map((t) => t.id), ['t2', 't1']);
  assert.deepEqual(r.issues, []);
  assert.deepEqual(r.members.map((m) => m.id), ['m1']);
});

test('a malformed model reply gives empty results', () => {
  assert.deepEqual(pickResults(null, { members, issues, tasks }), { answer: '', members: [], issues: [], tasks: [] });
});
