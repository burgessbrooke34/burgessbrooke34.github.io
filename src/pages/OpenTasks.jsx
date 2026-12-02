import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../lib/data.jsx';
import { TopBar } from '../components/Layout.jsx';
import { OpenTaskCard } from '../components/cards.jsx';
import { HealthBadge } from '../components/ui.jsx';
import { Dictate } from '../components/MicButton.jsx';
import { bySoonestDue } from '../lib/dates.js';

// Every task nobody has taken yet, soonest due first, with a search box.
export default function OpenTasks() {
  const { issues, tasks } = useData();
  const [search, setSearch] = useState('');
  const issueTitle = (id) => issues.find((i) => i.id === id)?.title;

  // Skips tasks left behind by a deleted issue, since nobody can open those.
  const open = tasks.filter((t) => t.status === 'todo' && !t.assigneeId && issueTitle(t.issueId)).sort(bySoonestDue);
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = words.length
    ? open.filter((t) => {
        const text = `${t.title} ${t.description || ''} ${issueTitle(t.issueId)}`.toLowerCase();
        return words.every((w) => text.includes(w));
      })
    : open;

  return (
    <>
      <TopBar><Link to="/" className="topbar-back">‹ Home</Link>Unclaimed tasks</TopBar>
      <section className="hero enter">
        <HealthBadge label="Unclaimed" />
        <h1 className="display">Unclaimed tasks.</h1>
        <p className="lede">
          {open.length ? `${open.length} ${open.length === 1 ? 'task needs' : 'tasks need'} someone. Take one and it’s yours.` : 'Every task has someone right now.'}
        </p>
      </section>
      <section className="band band-alt band-fill" aria-label="Unclaimed tasks">
        <div className="band-inner">
          {open.length > 0 && (
            <div className="list-tools" role="search">
              <label className="sr-only" htmlFor="open-search">Search unclaimed tasks</label>
              <Dictate setValue={setSearch}>
                <input
                  id="open-search"
                  type="search"
                  className="field"
                  placeholder="Search by task or issue"
                  autoComplete="off"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </Dictate>
              <p className="muted-sm" aria-live="polite">
                {words.length ? `Showing ${shown.length} of ${open.length}` : `${open.length} unclaimed, soonest due first`}
              </p>
            </div>
          )}
          {shown.length ? (
            <div className="grid grid-tasks">
              {shown.map((task) => <OpenTaskCard key={task.id} task={task} issueTitle={issueTitle(task.issueId)} />)}
            </div>
          ) : (
            <p className="empty">{open.length ? 'No unclaimed tasks match that search.' : 'Nothing is waiting for someone right now.'}</p>
          )}
        </div>
      </section>
    </>
  );
}
