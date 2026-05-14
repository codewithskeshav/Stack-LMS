import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await register({ name, email, password });
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
    }
  }

  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <h1>Become a member</h1>
        <p>Registration is for library members. Library staff use a separate librarian account issued by your library.</p>
      </aside>
      <div className="card" style={{ margin: 0 }}>
        <h2 className="page-title" style={{ fontSize: '1.35rem' }}>
          Create account
        </h2>
        <p className="page-sub" style={{ marginBottom: '1.25rem' }}>
          Already registered?{' '}
          <Link to="/login" style={{ fontWeight: 600 }}>
            Log in
          </Link>
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="reg-name">Full name</label>
            <input id="reg-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </div>
          <div className="form-field">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div className="form-field">
            <label htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.35rem' }}>
            Create member account
          </button>
        </form>
      </div>
    </div>
  );
}
