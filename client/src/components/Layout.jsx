import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="layout-header">
        <div className="layout-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden>
              📚
            </span>
            <span>Stacks LMS</span>
          </Link>
          {user && (
            <nav className="nav-pills" aria-label="Main">
              {user.role === 'admin' ? (
                <>
                  <NavLink to="/admin" className={({ isActive }) => (isActive ? 'active' : '')} end>
                    Dashboard
                  </NavLink>
                  <NavLink to="/admin/books" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Books
                  </NavLink>
                  <NavLink to="/admin/requests" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Requests
                  </NavLink>
                  <NavLink to="/admin/loans" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Loans
                  </NavLink>
                  <NavLink to="/admin/desk" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Walk-in
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/app" className={({ isActive }) => (isActive ? 'active' : '')} end>
                    Home
                  </NavLink>
                  <NavLink to="/app/books" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Catalog
                  </NavLink>
                  <NavLink to="/app/requests" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Requests
                  </NavLink>
                  <NavLink to="/app/history" className={({ isActive }) => (isActive ? 'active' : '')}>
                    My loans
                  </NavLink>
                  <NavLink to="/app/profile" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Profile
                  </NavLink>
                </>
              )}
            </nav>
          )}
          <div className="layout-actions">
            {user ? (
              <>
                <span className={user.role === 'admin' ? 'badge badge-admin' : 'badge badge-user'}>
                  {user.role === 'admin' ? 'Librarian' : 'Member'}
                </span>
                <span style={{ color: 'var(--text-soft)', fontSize: '0.9rem', maxWidth: 140 }} className="truncate">
                  {user.name}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm">
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Join
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="layout-main">
        <div className="shell">
          <Outlet />
        </div>
      </main>
      <footer className="layout-footer">Stacks Library Management — borrow, return, and stay on time.</footer>
    </div>
  );
}
