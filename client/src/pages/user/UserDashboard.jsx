import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import Recommendations from '../../components/Recommendations';

export default function UserDashboard() {
  const [active, setActive] = useState([]);
  const [reminders, setReminders] = useState({ overdue: [], dueSoon: [], daysAhead: 3 });
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [hist, rem] = await Promise.all([api('/transactions/history'), api('/reminders/me')]);
        const open = (hist.transactions || []).filter((t) => t.status === 'active');
        setActive(open);
        setReminders({
          overdue: rem.overdue || [],
          dueSoon: rem.dueSoon || [],
          daysAhead: rem.daysAhead ?? 3,
        });
      } catch (e) {
        setError(e.message);
      }
    })();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="page-title">Member home</h1>
        <p className="page-sub">Reminders, active loans, and suggestions in one place.</p>
      </div>

      {(reminders.overdue.length > 0 || reminders.dueSoon.length > 0) && (
        <div className="card" style={{ borderColor: 'rgba(248, 113, 113, 0.35)' }}>
          <h2 style={{ margin: '0 0 0.75rem', fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>Reminders</h2>
          {reminders.overdue.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <strong style={{ color: 'var(--danger)' }}>Overdue</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem', color: 'var(--text-soft)' }}>
                {reminders.overdue.map((t) => (
                  <li key={t._id}>
                    {t.book?.title} — was due {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {reminders.dueSoon.length > 0 && (
            <div>
              <strong style={{ color: 'var(--accent)' }}>Due within {reminders.daysAhead} days</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem', color: 'var(--text-soft)' }}>
                {reminders.dueSoon.map((t) => (
                  <li key={t._id}>
                    {t.book?.title} — due {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Link to="/app/history" className="btn btn-secondary btn-sm" style={{ marginTop: '1rem' }}>
            Go to my loans
          </Link>
        </div>
      )}

      <div className="card">
        {error && <p className="error-msg">{error}</p>}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>Active loans ({active.length})</h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/app/books" className="btn btn-primary btn-sm">
              Catalog
            </Link>
            <Link to="/app/requests" className="btn btn-secondary btn-sm">
              My requests
            </Link>
          </div>
        </div>
        {active.length === 0 ? (
          <p style={{ color: 'var(--muted)', margin: 0 }}>Nothing checked out yet — request from the catalog after approval.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Assigned</th>
                  <th>Return by</th>
                </tr>
              </thead>
              <tbody>
                {active.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <strong>{t.book?.title}</strong>
                    </td>
                    <td>{t.issueDate ? new Date(t.issueDate).toLocaleDateString() : '—'}</td>
                    <td>
                      {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                      {t.returnRequestedAt && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--accent)', marginTop: '0.2rem' }}>
                          Return submitted
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Recommendations />
    </div>
  );
}
