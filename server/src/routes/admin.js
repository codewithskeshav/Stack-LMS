import express from 'express';
import User from '../models/User.js';
import Book from '../models/Book.js';
import Transaction from '../models/Transaction.js';
import BorrowRequest from '../models/BorrowRequest.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { dueSoonUpperBound, getReminderDaysAhead, startOfToday } from '../utils/reminders.js';

const router = express.Router();

router.use(authenticate, requireAdmin);

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** GET /members/search?q= — find members by name, roll (studentId), or email (min 2 chars) */
router.get('/members/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.status(400).json({ error: 'Enter at least 2 characters (name or roll / student ID)' });
    }
    const rx = new RegExp(escapeRegex(q), 'i');
    const members = await User.find({
      role: 'user',
      $or: [{ name: rx }, { studentId: rx }, { email: rx }],
    })
      .select('name email studentId program')
      .sort({ name: 1 })
      .limit(30)
      .lean();
    res.json({ members });
  } catch (err) {
    next(err);
  }
});

function escapeCsvCell(val) {
  if (val == null || val === '') return '';
  const s = String(val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** GET /export/transactions.csv — optional query from, to (ISO dates); default last 90 days */
router.get('/export/transactions.csv', async (req, res, next) => {
  try {
    const now = new Date();
    let from = req.query.from ? new Date(String(req.query.from)) : new Date(now);
    if (!req.query.from) {
      from.setDate(from.getDate() - 90);
    }
    from.setHours(0, 0, 0, 0);
    let to = req.query.to ? new Date(String(req.query.to)) : new Date(now);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return res.status(400).json({ error: 'Invalid from or to date' });
    }
    to.setHours(23, 59, 59, 999);

    const rows = await Transaction.find({
      issueDate: { $gte: from, $lte: to },
    })
      .populate('user', 'email studentId program')
      .populate('book', 'title')
      .sort({ issueDate: -1 })
      .lean();

    const header = [
      'loan_id',
      'user_email',
      'studentId',
      'program',
      'book_title',
      'issueDate',
      'dueDate',
      'returnDate',
      'fine',
      'status',
      'returnRequestedAt',
      'renewalRequestedAt',
    ].join(',');

    const lines = [header];
    for (const t of rows) {
      lines.push(
        [
          escapeCsvCell(t._id),
          escapeCsvCell(t.user?.email),
          escapeCsvCell(t.user?.studentId),
          escapeCsvCell(t.user?.program),
          escapeCsvCell(t.book?.title),
          escapeCsvCell(t.issueDate?.toISOString?.() ?? t.issueDate),
          escapeCsvCell(t.dueDate?.toISOString?.() ?? t.dueDate),
          escapeCsvCell(t.returnDate?.toISOString?.() ?? t.returnDate),
          escapeCsvCell(t.fine),
          escapeCsvCell(t.status),
          escapeCsvCell(t.returnRequestedAt?.toISOString?.() ?? t.returnRequestedAt),
          escapeCsvCell(t.renewalRequestedAt?.toISOString?.() ?? t.renewalRequestedAt),
        ].join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

router.get('/dashboard', async (_req, res, next) => {
  try {
    const soonEnd = dueSoonUpperBound(getReminderDaysAhead());
    const dayStart = startOfToday();

    const [
      userCount,
      bookCount,
      activeLoans,
      overdue,
      pendingBorrowRequests,
      waitlistBorrowRequests,
      dueSoonLoans,
      lowStock,
    ] = await Promise.all([
      User.countDocuments(),
      Book.countDocuments(),
      Transaction.countDocuments({ status: 'active' }),
      Transaction.countDocuments({
        status: 'active',
        dueDate: { $lt: dayStart },
      }),
      BorrowRequest.countDocuments({ status: 'pending' }),
      BorrowRequest.countDocuments({ status: 'waitlist' }),
      Transaction.countDocuments({
        status: 'active',
        dueDate: { $gte: dayStart, $lte: soonEnd },
      }),
      Book.countDocuments({
        $expr: { $lte: ['$availableCopies', 1] },
        totalCopies: { $gt: 0 },
      }),
    ]);

    res.json({
      stats: {
        users: userCount,
        books: bookCount,
        activeLoans,
        overdueLoans: overdue,
        dueSoonLoans,
        pendingBorrowRequests,
        waitlistBorrowRequests,
        lowStockBooks: lowStock,
        reminderDaysAhead: getReminderDaysAhead(),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
