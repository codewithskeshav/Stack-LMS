import React, { useEffect, useState } from 'react';
import { api } from '../../api';

export default function PendingRequests() {
  const [pending, setPending] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loanDays, setLoanDays] = useState(14);
  const [dueDate, setDueDate] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api('/borrow-requests/pending');
      setPending(data.pending || []);
      setWaitlist(data.waitlist || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function approve(id) {
    setMessage('');
    setError('');
    try {
      const body = dueDate
        ? { dueDate: new Date(`${dueDate}T12:00:00`).toISOString() }
        : { loanDays: Number(loanDays) || 14 };
      await api(`/borrow-requests/${id}/approve`, { method: 'POST', body });
      setMessage('Request approved — loan created.');
      setDueDate('');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function reject(id) {
    const reason = window.prompt('Optional reason for rejection:') || '';
    setMessage('');
    setError('');
    try {
      await api(`/borrow-requests/${id}/reject`, { method: 'POST', body: { reason } });
      setMessage('Request rejected.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  function renderRow(r, { showApprove }) {
    return (
      <tr key={r._id}>
        <td>
          <strong>{r.user?.name}</strong>
          <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>{r.user?.email}</div>
          {r.user?.program ? (
            <div style={{ color: 'var(--text-soft)', fontSize: '0.78rem' }}>{r.user.program}</div>
          ) : null}
        </td>
        <td>{r.book?.title}</td>
        <td>{r.requestedAt ? new Date(r.requestedAt).toLocaleString() : '—'}</td>
        <td style={{ whiteSpace: 'nowrap' }}>
          {showApprove ? (
            <>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => approve(r._id)}>
                Approve
              </button>{' '}
              <button type="button" className="btn btn-danger btn-sm" onClick={() => reject(r._id)}>
                Reject
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => reject(r._id)}>
              Remove from queue
            </button>
          )}
        </td>
      </tr>
    );
  }

  return (
    <div>
      <h1 className="page-title">Pending borrow requests</h1>
      <p className="page-sub">
        Approve to check out a copy (inventory updates then). <strong>Waitlist</strong> entries become ready to approve
        automatically when a copy is returned or stock increases. Set loan length or an explicit return date for approvals
        below.
      </p>
      <div className="card card-tight" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end' }}>
          <div className="form-field" style={{ marginBottom: 0, width: 140 }}>
            <label htmlFor="loan-days">Loan days (if no date)</label>
            <input
              id="loan-days"
              type="number"
              min={1}
              value={loanDays}
              onChange={(e) => setLoanDays(e.target.value)}
            />
          </div>
          <div className="form-field" style={{ marginBottom: 0, minWidth: 200 }}>
            <label htmlFor="due-override">Or due date (optional)</label>
            <input id="due-override" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        </div>
      </div>
      <div className="card">
        {message && <p className="success-msg">{message}</p>}
        {error && <p className="error-msg">{error}</p>}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--muted)' }}>
            <span className="pulse-loader" aria-hidden />
            Loading queue…
          </div>
        ) : (
          <>
            <h2 style={{ margin: '0 0 0.75rem', fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>
              Ready to fulfill ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <p style={{ color: 'var(--muted)', margin: '0 0 1.25rem' }}>No pending requests.</p>
            ) : (
              <div className="table-wrap" style={{ marginBottom: '1.5rem' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Book</th>
                      <th>Requested</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>{pending.map((r) => renderRow(r, { showApprove: true }))}</tbody>
                </table>
              </div>
            )}

            <h2 style={{ margin: '0 0 0.75rem', fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>
              Waitlist (no copy on shelf) ({waitlist.length})
            </h2>
            {waitlist.length === 0 ? (
              <p style={{ color: 'var(--muted)', margin: 0 }}>No waitlisted requests.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Book</th>
                      <th>Requested</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>{waitlist.map((r) => renderRow(r, { showApprove: false }))}</tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
