import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';

export default function DeskAssign() {
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [books, setBooks] = useState([]);
  const [bookFilter, setBookFilter] = useState('');
  const [bookId, setBookId] = useState('');
  const [loanDays, setLoanDays] = useState(14);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      setLoadingBooks(true);
      try {
        const data = await api('/books');
        setBooks(data.books || []);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoadingBooks(false);
      }
    })();
  }, []);

  const filteredBooks = useMemo(() => {
    const t = bookFilter.trim().toLowerCase();
    if (!t) return books;
    return books.filter(
      (b) =>
        String(b.title).toLowerCase().includes(t) ||
        String(b.author || '').toLowerCase().includes(t) ||
        String(b.isbn || '').toLowerCase().includes(t)
    );
  }, [books, bookFilter]);

  async function searchMembers(e) {
    e?.preventDefault();
    setMessage('');
    setError('');
    setMembers([]);
    setSelectedId('');
    const q = query.trim();
    if (q.length < 2) {
      setError('Type at least 2 letters of the name or roll number.');
      return;
    }
    setLoadingMembers(true);
    try {
      const params = new URLSearchParams({ q });
      const data = await api(`/admin/members/search?${params.toString()}`);
      setMembers(data.members || []);
      if (!data.members?.length) {
        setMessage('No members matched. Check spelling or ask them to update roll / name on Profile.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMembers(false);
    }
  }

  async function assignBook(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    if (!selectedId) {
      setError('Select a member from the search results.');
      return;
    }
    if (!bookId) {
      setError('Choose a book.');
      return;
    }
    setAssigning(true);
    try {
      const days = Number(loanDays) || 14;
      await api('/transactions/issue', {
        method: 'POST',
        body: {
          userId: selectedId,
          bookId,
          loanDays: days,
          walkIn: true,
        },
      });
      setMessage('Book checked out to this member. They will see it under My loans.');
      setBookId('');
      setQuery('');
      setMembers([]);
      setSelectedId('');
      const data = await api('/books');
      setBooks(data.books || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setAssigning(false);
    }
  }

  const selectedMember = members.find((m) => String(m._id) === String(selectedId));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="page-title">Walk-in desk</h1>
        <p className="page-sub">
          When a student comes to the library in person, search by <strong>name</strong> or <strong>roll / student ID</strong>,
          pick the right account, then assign a copy — same as desk checkout (no app borrow request needed).{' '}
          <Link to="/admin/loans">Active loans</Link>
        </p>
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 1rem', fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>1. Find member</h2>
        <form onSubmit={searchMembers} className="search-bar" style={{ marginBottom: '1rem' }}>
          <div className="grow form-field" style={{ marginBottom: 0, flex: '1 1 220px' }}>
            <label htmlFor="desk-q">Name or roll number</label>
            <input
              id="desk-q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Priya or CS24001"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loadingMembers}>
            {loadingMembers ? 'Searching…' : 'Search'}
          </button>
        </form>
        {members.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Select one:</span>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 220, overflow: 'auto' }}>
              {members.map((m) => (
                <li key={m._id} style={{ marginBottom: '0.35rem' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      cursor: 'pointer',
                      padding: '0.5rem 0.65rem',
                      borderRadius: 8,
                      border: selectedId === String(m._id) ? '2px solid var(--accent)' : '1px solid var(--border)',
                      background: selectedId === String(m._id) ? 'rgba(99, 102, 241, 0.08)' : 'transparent',
                    }}
                  >
                    <input
                      type="radio"
                      name="member"
                      checked={selectedId === String(m._id)}
                      onChange={() => setSelectedId(String(m._id))}
                    />
                    <span>
                      <strong>{m.name}</strong>
                      <span style={{ color: 'var(--muted)', fontSize: '0.85rem', marginLeft: '0.35rem' }}>
                        Roll: {m.studentId?.trim() ? m.studentId : '—'}
                      </span>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-soft)' }}>{m.email}</div>
                      {m.program ? (
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{m.program}</div>
                      ) : null}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 1rem', fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>2. Assign book</h2>
        <form onSubmit={assignBook}>
          <div className="form-field">
            <label htmlFor="desk-book-filter">Filter catalog (optional)</label>
            <input
              id="desk-book-filter"
              value={bookFilter}
              onChange={(e) => setBookFilter(e.target.value)}
              placeholder="Title, author, ISBN…"
              disabled={loadingBooks}
            />
          </div>
          <div className="form-field">
            <label htmlFor="desk-book">Book</label>
            <select
              id="desk-book"
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              required
              disabled={loadingBooks}
            >
              <option value="">— Select title —</option>
              {filteredBooks.map((b) => (
                <option key={b._id} value={b._id} disabled={b.availableCopies < 1}>
                  {b.title} — {b.author} (on shelf: {b.availableCopies})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field" style={{ maxWidth: 160 }}>
            <label htmlFor="desk-days">Loan days</label>
            <input
              id="desk-days"
              type="number"
              min={1}
              value={loanDays}
              onChange={(e) => setLoanDays(e.target.value)}
            />
          </div>
          {selectedMember && (
            <p style={{ color: 'var(--text-soft)', fontSize: '0.9rem', marginTop: 0 }}>
              Assigning to: <strong>{selectedMember.name}</strong>
              {selectedMember.studentId?.trim() ? ` (roll ${selectedMember.studentId})` : ''}
            </p>
          )}
          {message && <p className="success-msg">{message}</p>}
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={assigning || !selectedId}>
            {assigning ? 'Assigning…' : 'Check out at desk'}
          </button>
        </form>
      </div>
    </div>
  );
}
