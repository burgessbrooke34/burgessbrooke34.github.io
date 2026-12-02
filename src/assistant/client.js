// Talks to Gemini through Firebase AI Logic, from the browser. There is no server of ours in between:
// App Check proves the request comes from this site, and the tools below only run in the browser,
// as the signed-in member, after they press Confirm.

export const AI_MODEL = 'gemini-3.5-flash-lite';

export class ChatError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

// The only tools the model is offered, built with the SDK's Schema helpers (passed in, since the SDK loads lazily).
export const toolDeclarations = (Schema) => {
  const taskId = () => Schema.string({ description: 'The task id from the community data (id=...).' });
  const status = () => Schema.enumString({ enum: ['todo', 'doing', 'done'] });
  return [
    {
      name: 'find_tasks',
      description: 'Look up tasks. Read-only.',
      parameters: Schema.object({
        properties: {
          query: Schema.string({ description: "Words to match in a task's title, description, issue title, or the name of the member holding it." }),
          scope: Schema.enumString({ enum: ['needs_someone', 'mine', 'all'], description: 'needs_someone = nobody holds it; mine = held by the member.' }),
          status: status(),
        },
        optionalProperties: ['query', 'scope', 'status'],
      }),
    },
    {
      name: 'take_task',
      description: 'Assign a task nobody holds to the member. The member confirms first.',
      parameters: Schema.object({ properties: { task_id: taskId() } }),
    },
    {
      name: 'set_my_task_status',
      description: 'Change the status of a task the member holds. The member confirms first.',
      parameters: Schema.object({ properties: { task_id: taskId(), status: status() } }),
    },
    {
      name: 'add_comment',
      description: 'Post a comment on any task as the member. The member confirms first.',
      parameters: Schema.object({ properties: { task_id: taskId(), text: Schema.string() } }),
    },
  ];
};

const safeJSON = (raw) => {
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
};

// The chat keeps OpenAI-style messages ({ role, content, tool_calls, tool_call_id }); Gemini wants
// { role: 'user' | 'model', parts }. Consecutive turns from the same side are merged into one.
export function toGemini(messages) {
  let systemInstruction;
  const contents = [];
  const callName = new Map();
  const push = (role, parts) => {
    if (!parts.length) return;
    const last = contents[contents.length - 1];
    if (last?.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  };
  for (const m of messages) {
    if (m.role === 'system') {
      systemInstruction = m.content;
    } else if (m.role === 'user') {
      push('user', m.content ? [{ text: m.content }] : []);
    } else if (m.role === 'assistant') {
      const parts = m.content ? [{ text: m.content }] : [];
      for (const call of m.tool_calls || []) {
        callName.set(call.id, call.function.name);
        const part = { functionCall: { name: call.function.name, args: safeJSON(call.function.arguments) } };
        // Gemini signs its own function calls and needs the signature back with them.
        if (call.thought_signature) part.thoughtSignature = call.thought_signature;
        parts.push(part);
      }
      push('model', parts);
    } else if (m.role === 'tool') {
      const name = callName.get(m.tool_call_id);
      if (name) push('user', [{ functionResponse: { name, response: safeJSON(m.content) } }]);
    }
  }
  return { systemInstruction, contents };
}

let model = null;

async function getModel() {
  if (model) return model;
  const [{ getAI, getGenerativeModel, GoogleAIBackend, Schema }, { app }] = await Promise.all([import('firebase/ai'), import('../firebase.js')]);
  model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
    model: AI_MODEL,
    tools: [{ functionDeclarations: toolDeclarations(Schema) }],
    generationConfig: { temperature: 0.3 },
  });
  return model;
}

function errorCode(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`;
  if (navigator.onLine === false) return 'app/offline';
  if (/app-?check|attestation|recaptcha/i.test(text)) return 'chat/app-check';
  if (/api-not-enabled|not been used|SERVICE_DISABLED/i.test(text)) return 'chat/not-enabled';
  if (/quota|429|RESOURCE_EXHAUSTED/i.test(text)) return 'chat/rate-limited';
  return 'chat/unavailable';
}

// Streams one reply. Returns { content, toolCalls: [{ id, name, arguments, thoughtSignature }] }.
export async function streamChat({ messages, signal, onText }) {
  let content = '';
  const calls = [];
  try {
    const m = await getModel();
    const { systemInstruction, contents } = toGemini(messages);
    const result = await m.generateContentStream({ contents, systemInstruction }, { signal, timeout: 60000 });
    for await (const chunk of result.stream) {
      for (const part of chunk.candidates?.[0]?.content?.parts || []) {
        if (part.functionCall) {
          calls.push({
            id: `call_${Date.now()}_${calls.length}`,
            name: part.functionCall.name,
            arguments: JSON.stringify(part.functionCall.args || {}),
            thoughtSignature: part.thoughtSignature,
          });
        } else if (part.text && !part.thought) {
          content += part.text;
          onText(content);
        }
      }
    }
  } catch (error) {
    if (signal.aborted) throw new ChatError('chat/stopped');
    console.error(error);
    throw new ChatError(errorCode(error));
  }
  return { content, toolCalls: calls };
}
