import express from 'express';
import Book from '../models/Book.js';
import Transaction from '../models/Transaction.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreBook(book, { categories, authors, queryTokens, popularity }) {
  let score = 0;
  const cat = normalize(book.category);
  const auth = normalize(book.author);
  const title = normalize(book.title);

  if (categories.has(cat)) score += 4;
  if (authors.has(auth)) score += 3;

  for (const t of queryTokens) {
    if (!t) continue;
    if (title.includes(t)) score += 2;
    if (auth.includes(t)) score += 2;
    if (cat.includes(t)) score += 1;
    if (normalize(book.isbn).includes(t.replace(/-/g, ''))) score += 2;
  }

  const pop = popularity.get(String(book._id)) || 0;
  score += Math.min(3, pop * 0.15);

  if (book.availableCopies > 0) score += 1;
  else score -= 5;

  return score;
}

router.get('/', authenticate, async (req, res, next) => {
  try {
    const q = req.query.q != null ? String(req.query.q) : '';
    const queryTokens = normalize(q)
      .split(/[^a-z0-9]+/i)
      .filter((t) => t.length >= 2)
      .slice(0, 12);

    const categories = new Set();
    const authors = new Set();

    if (req.user.role === 'user') {
      const past = await Transaction.find({
        user: req.user._id,
        status: 'returned',
      })
        .populate('book', 'category author')
        .limit(50)
        .lean();

      for (const t of past) {
        if (t.book?.category) categories.add(normalize(t.book.category));
        if (t.book?.author) authors.add(normalize(t.book.author));
      }
    }

    const issued = await Transaction.aggregate([
      { $match: { status: { $in: ['active', 'returned'] } } },
      { $group: { _id: '$book', count: { $sum: 1 } } },
    ]);
    const popularity = new Map(issued.map((x) => [String(x._id), x.count]));

    const books = await Book.find({}).lean();
    const scored = books
      .map((b) => ({
        book: b,
        score: scoreBook(b, { categories, authors, queryTokens, popularity }),
      }))
      .filter((x) => x.score > -4)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((x) => ({
        ...x.book,
        recommendationScore: Math.round(x.score * 10) / 10,
      }));

    res.json({ recommendations: scored, query: q || undefined });
  } catch (err) {
    next(err);
  }
});

export default router;
