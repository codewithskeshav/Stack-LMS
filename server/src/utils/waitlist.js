import Book from '../models/Book.js';
import BorrowRequest from '../models/BorrowRequest.js';

/** While shelf copies exceed pending queue size, promote oldest waitlist row to pending (FIFO). */
export async function promoteWaitlistForBook(bookId) {
  const book = await Book.findById(bookId);
  if (!book) return;

  let pendingCount = await BorrowRequest.countDocuments({ book: bookId, status: 'pending' });
  while (book.availableCopies > pendingCount) {
    const next = await BorrowRequest.findOne({ book: bookId, status: 'waitlist' }).sort({ requestedAt: 1 });
    if (!next) break;
    next.status = 'pending';
    await next.save();
    pendingCount += 1;
  }
}
