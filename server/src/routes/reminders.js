import express from 'express';
import Transaction from '../models/Transaction.js';
import BorrowRequest from '../models/BorrowRequest.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { dueSoonUpperBound, getReminderDaysAhead, startOfToday } from '../utils/reminders.js';

const router = express.Router();

router.use(authenticate);

router.get('/me', async (req, res, next) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Only members use this endpoint' });
    }
    const daysAhead = getReminderDaysAhead();
    const soonEnd = dueSoonUpperBound(daysAhead);

    const base = { user: req.user._id, status: 'active' };

    const [overdue, dueSoon] = await Promise.all([
      Transaction.find({ ...base, dueDate: { $lt: startOfToday() } })
        .populate('book')
        .sort({ dueDate: 1 })
        .lean(),
      Transaction.find({
        ...base,
        dueDate: { $gte: startOfToday(), $lte: soonEnd },
      })
        .populate('book')
        .sort({ dueDate: 1 })
        .lean(),
    ]);

    res.json({ overdue, dueSoon, daysAhead });
  } catch (err) {
    next(err);
  }
});

router.get('/admin', requireAdmin, async (_req, res, next) => {
  try {
    const daysAhead = getReminderDaysAhead();
    const soonEnd = dueSoonUpperBound(daysAhead);

    const dayStart = startOfToday();
    const [overdue, dueSoon, pendingRequests, pendingCount, overdueCount, dueSoonCount] = await Promise.all([
      Transaction.find({ status: 'active', dueDate: { $lt: dayStart } })
        .populate('book')
        .populate('user', 'name email')
        .sort({ dueDate: 1 })
        .limit(100)
        .lean(),
      Transaction.find({
        status: 'active',
        dueDate: { $gte: dayStart, $lte: soonEnd },
      })
        .populate('book')
        .populate('user', 'name email')
        .sort({ dueDate: 1 })
        .limit(100)
        .lean(),
      BorrowRequest.find({ status: 'pending' })
        .populate('book')
        .populate('user', 'name email')
        .sort({ requestedAt: 1 })
        .limit(50)
        .lean(),
      BorrowRequest.countDocuments({ status: 'pending' }),
      Transaction.countDocuments({ status: 'active', dueDate: { $lt: dayStart } }),
      Transaction.countDocuments({
        status: 'active',
        dueDate: { $gte: dayStart, $lte: soonEnd },
      }),
    ]);

    res.json({
      overdue,
      dueSoon,
      pendingBorrowRequests: pendingRequests,
      counts: {
        pendingBorrowRequests: pendingCount,
        overdueLoans: overdueCount,
        dueSoonLoans: dueSoonCount,
      },
      daysAhead,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
