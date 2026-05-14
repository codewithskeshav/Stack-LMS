import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    issueDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, required: true },
    returnDate: { type: Date, default: null },
    fine: { type: Number, default: 0, min: 0 },
    /** Set when member asks to return; librarian clears by confirming return. */
    returnRequestedAt: { type: Date, default: null },
    renewalRequestedAt: { type: Date, default: null },
    renewalNote: { type: String, default: '', trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['active', 'returned'],
      default: 'active',
    },
  },
  { timestamps: true }
);

transactionSchema.index({ user: 1, book: 1, status: 1 });
transactionSchema.index(
  { user: 1, book: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);

export default mongoose.model('Transaction', transactionSchema);
