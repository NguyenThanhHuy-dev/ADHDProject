import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useLogout, useMe } from '../../api/hooks';
import ImportBanner from '../ImportBanner';
import TimerEngine from '../TimerEngine';

const tabs = [
  { text: 'Today', path: '/' },
  { text: 'Timer', path: '/pomodoro' },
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

  useEffect(() => {
    const page = [...tabs, ...accountPages].find((p) => p.path === pathname);
    document.title = page ? `${page.text} - ADHD Focus` : 'ADHD Focus';
    return () => {
      document.title = 'ADHD Focus';
    };
  }, [pathname]);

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
            <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="page" id="main" tabIndex={-1}>
        <ImportBanner />
        {children}
      </main>
      <TimerEngine />
    </>
  );
};

export default Layout;
