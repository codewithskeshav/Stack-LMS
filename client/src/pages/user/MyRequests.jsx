import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';

export default function MyRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api('/borrow-requests/mine');
      setRequests(data.requests || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function statusLabel(s) {
    if (s === 'pending') return 'Awaiting librarian';
    if (s === 'waitlist') return 'Waitlisted (FIFO when a copy frees)';
    if (s === 'approved') return 'Approved (on loan)';
    if (s === 'rejected') return 'Rejected';
    return s;
  }

  return (
    <div>
      <h1 className="page-title">My borrow requests</h1>
      <p className="page-sub">
        After you request a title, a librarian approves it and sets your due date.{' '}
        <Link to="/app/books">Back to catalog</Link>
      </p>
      <div className="card">
        {error && <p className="error-msg">{error}</p>}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--muted)' }}>
            <span className="pulse-loader" aria-hidden />
            Loading…
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <strong>{r.book?.title}</strong>
                    </td>
                    <td>{r.requestedAt ? new Date(r.requestedAt).toLocaleString() : '—'}</td>
                    <td>{statusLabel(r.status)}</td>
                    <td style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
                      {r.status === 'rejected' && r.rejectionReason ? r.rejectionReason : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
