import { lazy, Suspense, useLayoutEffect, useMemo } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from './theme';
import { useMe } from './api/hooks';
import AuthPage from './pages/auth/AuthPage';
import CssBaseline from '@mui/material/CssBaseline';
import useThemeStore from './store/themeStore';

// Pages
const Today = lazy(() => import('./pages/today/Today'));
const TaskList = lazy(() => import('./pages/tasks/TaskList'));
const Insights = lazy(() => import('./pages/insights/Insights'));
const Rewards = lazy(() => import('./pages/rewards/Rewards'));
const Profile = lazy(() => import('./pages/profile/Profile'));
const Settings = lazy(() => import('./pages/settings/Settings'));

// Components
import Layout from './components/layout/Layout';

function App() {
  const darkMode = useThemeStore((state) => state.darkMode);

  const reducedMotion = useThemeStore((state) => state.reducedMotion);
  const theme = useMemo(() => createAppTheme(darkMode, reducedMotion), [darkMode, reducedMotion]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = darkMode ? 'dark' : 'light';
    root.dataset.motion = reducedMotion ? 'reduced' : 'full';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--soft').trim());
  }, [darkMode, reducedMotion]);
  const { data: user, isLoading, isError, refetch, isRefetching } = useMe();

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {isLoading ? (
        <p className="message" role="status">
          Loading
        </p>
      ) : isError ? (
        <main className="message">
          <h1>Can't reach the server</h1>
          <p>Check your connection. You stay signed in; your data is safe on the server.</p>
          <button
            className="button"
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
          >
            Try again
          </button>
        </main>
      ) : !user ? (
        <AuthPage />
      ) : (
        <Layout>
          <Suspense fallback={<p role="status">Loading</p>}>
            <Routes>
              <Route path="/" element={<Today />} />
              {/* Old bookmarks and the "session finished" notification point here. */}
              <Route path="/pomodoro" element={<Navigate to="/" replace />} />
              <Route path="/tasks" element={<TaskList />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/rewards" element={<Rewards />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </Suspense>
        </Layout>
      )}
    </ThemeProvider>
  );
}

export default App;
