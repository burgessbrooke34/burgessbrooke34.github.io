import { Link } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { TopBar } from '../components/Layout.jsx';
import { IssueCard, MyTaskCard, OpenTaskCard } from '../components/cards.jsx';
import { Icons, firstName } from '../components/ui.jsx';
import { bySoonestDue, isOverdue, parseLocal } from '../lib/dates.js';
import { issueHealth } from '../lib/health.js';
import { ASSISTANT_ENABLED } from '../assistant/config.js';

function timeOfDay(date) {
  const hour = date.getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

const WEEK = 7 * 86400000;
const dueThisWeek = (t, now) => t.dueDate && parseLocal(t.dueDate) - now < WEEK;

// A short list with a "See all" link, so Home stays one screen of what matters.
function Section({ id, title, hint, to, toLabel, children }) {
  return (
    <section aria-labelledby={id} className="home-section">
      <div>
        <div className="home-section-head">
          <h2 id={id} className="home-title">{title}</h2>
          {to && <Link to={to} className="textlink small">{toLabel}<Icons.chevron /></Link>}
        </div>
        {hint && <p className="home-hint">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const { user, member } = useAuth();
  const { issues, tasks } = useData();
  const now = new Date();
  const part = timeOfDay(now);

  const issueTitle = (id) => issues.find((i) => i.id === id)?.title;
  // Skips tasks left behind by a deleted issue, since nobody can open those.
  const open = tasks.filter((t) => t.status === 'todo' && !t.assigneeId && issueTitle(t.issueId)).sort(bySoonestDue);
  const mine = tasks.filter((t) => t.assigneeId === user.uid && t.status !== 'done' && issueTitle(t.issueId)).sort(bySoonestDue);
  const overdue = mine.filter((t) => isOverdue(t)).length;
  const soon = mine.filter((t) => dueThisWeek(t, now)).length;
  // The tile opens the calendar on the day of your most overdue task, or your next due task.
  const tileTask = overdue ? mine.find((t) => isOverdue(t)) : mine.find((t) => dueThisWeek(t, now));
  const tileTo = tileTask ? `/calendar?d=${tileTask.dueDate}` : '/calendar';

  // Issues where most tasks still have nobody, worst first.
  const needHelp = issues
    .filter((i) => i.status !== 'resolved')
    .map((issue) => ({ issue, health: issueHealth(tasks.filter((t) => t.issueId === issue.id)) }))
    .filter(({ health }) => health.label === 'At risk' || health.label === 'Thin')
    .sort((a, b) => b.health.unassigned / b.health.total - a.health.unassigned / a.health.total)
    .slice(0, 3);

  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const askAssistant = () => window.dispatchEvent(new Event('open-assistant'));

  return (
    <>
      <TopBar>{COMMUNITY_NAME}</TopBar>
      <div className="home enter">
        <header className="home-greeting">
          <h1 className="home-hello">Good {part}, {firstName(member.name)}.</h1>
          <p className="home-hint">
            {overdue > 0 ? `${overdue} of your tasks ${overdue === 1 ? 'is' : 'are'} overdue.` : open.length ? 'Here’s what needs you today.' : 'Every open task has someone right now.'}
          </p>
        </header>

        <div className="stat-tiles">
          <button type="button" className="stat-tile" onClick={() => jump('h-mine')}>
            <span className="stat-num">{mine.length}</span>
            <span className="stat-label">Your tasks</span>
          </button>
          <button type="button" className="stat-tile is-accent" onClick={() => jump('h-open')}>
            <span className="stat-num">{open.length}</span>
            <span className="stat-label">Need someone</span>
          </button>
          <Link to={tileTo} state={tileTask ? { taskId: tileTask.id } : undefined} className={`stat-tile${overdue ? ' is-warn' : ''}`}>
            <span className="stat-num">{overdue || soon}</span>
            <span className="stat-label">{overdue ? 'Overdue' : 'Due this week'}</span>
          </Link>
        </div>

        <div className="quick-actions">
          <Link to="/issues/new" className="quick-action"><span className="quick-icon">+</span>New issue</Link>
          <Link to="/issues" className="quick-action"><Icons.issues width="20" height="20" />Browse issues</Link>
          <Link to="/calendar" className="quick-action"><Icons.calendar width="20" height="20" />Calendar</Link>
          {ASSISTANT_ENABLED && (
            <button type="button" className="quick-action" onClick={askAssistant}><Icons.mic width="20" height="20" />Ask or search</button>
          )}
        </div>

        <Section id="h-mine" title="Your tasks" hint={mine.length ? 'Soonest due first.' : null} to="/me" toLabel="See all">
          {mine.length ? (
            <div className="home-list">
              {mine.slice(0, 3).map((task) => <MyTaskCard key={task.id} task={task} />)}
            </div>
          ) : (
            <p className="home-empty">You’re not holding any tasks. Pick one below.</p>
          )}
        </Section>

        <Section id="h-open" title="Needs someone" hint="Take one and it’s yours." to="/open" toLabel="Browse unclaimed tasks">
          {open.length ? (
            <div className="home-list">
              {open.slice(0, 4).map((task) => <OpenTaskCard key={task.id} task={task} issueTitle={issueTitle(task.issueId)} />)}
            </div>
          ) : (
            <p className="home-empty">Nothing is waiting for someone right now.</p>
          )}
        </Section>

        {needHelp.length > 0 && (
          <Section id="h-issues" title="Issues that need help" hint="Most of their tasks have nobody yet." to="/issues" toLabel="All issues">
            <div className="home-list">
              {needHelp.map(({ issue }) => <IssueCard key={issue.id} issue={issue} tinted />)}
            </div>
          </Section>
        )}
      </div>
    </>
  );
}
