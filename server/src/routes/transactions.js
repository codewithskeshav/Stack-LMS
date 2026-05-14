import express from 'express';
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import Transaction from '../models/Transaction.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { computeFine, getDefaultLoanDays, getFinePerDay } from '../utils/fine.js';
import { logAudit } from '../utils/auditLog.js';
import { promoteWaitlistForBook } from '../utils/waitlist.js';

const router = express.Router();

router.use(authenticate);

/** Desk checkout: librarian only. Members must use borrow requests + approval. */
router.post('/issue', async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Direct checkout is for librarians only. Members should request a borrow and wait for approval.',
      });
    }
    const { bookId, userId } = req.body;
    if (!bookId || !mongoose.isValidObjectId(bookId)) {
      return res.status(400).json({ error: 'Valid bookId is required' });
    }
    if (!userId || !mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ error: 'Valid userId (member) is required for desk checkout' });
    }

    const existing = await Transaction.findOne({
      user: userId,
      book: bookId,
      status: 'active',
    });
    if (existing) {
      return res.status(400).json({ error: 'That member already has an active loan for this book' });
    }

    const loanDays = Number(req.body.loanDays);
    const days = Number.isFinite(loanDays) && loanDays > 0 ? loanDays : getDefaultLoanDays();
    const issueDate = new Date();
    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + days);

    const book = await Book.findOneAndUpdate(
      { _id: bookId, availableCopies: { $gte: 1 } },
      { $inc: { availableCopies: -1 } },
      { new: true }
    );
    if (!book) {
      const exists = await Book.findById(bookId);
      if (!exists) return res.status(404).json({ error: 'Book not found' });
      return res.status(400).json({ error: 'No copies available' });
    }

    let transaction;
    try {
      transaction = await Transaction.create({
        user: userId,
        book: bookId,
        issueDate,
        dueDate,
        status: 'active',
        fine: 0,
      });
    } catch (createErr) {
      await Book.updateOne({ _id: bookId }, { $inc: { availableCopies: 1 } });
      if (createErr.code === 11000) {
        return res.status(400).json({ error: 'That member already has an active loan for this book' });
      }
      throw createErr;
    }

    logAudit({
      actorId: req.user._id,
      action: 'transaction_issue',
      entityType: 'transaction',
      entityId: transaction._id,
      metadata: {
        userId: String(userId),
        bookId: String(bookId),
        walkIn: Boolean(req.body.walkIn),
      },
    });

    await transaction.populate('book');
    res.status(201).json({ transaction });
  } catch (err) {
    next(err);
  }
});

/** Member: ask to return — copy stays on loan until librarian confirms. */
router.post('/return-request', async (req, res, next) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Only members submit return requests' });
    }
    const { transactionId } = req.body;
    if (!transactionId || !mongoose.isValidObjectId(transactionId)) {
      return res.status(400).json({ error: 'Valid transactionId is required' });
    }

    const transaction = await Transaction.findById(transactionId);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    if (!transaction.user.equals(req.user._id)) {
      return res.status(403).json({ error: 'Not your loan' });
    }
    if (transaction.status !== 'active') {
      return res.status(400).json({ error: 'This loan is not active' });
    }
    if (transaction.returnRequestedAt) {
      return res.status(400).json({ error: 'Return already submitted — waiting for librarian' });
    }

    transaction.returnRequestedAt = new Date();
    await transaction.save();
    logAudit({
      actorId: req.user._id,
      action: 'transaction_return_request',
      entityType: 'transaction',
      entityId: transaction._id,
      metadata: {},
    });
    await transaction.populate('book');
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

/** Member: request loan renewal (librarian approves new due date). */
router.post('/renewal-request', async (req, res, next) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Only members can request a renewal' });
    }
    const { transactionId, note } = req.body;
    if (!transactionId || !mongoose.isValidObjectId(transactionId)) {
      return res.status(400).json({ error: 'Valid transactionId is required' });
    }

    const transaction = await Transaction.findById(transactionId);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    if (!transaction.user.equals(req.user._id)) {
      return res.status(403).json({ error: 'Not your loan' });
    }
    if (transaction.status !== 'active') {
      return res.status(400).json({ error: 'This loan is not active' });
    }
    if (transaction.returnRequestedAt) {
      return res.status(400).json({ error: 'Cannot request renewal while a return is pending staff review' });
    }
    if (transaction.renewalRequestedAt) {
      return res.status(400).json({ error: 'You already have a renewal request in progress' });
    }

    transaction.renewalRequestedAt = new Date();
    transaction.renewalNote = String(note || '').trim().slice(0, 500);
    await transaction.save();
    logAudit({
      actorId: req.user._id,
      action: 'transaction_renewal_request',
      entityType: 'transaction',
      entityId: transaction._id,
      metadata: {},
    });
    await transaction.populate('book');
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

/** Librarian only: finalize return, fine, and shelf copy; may promote waitlist. */
router.post('/return', requireAdmin, async (req, res, next) => {
  try {
    const { transactionId } = req.body;
    if (!transactionId || !mongoose.isValidObjectId(transactionId)) {
      return res.status(400).json({ error: 'Valid transactionId is required' });
    }

    const transaction = await Transaction.findById(transactionId).populate('book');
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });

    if (transaction.status === 'returned') {
      return res.status(400).json({ error: 'Book already returned' });
    }

    const returnDate = new Date();
    const fine = computeFine(transaction.dueDate, returnDate, getFinePerDay());

    transaction.returnDate = returnDate;
    transaction.fine = fine;
    transaction.status = 'returned';
    transaction.returnRequestedAt = null;
    transaction.renewalRequestedAt = null;
    transaction.renewalNote = '';
    await transaction.save();

    const book = await Book.findById(transaction.book._id);
    if (book) {
      book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
      await book.save();
      await promoteWaitlistForBook(book._id);
    }

    logAudit({
      actorId: req.user._id,
      action: 'transaction_return_confirm',
      entityType: 'transaction',
      entityId: transaction._id,
      metadata: { fine },
    });

    await transaction.populate('book');
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

/** Librarian: approve renewal — body `{ newDueDate }` ISO or `{ extendDays }` positive int */
router.post('/:id/approve-renewal', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid transaction id' });
    }
    const transaction = await Transaction.findById(id);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    if (transaction.status !== 'active') {
      return res.status(400).json({ error: 'Loan is not active' });
    }
    if (!transaction.renewalRequestedAt) {
      return res.status(400).json({ error: 'No renewal request on this loan' });
    }

    const extendDays = Number(req.body.extendDays);
    let dueDate;
    if (req.body.newDueDate) {
      dueDate = new Date(req.body.newDueDate);
      if (Number.isNaN(dueDate.getTime())) {
        return res.status(400).json({ error: 'Invalid newDueDate' });
      }
    } else if (Number.isFinite(extendDays) && extendDays > 0) {
      dueDate = new Date(transaction.dueDate);
      dueDate.setDate(dueDate.getDate() + extendDays);
    } else {
      return res.status(400).json({ error: 'Provide newDueDate (ISO) or extendDays (positive number)' });
    }

    const issueDate = transaction.issueDate ? new Date(transaction.issueDate) : new Date();
    if (dueDate <= issueDate) {
      return res.status(400).json({ error: 'New due date must be after the issue date' });
    }

    transaction.dueDate = dueDate;
    transaction.renewalRequestedAt = null;
    transaction.renewalNote = '';
    await transaction.save();

    logAudit({
      actorId: req.user._id,
      action: 'transaction_renewal_approve',
      entityType: 'transaction',
      entityId: transaction._id,
      metadata: { dueDate: dueDate.toISOString() },
    });

    await transaction.populate('book');
    await transaction.populate('user', 'name email');
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

/** Librarian: reject renewal */
router.post('/:id/reject-renewal', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid transaction id' });
    }
    const transaction = await Transaction.findById(id);
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    if (!transaction.renewalRequestedAt) {
      return res.status(400).json({ error: 'No renewal request on this loan' });
    }

    const reason = String(req.body.reason || '').trim().slice(0, 500);
    transaction.renewalRequestedAt = null;
    transaction.renewalNote = '';
    await transaction.save();

    logAudit({
      actorId: req.user._id,
      action: 'transaction_renewal_reject',
      entityType: 'transaction',
      entityId: transaction._id,
      metadata: reason ? { reason } : {},
    });

    await transaction.populate('book');
    await transaction.populate('user', 'name email');
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
});

router.get('/history', async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'admin' && req.query.userId && mongoose.isValidObjectId(req.query.userId)
        ? { user: req.query.userId }
        : { user: req.user._id };

    const transactions = await Transaction.find(filter)
      .populate('book')
      .sort({ issueDate: -1 })
      .lean();
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

/** Admin: active loans. Query: sort=return_first (default) | due_first; filter=return_requested */
router.get('/active', requireAdmin, async (req, res, next) => {
  try {
    const sortMode = String(req.query.sort || 'return_first');
    const filterReturn = String(req.query.filter || '') === 'return_requested';

    const query = { status: 'active' };
    if (filterReturn) {
      query.returnRequestedAt = { $ne: null };
    }

    let transactions = await Transaction.find(query)
      .populate('book')
      .populate('user', 'name email role studentId program')
      .lean();

    if (sortMode === 'due_first') {
      transactions.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    } else {
      transactions.sort((a, b) => {
        const ar = a.returnRequestedAt ? new Date(a.returnRequestedAt).getTime() : 0;
        const br = b.returnRequestedAt ? new Date(b.returnRequestedAt).getTime() : 0;
        if (br !== ar) return br - ar;
        return new Date(a.dueDate) - new Date(b.dueDate);
      });
    }

    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

export default router;
