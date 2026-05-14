import React, { useEffect, useState } from 'react';
import { api } from '../api';

export default function Recommendations({ query = '' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const qs = query ? `?q=${encodeURIComponent(query)}` : '';
        const data = await api(`/recommendations${qs}`);
        if (!cancelled) setItems(data.recommendations || []);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query]);

  if (loading) {
    return (
      <div className="card">
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>Picks for you</h2>
        <p style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span className="pulse-loader" aria-hidden />
          Scoring titles…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>Picks for you</h2>
        <p className="error-msg">{error}</p>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="card">
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>Picks for you</h2>
        <p style={{ color: 'var(--muted)', marginBottom: 0 }}>
          No suggestions yet — search the catalog or return a few books so we learn your taste.
        </p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>Picks for you</h2>
      <p style={{ color: 'var(--muted)', marginTop: '0.35rem' }}>
        Blended from your history, what others borrow, shelf availability{query ? ', and words in your search' : ''}.
      </p>
      <ul className="rec-list">
        {items.map((b) => (
          <li key={b._id} className="rec-item">
            <div className="rec-score" title="Recommendation score">
              {b.recommendationScore}
            </div>
            <div>
              <strong>{b.title}</strong>
              <div className="rec-meta">
                {b.author} · {b.category} ·{' '}
                <span style={{ color: b.availableCopies > 0 ? 'var(--success)' : 'var(--danger)' }}>
                  {b.availableCopies} available
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
