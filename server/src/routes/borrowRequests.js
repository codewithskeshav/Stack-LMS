import express from 'express';
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import BorrowRequest from '../models/BorrowRequest.js';
import Transaction from '../models/Transaction.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { getDefaultLoanDays } from '../utils/fine.js';
import { logAudit } from '../utils/auditLog.js';

const router = express.Router();

router.use(authenticate);

async function countPendingForBook(bookId) {
  return BorrowRequest.countDocuments({ book: bookId, status: 'pending' });
}

/** POST / — member creates borrow request (pending if shelf slots, else waitlist when no copies on shelf) */
router.post('/', async (req, res, next) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Only members can request books' });
    }
    const { bookId } = req.body;
    if (!bookId || !mongoose.isValidObjectId(bookId)) {
      return res.status(400).json({ error: 'Valid bookId is required' });
    }

    const active = await Transaction.findOne({
      user: req.user._id,
      book: bookId,
      status: 'active',
    });
    if (active) {
      return res.status(400).json({ error: 'You already have this book on loan' });
    }

    const book = await Book.findById(bookId);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const pendingCount = await countPendingForBook(bookId);
    let status = 'pending';
    if (book.availableCopies > pendingCount) {
      status = 'pending';
    } else if (book.availableCopies === 0) {
      status = 'waitlist';
    } else {
      return res.status(400).json({
        error: 'No borrow slots left for this title (pending requests match available copies)',
      });
    }

    try {
      const request = await BorrowRequest.create({
        user: req.user._id,
        book: bookId,
        status,
      });
      await request.populate('book');
      logAudit({
        actorId: req.user._id,
        action: status === 'waitlist' ? 'borrow_request_waitlist' : 'borrow_request_create',
        entityType: 'borrow_request',
        entityId: request._id,
        metadata: { bookId: String(bookId), status },
      });
      res.status(201).json({ request, waitlisted: status === 'waitlist' });
    } catch (e) {
      if (e.code === 11000) {
        return res.status(400).json({
          error: 'You already have a pending or waitlisted request for this book',
        });
      }
      throw e;
    }
  } catch (err) {
    next(err);
  }
});

/** GET /mine — member's requests */
router.get('/mine', async (req, res, next) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Only members have this list' });
    }
    const requests = await BorrowRequest.find({ user: req.user._id })
      .populate('book')
      .sort({ requestedAt: -1 })
      .lean();
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

/** GET /pending — librarian queue (ready to fulfill + waitlist FIFO) */
router.get('/pending', requireAdmin, async (_req, res, next) => {
  try {
    const [pending, waitlist] = await Promise.all([
      BorrowRequest.find({ status: 'pending' })
        .populate('book')
        .populate('user', 'name email studentId program')
        .sort({ requestedAt: 1 })
        .lean(),
      BorrowRequest.find({ status: 'waitlist' })
        .populate('book')
        .populate('user', 'name email studentId program')
        .sort({ requestedAt: 1 })
        .lean(),
    ]);
    res.json({ pending, waitlist });
  } catch (err) {
    next(err);
  }
});

/** POST /:id/approve */
router.post('/:id/approve', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid request id' });
    }

    const br = await BorrowRequest.findById(id);
    if (!br || br.status !== 'pending') {
      return res.status(404).json({ error: 'Pending request not found' });
    }

    const existingLoan = await Transaction.findOne({
      user: br.user,
      book: br.book,
      status: 'active',
    });
    if (existingLoan) {
      return res.status(400).json({ error: 'Member already has an active loan for this book' });
    }

    let issueDate = new Date();
    if (req.body.assignedAt) {
      const d = new Date(req.body.assignedAt);
      if (!Number.isNaN(d.getTime())) issueDate = d;
    }

    let dueDate;
    if (req.body.dueDate) {
      dueDate = new Date(req.body.dueDate);
      if (Number.isNaN(dueDate.getTime()) || dueDate <= issueDate) {
        return res.status(400).json({ error: 'dueDate must be after assignment date' });
      }
    } else {
      const loanDays = Number(req.body.loanDays);
      const days = Number.isFinite(loanDays) && loanDays > 0 ? loanDays : getDefaultLoanDays();
      dueDate = new Date(issueDate);
      dueDate.setDate(dueDate.getDate() + days);
    }

    const book = await Book.findOneAndUpdate(
      { _id: br.book, availableCopies: { $gte: 1 } },
      { $inc: { availableCopies: -1 } },
      { new: true }
    );
    if (!book) {
      return res.status(400).json({ error: 'No copies available to approve this request' });
    }

    const loanDaysUsed = Math.max(1, Math.ceil((dueDate - issueDate) / 86400000));

    let transaction;
    try {
      transaction = await Transaction.create({
        user: br.user,
        book: br.book,
        issueDate,
        dueDate,
        status: 'active',
        fine: 0,
      });
    } catch (txErr) {
      await Book.updateOne({ _id: br.book }, { $inc: { availableCopies: 1 } });
      if (txErr.code === 11000) {
        return res.status(400).json({ error: 'Member already has an active loan for this book' });
      }
      throw txErr;
    }

    br.status = 'approved';
    br.reviewedAt = new Date();
    br.reviewedBy = req.user._id;
    br.loanDaysUsed = loanDaysUsed;
    br.rejectionReason = '';
    try {
      await br.save();
    } catch (saveErr) {
      await Transaction.deleteOne({ _id: transaction._id });
      await Book.updateOne({ _id: br.book }, { $inc: { availableCopies: 1 } });
      throw saveErr;
    }

    logAudit({
      actorId: req.user._id,
      action: 'borrow_request_approve',
      entityType: 'borrow_request',
      entityId: br._id,
      metadata: { transactionId: String(transaction._id) },
    });

    await transaction.populate('book');
    await br.populate('book');
    res.status(201).json({ transaction, request: br });
  } catch (err) {
    next(err);
  }
});

/** POST /:id/reject — pending or waitlist */
router.post('/:id/reject', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid request id' });
    }
    const br = await BorrowRequest.findById(id);
    if (!br || (br.status !== 'pending' && br.status !== 'waitlist')) {
      return res.status(404).json({ error: 'Open request not found' });
    }
    br.status = 'rejected';
    br.reviewedAt = new Date();
    br.reviewedBy = req.user._id;
    br.rejectionReason = String(req.body.reason || '').trim().slice(0, 500);
    await br.save();
    logAudit({
      actorId: req.user._id,
      action: 'borrow_request_reject',
      entityType: 'borrow_request',
      entityId: br._id,
      metadata: {},
    });
    await br.populate('book');
    res.json({ request: br });
  } catch (err) {
    next(err);
  }
});

export default router;
