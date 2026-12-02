// AI search: a plain-language question is answered by Gemini (Firebase AI Logic) from the
// community's own issues, tasks and members, and the answer names the matching records by id.
// The data is small enough to send whole, so there is no index to keep in sync.

export const AI_MODEL = 'gemini-3.5-flash-lite';

const clip = (text = '', max) => (text.length > max ? `${text.slice(0, max)}…` : text);

// A compact, line-per-record snapshot of the data the model searches.
export function buildContext({ members, issues, tasks, meId, today }) {
  const name = new Map(members.map((m) => [m.id, m.name]));
  const who = (id) => (id ? name.get(id) || 'a former member' : 'unclaimed');
  const issueIds = new Set(issues.map((i) => i.id));
  return [
    `Today is ${today}. The person asking is ${name.get(meId) || 'a member'} (member id ${meId}).`,
    '',
    'MEMBERS (id | name | email | active tasks)',
    ...members.map((m) => {
      const active = tasks.filter((t) => t.assigneeId === m.id && t.status !== 'done').length;
      return `${m.id} | ${m.name} | ${m.email} | ${active}`;
    }),
    '',
    'ISSUES (id | title | status | due | owner | description)',
    ...issues.map((i) => `${i.id} | ${i.title} | ${i.status} | ${i.dueDate || 'none'} | ${who(i.ownerId)} | ${clip(i.description, 160)}`),
    '',
    'TASKS (id | issue id | title | status | due | assignee | description)',
    // Tasks left behind by a deleted issue can't be opened, so they aren't searchable.
    ...tasks
      .filter((t) => issueIds.has(t.issueId))
      .map((t) => `${t.id} | ${t.issueId} | ${t.title} | ${t.status} | ${t.dueDate || 'none'} | ${who(t.assigneeId)} | ${clip(t.description, 100)}`),
  ].join('\n');
}

export const INSTRUCTIONS = `You are the search box of Many Hands, a volunteer coordination app.
Answer the user's search using ONLY the records provided. Never invent records or ids.
- Match by meaning, not only exact words: "garden" also matches compost, planting and rain barrels.
- Understand dates relative to today: "this week", "overdue" (due before today and not done/resolved), "next month".
- "Unclaimed" or "needs someone" means a task with assignee unclaimed. "Me", "my" and "I" mean the person asking.
- Task status: todo, doing, done. Issue status: open, in_progress, resolved.
- Put every matching record's id in issueIds, taskIds or memberIds, most relevant first, at most 25 of each.
- answer: one to three short, friendly sentences summarizing what you found, using names, not ids.
  If nothing matches, say so and suggest a different search.`;

// Keeps only ids that really exist, in the model's order, without repeats.
export function pickResults(result, { members, issues, tasks }) {
  const keep = (ids, rows) => {
    const byId = new Map(rows.map((r) => [r.id, r]));
    return [...new Set(Array.isArray(ids) ? ids : [])].map((id) => byId.get(id)).filter(Boolean);
  };
  return {
    answer: typeof result?.answer === 'string' ? result.answer.trim() : '',
    members: keep(result?.memberIds, members),
    issues: keep(result?.issueIds, issues),
    tasks: keep(result?.taskIds, tasks),
  };
}

let model = null;

async function getModel() {
  if (model) return model;
  const [{ getAI, getGenerativeModel, GoogleAIBackend, Schema }, { app }] = await Promise.all([
    import('firebase/ai'),
    import('../firebase.js'),
  ]);
  const ids = () => Schema.array({ items: Schema.string() });
  model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
    model: AI_MODEL,
    systemInstruction: INSTRUCTIONS,
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: Schema.object({
        properties: { answer: Schema.string(), issueIds: ids(), taskIds: ids(), memberIds: ids() },
      }),
    },
  });
  return model;
}

export async function aiSearch(question, data) {
  const m = await getModel();
  const result = await m.generateContent(`${buildContext(data)}\n\nSEARCH: ${question}`);
  let parsed;
  try {
    parsed = JSON.parse(result.response.text());
  } catch {
    throw new Error('ai/bad-response');
  }
  return pickResults(parsed, data);
}

// Turns SDK errors into something a member can act on.
export function aiErrorMessage(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`;
  if (!navigator.onLine) return "You're offline. AI search needs an internet connection.";
  if (/app-?check|attestation|recaptcha/i.test(text)) return "AI search couldn't verify this site (App Check). Check the App Check setup in the Firebase console.";
  if (/api-not-enabled|not been used|disabled/i.test(text)) return 'AI search is not turned on for this project yet. Enable Firebase AI Logic in the Firebase console.';
  if (/quota|429|resource.exhausted/i.test(text)) return 'AI search is busy right now. Wait a minute and try again.';
  return "AI search didn't work this time. Try again, or use the regular search on Issues and Members.";
}
