import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, downloadWithAuth } from '../../api';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [rem, setRem] = useState(null);
  const [error, setError] = useState('');
  const [exportMsg, setExportMsg] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [d, r] = await Promise.all([api('/admin/dashboard'), api('/reminders/admin')]);
        setStats(d.stats);
        setRem(r);
      } catch (e) {
        setError(e.message);
      }
    })();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="page-title">Librarian desk</h1>
        <p className="page-sub">Counts, borrow queue, and in-app reminders for the whole library.</p>
      </div>
      <div className="card">
        {error && <p className="error-msg">{error}</p>}
        {!stats || !rem ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--muted)' }}>
            <span className="pulse-loader" aria-hidden />
            Gathering stats…
          </div>
        ) : (
          <>
            <div className="stat-grid" style={{ marginBottom: '1.5rem' }}>
              {[
                ['Members', stats.users],
                ['Titles', stats.books],
                ['Active loans', stats.activeLoans],
                ['Pending requests', stats.pendingBorrowRequests],
                ['Waitlist', stats.waitlistBorrowRequests ?? 0],
                ['Due soon', stats.dueSoonLoans],
                ['Overdue', stats.overdueLoans],
                ['Low stock', stats.lowStockBooks],
              ].map(([label, val]) => (
                <div key={label} className="stat-tile">
                  <div className="label">{label}</div>
                  <div className="value">{val}</div>
                </div>
              ))}
            </div>
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginTop: 0 }}>
              “Due soon” uses the next {stats.reminderDaysAhead ?? rem.daysAhead} day(s) (see <code>REMINDER_DAYS_AHEAD</code> in server env).
            </p>
            {exportMsg && <p className="success-msg">{exportMsg}</p>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
              <Link to="/admin/requests" className="btn btn-primary">
                Pending requests
              </Link>
              <Link to="/admin/books" className="btn btn-secondary">
                Manage books
              </Link>
              <Link to="/admin/loans" className="btn btn-secondary">
                Active loans
              </Link>
              <Link to="/admin/desk" className="btn btn-secondary">
                Walk-in assign
              </Link>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  setExportMsg('');
                  setError('');
                  try {
                    await downloadWithAuth('/admin/export/transactions.csv', 'transactions.csv');
                    setExportMsg('Export downloaded.');
                  } catch (e) {
                    setError(e.message);
                  }
                }}
              >
                Export loans CSV
              </button>
            </div>
          </>
        )}
      </div>

      {rem && (
        <div className="card">
          <h2 style={{ margin: '0 0 1rem', fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>Reminder lists</h2>
          <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
            <div>
              <strong style={{ color: 'var(--danger)' }}>Overdue ({rem.counts?.overdueLoans ?? 0})</strong>
              <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem', fontSize: '0.9rem', color: 'var(--text-soft)' }}>
                {(rem.overdue || []).slice(0, 8).map((t) => (
                  <li key={t._id}>
                    {t.book?.title} — {t.user?.name} — due {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : ''}
                  </li>
                ))}
              </ul>
              {(rem.overdue || []).length === 0 && <p style={{ color: 'var(--muted)', margin: '0.5rem 0 0' }}>None.</p>}
            </div>
            <div>
              <strong style={{ color: 'var(--accent)' }}>Due soon ({rem.counts?.dueSoonLoans ?? 0})</strong>
              <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem', fontSize: '0.9rem', color: 'var(--text-soft)' }}>
                {(rem.dueSoon || []).slice(0, 8).map((t) => (
                  <li key={t._id}>
                    {t.book?.title} — {t.user?.name} — {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : ''}
                  </li>
                ))}
              </ul>
              {(rem.dueSoon || []).length === 0 && <p style={{ color: 'var(--muted)', margin: '0.5rem 0 0' }}>None.</p>}
            </div>
            <div>
              <strong style={{ color: 'var(--teal)' }}>Borrow queue ({rem.counts?.pendingBorrowRequests ?? 0})</strong>
              <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem', fontSize: '0.9rem', color: 'var(--text-soft)' }}>
                {(rem.pendingBorrowRequests || []).slice(0, 8).map((r) => (
                  <li key={r._id}>
                    {r.book?.title} — {r.user?.name}
                  </li>
                ))}
              </ul>
              {(rem.pendingBorrowRequests || []).length === 0 && <p style={{ color: 'var(--muted)', margin: '0.5rem 0 0' }}>None.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
