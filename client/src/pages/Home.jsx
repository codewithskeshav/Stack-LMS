import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <span className="pulse-loader" aria-hidden />
        <p style={{ marginTop: '1rem', color: 'var(--muted)' }}>Loading…</p>
      </div>
    );
  }

  if (user) {
    return null;
  }

  return (
    <section className="hero">
      <div className="hero-grid">
        <div>
          <h1 className="page-title" style={{ fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
            Your campus library, digitized
          </h1>
          <p className="page-sub" style={{ fontSize: '1.05rem' }}>
            Search the catalog, borrow with one click, track due dates, and let librarians manage inventory and returns
            from one calm dashboard.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1.5rem' }}>
            <Link to="/login" className="btn btn-primary">
              Log in
            </Link>
            <Link to="/register" className="btn btn-secondary">
              Become a member
            </Link>
          </div>
        </div>
        <div className="hero-card">
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            <div className="hero-stat">
              <div className="num">01</div>
              <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Browse and search</div>
            </div>
            <div className="hero-stat">
              <div className="num">02</div>
              <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Borrow and renew</div>
            </div>
            <div className="hero-stat">
              <div className="num">03</div>
              <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Smart suggestions</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
