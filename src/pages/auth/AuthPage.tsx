import { useState, type FormEvent } from 'react';
import { useLogin, useRegister } from '../../api/hooks';

type Mode = 'login' | 'register';

const AuthPage = () => {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const login = useLogin();
  const register = useRegister();
  const isLogin = mode === 'login';
  const active = isLogin ? login : register;
  const title = isLogin ? 'Sign in' : 'Create account';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (isLogin) login.mutate({ email, password });
    else register.mutate({ email, password, displayName: displayName || undefined });
  };

  const switchMode = () => {
    setMode(isLogin ? 'register' : 'login');
    login.reset();
    register.reset();
  };

  return (
    <main className="auth">
      <div className="auth-field">
        <p>ADHD Focus</p>
        <div>
          <span aria-hidden="true">25:00</span>
          <p>Pick one task, start the timer, and take a break when it ends.</p>
        </div>
      </div>
      <form onSubmit={submit}>
        <h1>{title}</h1>
        {!isLogin && (
          <label className="field">
            Display name
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              autoComplete="nickname"
            />
          </label>
        )}
        <label className="field">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <label className="field">
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={isLogin ? undefined : 8}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
          />
          {!isLogin && <small>At least 8 characters</small>}
        </label>
        {active.isError && (
          <p className="error" role="alert">
            {active.error.message}
          </p>
        )}
        <button className="button" type="submit" disabled={active.isPending}>
          {title}
        </button>
        <p className="switch">
          {isLogin ? 'New here?' : 'Already have an account?'}{' '}
          <button className="link" type="button" onClick={switchMode}>
            {isLogin ? 'Create account' : 'Sign in'}
          </button>
        </p>
      </form>
    </main>
  );
};

export default AuthPage;
