import { useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useLogout, useMe } from '../../api/hooks';
import ImportBanner from '../ImportBanner';
import TimerEngine from '../TimerEngine';
import Toast from '../Toast';
import { closeToast } from '../../store/toastStore';
import TimerStatus from './TimerStatus';

const tabs = [
  { text: 'Today', path: '/' },
  { text: 'Tasks', path: '/tasks' },
  { text: 'Insights', path: '/insights' },
  { text: 'Rewards', path: '/rewards' },
];
const accountPages = [
  { text: 'Profile', path: '/profile' },
  { text: 'Settings', path: '/settings' },
];

const Layout = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  const { data: user } = useMe();
  const logout = useLogout();
  const menu = useRef<HTMLDivElement>(null);
  const closeMenu = () => menu.current?.hidePopover?.();

  const page = [...tabs, ...accountPages].find((p) => p.path === pathname);

  const signOut = async () => {
    // Send what still waits for an undo while the session is valid.
    await closeToast();
    logout.mutate();
  };

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <span className="brand">ADHD Focus</span>
        <nav className="tabs" aria-label="Main navigation">
          {tabs.map(({ text, path }) => (
            <NavLink key={path} to={path} end>
              {text}
            </NavLink>
          ))}
        </nav>
        <TimerStatus page={page?.text} onToday={pathname === '/'} />
        <div className="account">
          {/* React 18 does not know `popoverTarget`; the lowercase attribute passes straight through. */}
          <button type="button" {...{ popovertarget: 'account-menu' }}>
            <span className="name">{user?.displayName}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 10l5 5 5-5" />
            </svg>
          </button>
          <div className="menu" id="account-menu" popover="auto" ref={menu}>
            <p>{user?.email}</p>
            {accountPages.map(({ text, path }) => (
              <Link key={path} to={path} onClick={closeMenu}>
                {text}
              </Link>
            ))}
            <button type="button" onClick={signOut} disabled={logout.isPending}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="page" id="main" tabIndex={-1}>
        <ImportBanner />
        {children}
      </main>
      <Toast />
      <TimerEngine />
    </>
  );
};

export default Layout;
