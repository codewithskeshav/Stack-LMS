import React, { useEffect, useState } from 'react';
import { api } from '../../api';

const emptyForm = {
  title: '',
  author: '',
  isbn: '',
  category: '',
  totalCopies: 1,
};

export default function BooksManage() {
  const [books, setBooks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setError('');
    try {
      const data = await api('/books');
      setBooks(data.books || []);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function startEdit(b) {
    setEditingId(b._id);
    setForm({
      title: b.title,
      author: b.author,
      isbn: b.isbn,
      category: b.category,
      totalCopies: b.totalCopies,
    });
  }

  async function save(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      if (editingId) {
        await api(`/books/${editingId}`, {
          method: 'PUT',
          body: {
            title: form.title,
            author: form.author,
            isbn: form.isbn,
            category: form.category,
            totalCopies: Number(form.totalCopies),
          },
        });
        setMessage('Book updated.');
      } else {
        await api('/books', {
          method: 'POST',
          body: {
            ...form,
            totalCopies: Number(form.totalCopies),
          },
        });
        setMessage('Book created.');
      }
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this book? Only allowed if nothing is on loan.')) return;
    setError('');
    try {
      await api(`/books/${id}`, { method: 'DELETE' });
      setMessage('Book deleted.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="page-title">{editingId ? 'Edit title' : 'Add a title'}</h1>
        <p className="page-sub">ISBN must be unique. Copies on loan limit how low total stock can go.</p>
      </div>
      <div className="card">
        <form onSubmit={save} style={{ display: 'grid', gap: '0.5rem', maxWidth: 560 }}>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="bk-title">Title</label>
            <input
              id="bk-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="bk-author">Author</label>
            <input
              id="bk-author"
              value={form.author}
              onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
              required
            />
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="bk-isbn">ISBN</label>
            <input id="bk-isbn" value={form.isbn} onChange={(e) => setForm((f) => ({ ...f, isbn: e.target.value }))} required />
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="bk-cat">Category</label>
            <input
              id="bk-cat"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              required
            />
          </div>
          <div className="form-field" style={{ marginBottom: 0 }}>
            <label htmlFor="bk-copies">Total copies</label>
            <input
              id="bk-copies"
              type="number"
              min={0}
              value={form.totalCopies}
              onChange={(e) => setForm((f) => ({ ...f, totalCopies: e.target.value }))}
              required
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
            <button type="submit" className="btn btn-primary">
              {editingId ? 'Save changes' : 'Add to catalog'}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm);
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
        {message && <p className="success-msg">{message}</p>}
        {error && <p className="error-msg">{error}</p>}
      </div>

      <div className="card">
        <h2 style={{ margin: '0 0 1rem', fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>Catalog inventory</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Copies</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b._id}>
                  <td>
                    <strong>{b.title}</strong>{' '}
                    <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>({b.category})</span>
                  </td>
                  <td>
                    <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{b.availableCopies}</span>
                    <span style={{ color: 'var(--muted)' }}> / {b.totalCopies}</span>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(b)}>
                      Edit
                    </button>{' '}
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(b._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
