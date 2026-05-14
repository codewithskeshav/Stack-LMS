import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api';

export default function ActiveLoans() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sort = searchParams.get('sort') || 'return_first';
  const filterReturn = searchParams.get('filter') === 'return_requested';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [renewExtendById, setRenewExtendById] = useState({});
  const [renewDateById, setRenewDateById] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('sort', sort);
      if (filterReturn) params.set('filter', 'return_requested');
      const data = await api(`/transactions/active?${params.toString()}`);
      setRows(data.transactions || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [sort, filterReturn]);

  useEffect(() => {
    load();
  }, [load]);

  function setSort(next) {
    const p = new URLSearchParams(searchParams);
    p.set('sort', next);
    setSearchParams(p, { replace: true });
  }

  function setFilterReturn(on) {
    const p = new URLSearchParams(searchParams);
    if (on) p.set('filter', 'return_requested');
    else p.delete('filter');
    setSearchParams(p, { replace: true });
  }

  async function confirmReturn(transactionId) {
    setMessage('');
    setError('');
    try {
      const data = await api('/transactions/return', { method: 'POST', body: { transactionId } });
      const fine = data.transaction?.fine ?? 0;
      setMessage(fine > 0 ? `Return confirmed. Fine recorded: $${fine}` : 'Return confirmed.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function approveRenewal(transactionId) {
    setMessage('');
    setError('');
    try {
      const due = renewDateById[transactionId];
      const extendDays = Number(renewExtendById[transactionId] || 14);
      const body = due
        ? { newDueDate: new Date(`${due}T12:00:00`).toISOString() }
        : { extendDays: Number.isFinite(extendDays) && extendDays > 0 ? extendDays : 14 };
      await api(`/transactions/${transactionId}/approve-renewal`, { method: 'POST', body });
      setMessage('Renewal approved.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function rejectRenewal(transactionId) {
    const reason = window.prompt('Optional reason for declining renewal:') || '';
    setMessage('');
    setError('');
    try {
      await api(`/transactions/${transactionId}/reject-renewal`, { method: 'POST', body: { reason } });
      setMessage('Renewal declined.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <h1 className="page-title">Circulation desk</h1>
      <p className="page-sub">
        Members may <strong>request return</strong> in the app when they bring books back. You <strong>confirm return</strong>{' '}
        here to put copies back on shelf and apply fines. You can also confirm without a member request if they returned
        at the desk.
      </p>
      <div className="card card-tight" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Sort:</span>
          <button
            type="button"
            className={sort === 'return_first' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            onClick={() => setSort('return_first')}
          >
            Return requested first
          </button>
          <button
            type="button"
            className={sort === 'due_first' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            onClick={() => setSort('due_first')}
          >
            Due date (soonest)
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.5rem' }}>
            <input type="checkbox" checked={filterReturn} onChange={(e) => setFilterReturn(e.target.checked)} />
            <span style={{ fontSize: '0.9rem' }}>Show only return requests</span>
          </label>
        </div>
      </div>
      <div className="card">
        {message && <p className="success-msg">{message}</p>}
        {error && <p className="error-msg">{error}</p>}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--muted)' }}>
            <span className="pulse-loader" aria-hidden />
            Loading active loans…
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Program</th>
                  <th>Book</th>
                  <th>Due</th>
                  <th>Return</th>
                  <th>Renewal</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <strong>{t.user?.name}</strong>
                      <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>{t.user?.email}</div>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-soft)' }}>{t.user?.program || '—'}</td>
                    <td>{t.book?.title}</td>
                    <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}</td>
                    <td>
                      {t.returnRequestedAt ? (
                        <span className="badge badge-admin" style={{ textTransform: 'none' }}>
                          Member requested
                        </span>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>—</span>
                      )}
                    </td>
                    <td style={{ minWidth: 200 }}>
                      {t.renewalRequestedAt ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <span className="badge badge-user" style={{ textTransform: 'none' }}>
                            Member asked
                          </span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                            <input
                              type="number"
                              min={1}
                              style={{ width: 72 }}
                              placeholder="Days"
                              value={renewExtendById[t._id] ?? ''}
                              onChange={(e) =>
                                setRenewExtendById((prev) => ({ ...prev, [t._id]: e.target.value }))
                              }
                            />
                            <input
                              type="date"
                              value={renewDateById[t._id] || ''}
                              onChange={(e) => setRenewDateById((prev) => ({ ...prev, [t._id]: e.target.value }))}
                            />
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => approveRenewal(t._id)}>
                              Approve
                            </button>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => rejectRenewal(t._id)}>
                              Decline
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>—</span>
                      )}
                    </td>
                    <td style={{ width: 160 }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => confirmReturn(t._id)}>
                        Confirm return
                      </button>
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
