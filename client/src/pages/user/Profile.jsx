import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [studentId, setStudentId] = useState(user?.studentId || '');
  const [program, setProgram] = useState(user?.program || '');
  const [transactions, setTransactions] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setStudentId(user?.studentId || '');
    setProgram(user?.program || '');
  }, [user]);

  useEffect(() => {
    (async () => {
      try {
        const data = await api('/transactions/history');
        setTransactions(data.transactions || []);
      } catch {
        setTransactions([]);
      }
    })();
  }, []);

  async function saveProfile(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await updateProfile({ name, studentId, program });
      setMessage('Profile saved.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function requestRenewal(transactionId) {
    setMessage('');
    setError('');
    try {
      await api('/transactions/renewal-request', { method: 'POST', body: { transactionId } });
      setMessage('Renewal request sent.');
      const data = await api('/transactions/history');
      setTransactions(data.transactions || []);
    } catch (err) {
      setError(err.message);
    }
  }

  const active = transactions.filter((t) => t.status === 'active');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="page-title">My profile</h1>
        <p className="page-sub">
          Keep your student ID and program on file so staff can match your account. Your books on loan are listed below.{' '}
          <Link to="/app/history">Full loan history</Link>
        </p>
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 1rem', fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>Account</h2>
        <form onSubmit={saveProfile} style={{ maxWidth: 420 }}>
          <div className="form-field">
            <label htmlFor="pf-name">Name</label>
            <input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="pf-sid">Student / member ID</label>
            <input
              id="pf-sid"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="e.g. roll number"
              maxLength={64}
            />
          </div>
          <div className="form-field">
            <label htmlFor="pf-prog">Program / class (optional)</label>
            <input
              id="pf-prog"
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              placeholder="e.g. CS 2026"
              maxLength={120}
            />
          </div>
          {message && <p className="success-msg">{message}</p>}
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn btn-primary">
            Save profile
          </button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 1rem', fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>My books (on loan)</h2>
        {active.length === 0 ? (
          <p style={{ color: 'var(--muted)', margin: 0 }}>You have nothing checked out right now.</p>
        ) : (
          <ul style={{ margin: 0, paddingLeft: '1.2rem', color: 'var(--text-soft)' }}>
            {active.map((t) => (
              <li key={t._id} style={{ marginBottom: '0.75rem' }}>
                <strong>{t.book?.title}</strong>
                {t.returnRequestedAt ? (
                  <span style={{ color: 'var(--accent)', marginLeft: '0.5rem' }}>(return pending staff)</span>
                ) : null}
                {t.renewalRequestedAt ? (
                  <span style={{ color: 'var(--teal)', marginLeft: '0.5rem' }}>(renewal pending staff)</span>
                ) : null}
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                  Due {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}
                </div>
                {!t.returnRequestedAt && !t.renewalRequestedAt && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ marginTop: '0.35rem' }}
                    onClick={() => requestRenewal(t._id)}
                  >
                    Request renewal
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
