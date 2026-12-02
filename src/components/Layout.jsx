import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData, useOnline } from '../lib/data.jsx';
import { useTheme } from '../lib/theme.jsx';
import AssistantMount from '../assistant/index.jsx';
import { Avatar, Icons, Loading, Logo } from './ui.jsx';

// Five tabs on phones. Calendar and Admin are sidebar-only on wide screens; on phones they're
// reached from Home and Me. Chat covers both group rooms and direct messages.
const LINKS = [
  { to: '/', label: 'Home', icon: Icons.home, end: true },
  { to: '/issues', label: 'Issues', icon: Icons.issues },
  { to: '/calendar', label: 'Calendar', icon: Icons.calendar, wideOnly: true },
  { to: '/members', label: 'Members', icon: Icons.members },
  { to: '/chat', label: 'Chat', icon: Icons.chat, also: '/messages' },
  { to: '/me', label: 'Me', icon: Icons.me },
];
const ADMIN_LINK = { to: '/admin', label: 'Admin', icon: Icons.admin, wideOnly: true };

// One <nav>: a bottom bar under 900px, a left sidebar from 900px up.
export default function Layout() {
  const { member, isAdmin } = useAuth();
  const { dark, toggle } = useTheme();
  const links = isAdmin ? [...LINKS, ADMIN_LINK] : LINKS;
  const { loading } = useData();
  const online = useOnline();
  const { pathname } = useLocation();
  const phoneTabs = links.filter((l) => !l.wideOnly).length;

  // Scroll to the top on a new page, but not when a dialog opens over the current one.
  const page = pathname.replace(/\/(tasks\/.*|edit|new)$/, '');
  useEffect(() => {
    // 'instant', so the CSS smooth scrolling for in-page links doesn't animate a page change.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <Logo size={30} />
          Many Hands
        </NavLink>
        <nav aria-label="Main" className="nav-links" style={{ gridTemplateColumns: `repeat(${phoneTabs}, minmax(0, 1fr))` }}>
          {links.map(({ to, label, icon: Icon, end, also, wideOnly }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link${wideOnly ? ' wide-only' : ''}${isActive || (also && pathname.startsWith(also)) ? ' active' : ''}`}
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <button type="button" className="sidebar-theme" role="switch" aria-checked={dark} onClick={toggle}>
          {dark ? <Icons.sun /> : <Icons.moon />}
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        {member && (
          <NavLink to="/me" className="sidebar-me">
            <Avatar id={member.id} name={member.name} size={32} />
            <span>{member.name}</span>
          </NavLink>
        )}
      </aside>
      <main className="content">
        {!online && (
          <div role="status" className="offline-pill">
            <Icons.offline />
            You're offline. What you've already seen is saved on this device.
          </div>
        )}
        {loading ? <Loading /> : <Outlet />}
      </main>
      {!loading && <AssistantMount />}
    </div>
  );
}

// The small centered title bar at the top of each mobile screen.
export function TopBar({ children }) {
  return <header className="topbar">{children}</header>;
}

// Switches between the two halves of the Chat tab.
export function ChatTabs() {
  return (
    <nav className="subtabs" aria-label="Chat">
      <NavLink to="/chat" className="subtab">Group rooms</NavLink>
      <NavLink to="/messages" className="subtab">Direct messages</NavLink>
    </nav>
  );
}
