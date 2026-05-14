import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const u = await login(email, password);
      navigate(from || (u.role === 'admin' ? '/admin' : '/app'), { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    }
  }

  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <h1>Welcome back</h1>
        <p>Members use the catalog and loans; librarians manage circulation. Sign in with the email and password for your account.</p>
      </aside>
      <div className="card" style={{ margin: 0 }}>
        <h2 className="page-title" style={{ fontSize: '1.35rem' }}>
          Log in
        </h2>
        <p className="page-sub" style={{ marginBottom: '1.25rem' }}>
          New here?{' '}
          <Link to="/register" style={{ fontWeight: 600 }}>
            Create a member account
          </Link>
          .
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.35rem' }}>
            Continue
          </button>
        </form>
      </div>
    </div>
  );
}
