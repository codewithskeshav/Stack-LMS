import express from 'express';
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { logAudit } from '../utils/auditLog.js';
import { promoteWaitlistForBook } from '../utils/waitlist.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { q, category } = req.query;
    const filter = {};
    if (category && String(category).trim()) {
      filter.category = new RegExp(String(category).trim(), 'i');
    }
    if (q && String(q).trim()) {
      const term = String(q).trim();
      filter.$or = [
        { title: new RegExp(term, 'i') },
        { author: new RegExp(term, 'i') },
        { isbn: new RegExp(term.replace(/[-\s]/g, ''), 'i') },
        { category: new RegExp(term, 'i') },
      ];
    }
    const books = await Book.find(filter).sort({ title: 1 }).lean();
    res.json({ books });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid book id' });
    }
    const book = await Book.findById(req.params.id).lean();
    if (!book) return res.status(404).json({ error: 'Book not found' });
    res.json({ book });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { title, author, isbn, category, totalCopies } = req.body;
    if (!title || !author || !isbn || !category || totalCopies == null) {
      return res.status(400).json({ error: 'title, author, isbn, category, and totalCopies are required' });
    }
    const total = Number(totalCopies);
    if (!Number.isInteger(total) || total < 0) {
      return res.status(400).json({ error: 'totalCopies must be a non-negative integer' });
    }
    const book = await Book.create({
      title: String(title).trim(),
      author: String(author).trim(),
      isbn: String(isbn).trim(),
      category: String(category).trim(),
      totalCopies: total,
      availableCopies: total,
    });
    logAudit({
      actorId: req.user._id,
      action: 'book_create',
      entityType: 'book',
      entityId: book._id,
      metadata: { title: book.title },
    });
    res.status(201).json({ book });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'ISBN already exists' });
    }
    next(err);
  }
});

router.put('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid book id' });
    }
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const prevAvailable = book.availableCopies;

    const { title, author, isbn, category, totalCopies } = req.body;
    if (title != null) book.title = String(title).trim();
    if (author != null) book.author = String(author).trim();
    if (isbn != null) book.isbn = String(isbn).trim();
    if (category != null) book.category = String(category).trim();
    if (totalCopies != null) {
      const newTotal = Number(totalCopies);
      if (!Number.isInteger(newTotal) || newTotal < 0) {
        return res.status(400).json({ error: 'totalCopies must be a non-negative integer' });
      }
      const outOnLoan = book.totalCopies - book.availableCopies;
      if (newTotal < outOnLoan) {
        return res.status(400).json({
          error: `totalCopies cannot be less than copies currently issued (${outOnLoan})`,
        });
      }
      const delta = newTotal - book.totalCopies;
      book.totalCopies = newTotal;
      book.availableCopies = Math.min(newTotal, book.availableCopies + delta);
    }
    await book.save();
    if (book.availableCopies > prevAvailable) {
      await promoteWaitlistForBook(book._id);
    }
    logAudit({
      actorId: req.user._id,
      action: 'book_update',
      entityType: 'book',
      entityId: book._id,
      metadata: { title: book.title },
    });
    res.json({ book });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'ISBN already exists' });
    }
    next(err);
  }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid book id' });
    }
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    const outOnLoan = book.totalCopies - book.availableCopies;
    if (outOnLoan > 0) {
      return res.status(400).json({ error: 'Cannot delete book with active issues' });
    }
    const bookId = book._id;
    const title = book.title;
    await book.deleteOne();
    logAudit({
      actorId: req.user._id,
      action: 'book_delete',
      entityType: 'book',
      entityId: bookId,
      metadata: { title },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
