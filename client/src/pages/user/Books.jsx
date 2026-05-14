import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../../api';
import Recommendations from '../../components/Recommendations';

export default function Books() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [books, setBooks] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const queuedBookIds = useMemo(() => {
    const set = new Set();
    for (const r of myRequests) {
      if ((r.status === 'pending' || r.status === 'waitlist') && r.book?._id) set.add(String(r.book._id));
    }
    return set;
  }, [myRequests]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category.trim()) params.set('category', category.trim());
      const [bookData, reqData] = await Promise.all([
        api(`/books?${params.toString()}`),
        api('/borrow-requests/mine'),
      ]);
      setBooks(bookData.books || []);
      setMyRequests(reqData.requests || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function requestBorrow(bookId) {
    setMessage('');
    setError('');
    try {
      const data = await api('/borrow-requests', { method: 'POST', body: { bookId } });
      if (data.waitlisted) {
        setMessage('Joined the waitlist — you will move to the approval queue when a copy is available.');
      } else {
        setMessage('Request sent — a librarian will review it.');
      }
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="page-title">Catalog</h1>
        <p className="page-sub">
          Request a title when there is shelf stock, or join the <strong>waitlist</strong> when every copy is checked out.
          A librarian approves ready requests and sets your return date — you cannot self-checkout.
        </p>
      </div>
      <div className="card">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="search-bar"
        >
          <div className="grow form-field" style={{ marginBottom: 0, flex: '1 1 200px' }}>
            <label htmlFor="cat-q">Search</label>
            <input
              id="cat-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Title, author, ISBN…"
            />
          </div>
          <div className="form-field" style={{ marginBottom: 0, flex: '0 1 160px' }}>
            <label htmlFor="cat-filter">Category</label>
            <input
              id="cat-filter"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Fiction"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>
        {message && <p className="success-msg">{message}</p>}
        {error && <p className="error-msg">{error}</p>}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--muted)' }}>
            <span className="pulse-loader" aria-hidden />
            Loading titles…
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Author</th>
                  <th>Category</th>
                  <th>On shelf</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {books.map((b) => {
                  const queued = queuedBookIds.has(String(b._id));
                  const canRequest = !queued && (b.availableCopies >= 1 || b.availableCopies === 0);
                  return (
                    <tr key={b._id}>
                      <td>
                        <strong>{b.title}</strong>
                      </td>
                      <td>{b.author}</td>
                      <td>
                        <span style={{ color: 'var(--text-soft)' }}>{b.category}</span>
                      </td>
                      <td>
                        <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{b.availableCopies}</span>
                        <span style={{ color: 'var(--muted)' }}> / {b.totalCopies}</span>
                      </td>
                      <td style={{ width: 160 }}>
                        {queued ? (
                          <span className="badge badge-user" style={{ textTransform: 'none' }}>
                            In queue
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={!canRequest}
                            onClick={() => requestBorrow(b._id)}
                          >
                            {b.availableCopies === 0 ? 'Join waitlist' : 'Request'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Recommendations query={q} />
    </div>
  );
}
