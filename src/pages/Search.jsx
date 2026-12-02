import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { APP_CHECK_SITE_KEY } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData, useOnline } from '../lib/data.jsx';
import { todayISO } from '../lib/dates.js';
import { aiErrorMessage, aiSearch } from '../lib/ai-search.js';
import { TopBar } from '../components/Layout.jsx';
import { IssueCard, MyTaskCard, OpenTaskCard } from '../components/cards.jsx';
import { MicButton } from '../components/MicButton.jsx';
import { Avatar, ErrorNote, Icons } from '../components/ui.jsx';

const EXAMPLES = [
  'Tasks that still need someone this week',
  'What is on my plate?',
  'Anything to do with the garden',
  'Overdue tasks',
  'Who is busiest right now?',
];

export default function Search() {
  const { user } = useAuth();
  const { members, issues, tasks, nameOf } = useData();
  const online = useOnline();
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const latest = useRef(0);
  const enabled = Boolean(APP_CHECK_SITE_KEY);

  const run = async (q) => {
    const text = q.trim();
    if (!text || busy) return;
    const mine = ++latest.current;
    setQuestion(text);
    setAsked(text);
    setBusy(true);
    setError(null);
    try {
      const found = await aiSearch(text, { members, issues, tasks, meId: user.uid, today: todayISO() });
      if (mine === latest.current) setResult(found);
    } catch (e) {
      console.error(e);
      if (mine === latest.current) {
        setResult(null);
        setError(aiErrorMessage(e));
      }
    } finally {
      if (mine === latest.current) setBusy(false);
    }
  };

  const issueTitle = (id) => issues.find((i) => i.id === id)?.title;
  const count = result ? result.issues.length + result.tasks.length + result.members.length : 0;

  return (
    <>
      <TopBar>Search</TopBar>
      <section className="hero enter">
        <p className="eyebrow">AI search</p>
        <h1 className="display">Ask anything.</h1>
        <p className="lede">Search issues, tasks and members in your own words. Type or tap the mic and speak.</p>
      </section>

      <section className="band band-tight">
        <div className="band-inner">
          {!enabled ? (
            <p className="empty">AI search isn't set up yet. Add the App Check site key in <code>src/firebase.config.js</code>.</p>
          ) : (
            <>
              <form className="ai-search-form" role="search" onSubmit={(e) => { e.preventDefault(); run(question); }}>
                <label className="sr-only" htmlFor="ai-search">Ask AI search</label>
                <input
                  id="ai-search"
                  className="field"
                  type="search"
                  autoComplete="off"
                  maxLength={300}
                  placeholder="e.g. unclaimed tasks due this week"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                />
                <MicButton onText={run} label="Speak your search" />
                <button type="submit" className="pill" disabled={busy || !online || !question.trim()}>
                  {busy ? 'Searching…' : 'Search'}
                </button>
              </form>
              {!result && !busy && (
                <div className="ai-examples" aria-label="Example searches">
                  {EXAMPLES.map((ex) => (
                    <button key={ex} type="button" className="ai-chip" onClick={() => run(ex)} disabled={!online}>{ex}</button>
                  ))}
                </div>
              )}
              {!online && <p className="muted-sm ai-note">You're offline. AI search needs an internet connection.</p>}
              <ErrorNote>{error}</ErrorNote>
            </>
          )}
        </div>
      </section>

      {busy && <p className="center-text muted" role="status">Searching for “{asked}”…</p>}

      {result && !busy && (
        <section className="band ai-results" aria-labelledby="h-ai">
          <div className="band-inner">
            <h2 id="h-ai" className="sr-only">Results for {asked}</h2>
            <p className="ai-answer" aria-live="polite"><Icons.sparkle width={18} height={18} /> {result.answer || (count ? 'Here is what I found.' : 'Nothing matched that search.')}</p>

            {result.tasks.length > 0 && (
              <>
                <h2 className="headline">Tasks</h2>
                <div className="grid grid-tasks">
                  {result.tasks.map((task) =>
                    task.assigneeId ? (
                      <div key={task.id} className="stack-xs">
                        <MyTaskCard task={task} />
                        <span className="muted-sm">{task.assigneeId === user.uid ? 'You' : nameOf(task.assigneeId)}</span>
                      </div>
                    ) : (
                      <OpenTaskCard key={task.id} task={task} issueTitle={issueTitle(task.issueId)} />
                    ),
                  )}
                </div>
              </>
            )}

            {result.issues.length > 0 && (
              <>
                <h2 className="headline">Issues</h2>
                <div className="grid grid-issues">
                  {result.issues.map((issue) => <IssueCard key={issue.id} issue={issue} />)}
                </div>
              </>
            )}

            {result.members.length > 0 && (
              <>
                <h2 className="headline">Members</h2>
                <ul className="grid grid-members">
                  {result.members.map((m) => (
                    <li key={m.id}>
                      <Link to={m.id === user.uid ? '/me' : `/members/${m.id}`} className="card member-card">
                        <Avatar id={m.id} name={m.name} size={52} />
                        <h2>{m.name}</h2>
                        <span className="muted wrap">{m.email}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <p className="muted-sm ai-note">AI answers can be wrong. Open a result to check the details.</p>
          </div>
        </section>
      )}
    </>
  );
}
