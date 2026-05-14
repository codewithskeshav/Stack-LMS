import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function getToken(req) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) return null;
  return h.slice(7);
}

export async function authenticate(req, res, next) {
  try {
    const token = getToken(req);
    if (!token) {
      const err = new Error('Authentication required');
      err.status = 401;
      throw err;
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      const err = new Error('JWT_SECRET is not configured');
      err.status = 500;
      throw err;
    }
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.sub).select('-password');
    if (!user) {
      const err = new Error('User not found');
      err.status = 401;
      throw err;
    }
    req.user = user;
    next();
  } catch (e) {
    if (e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    const status = e.status || 500;
    return res.status(status).json({ error: e.message });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

export function signToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ sub: userId }, secret, { expiresIn });
}
