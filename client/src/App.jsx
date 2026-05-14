import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import HomeRedirect from './pages/HomeRedirect';
import Login from './pages/Login';
import Register from './pages/Register';
import UserDashboard from './pages/user/UserDashboard';
import Books from './pages/user/Books';
import History from './pages/user/History';
import MyRequests from './pages/user/MyRequests';
import Profile from './pages/user/Profile';
import AdminDashboard from './pages/admin/AdminDashboard';
import BooksManage from './pages/admin/BooksManage';
import ActiveLoans from './pages/admin/ActiveLoans';
import PendingRequests from './pages/admin/PendingRequests';
import DeskAssign from './pages/admin/DeskAssign';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/app"
            element={
              <ProtectedRoute role="user">
                <UserDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/books"
            element={
              <ProtectedRoute role="user">
                <Books />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/history"
            element={
              <ProtectedRoute role="user">
                <History />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/requests"
            element={
              <ProtectedRoute role="user">
                <MyRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/profile"
            element={
              <ProtectedRoute role="user">
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute role="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/books"
            element={
              <ProtectedRoute role="admin">
                <BooksManage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/loans"
            element={
              <ProtectedRoute role="admin">
                <ActiveLoans />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/requests"
            element={
              <ProtectedRoute role="admin">
                <PendingRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/desk"
            element={
              <ProtectedRoute role="admin">
                <DeskAssign />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
