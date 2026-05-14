import express from 'express';
import validator from 'validator';
import User from '../models/User.js';
import { signToken, authenticate } from '../middleware/auth.js';
import { DEFAULT_LIBRARIAN_EMAIL } from '../seedLibrarian.js';

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ error: 'Invalid email' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const seedEmail = String(process.env.SEED_LIBRARIAN_EMAIL || DEFAULT_LIBRARIAN_EMAIL)
      .trim()
      .toLowerCase();
    if (normalizedEmail === seedEmail) {
      return res.status(400).json({
        error: 'This email is reserved for the seeded librarian account. Log in instead.',
      });
    }
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      role: 'user',
    });
    const token = signToken(user._id.toString());
    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentId: user.studentId || '',
        program: user.program || '',
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select(
      '+password'
    );
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = signToken(user._id.toString());
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentId: user.studentId || '',
        program: user.program || '',
      },
    });
  } catch (err) {
    next(err);
  }
});

function publicUser(u) {
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    studentId: u.studentId || '',
    program: u.program || '',
  };
}

router.get('/me', authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (req.body.name != null) {
      const n = String(req.body.name).trim();
      if (!n) return res.status(400).json({ error: 'Name cannot be empty' });
      user.name = n;
    }
    if (req.body.studentId != null && user.role === 'user') {
      user.studentId = String(req.body.studentId).trim().slice(0, 64);
    }
    if (req.body.program != null && user.role === 'user') {
      user.program = String(req.body.program).trim().slice(0, 120);
    }
    await user.save();
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;
