import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';

function loanStatus(t) {
  if (t.status === 'returned') return 'Returned';
  if (t.returnRequestedAt) return 'Return pending staff';
  if (t.renewalRequestedAt) return 'Renewal pending staff';
  return 'On loan';
}

export default function History() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await api('/transactions/history');
      setTransactions(data.transactions || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function requestReturn(transactionId) {
    setMessage('');
    setError('');
    try {
      await api('/transactions/return-request', { method: 'POST', body: { transactionId } });
      setMessage('Return submitted — a librarian will confirm when the book is checked in.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function requestRenewal(transactionId) {
    setMessage('');
    setError('');
    try {
      await api('/transactions/renewal-request', { method: 'POST', body: { transactionId } });
      setMessage('Renewal request sent — a librarian will update your due date.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">My loans</h1>
      <p className="page-sub">
        Submit a return when you bring the book back; staff confirms and applies any fine. You can request a{' '}
        <strong>renewal</strong> before a return is pending.{' '}
        <Link to="/app/requests" style={{ fontWeight: 600 }}>
          Borrow requests
        </Link>{' '}
        ·{' '}
        <Link to="/app/profile" style={{ fontWeight: 600 }}>
          Profile
        </Link>
      </p>
      <div className="card">
        {message && <p className="success-msg">{message}</p>}
        {error && <p className="error-msg">{error}</p>}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--muted)' }}>
            <span className="pulse-loader" aria-hidden />
            Loading your loans…
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Issued</th>
                  <th>Due</th>
                  <th>Returned</th>
                  <th>Fine</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <strong>{t.book?.title}</strong>
                    </td>
                    <td>{t.issueDate ? new Date(t.issueDate).toLocaleDateString() : '—'}</td>
                    <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}</td>
                    <td>{t.returnDate ? new Date(t.returnDate).toLocaleDateString() : '—'}</td>
                    <td>{t.fine != null ? `$${t.fine}` : '—'}</td>
                    <td style={{ color: t.status === 'active' ? 'var(--accent)' : 'var(--muted)' }}>{loanStatus(t)}</td>
                    <td style={{ width: 220 }}>
                      {t.status === 'active' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
                          {!t.returnRequestedAt && !t.renewalRequestedAt && (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => requestRenewal(t._id)}>
                              Request renewal
                            </button>
                          )}
                          {t.renewalRequestedAt && (
                            <span className="badge badge-user" style={{ textTransform: 'none' }}>
                              Renewal with staff
                            </span>
                          )}
                          {!t.returnRequestedAt && (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => requestReturn(t._id)}>
                              Request return
                            </button>
                          )}
                          {t.returnRequestedAt && (
                            <span className="badge badge-user" style={{ textTransform: 'none' }}>
                              Awaiting staff return
                            </span>
                          )}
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
    </div>
  );
}
