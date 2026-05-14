import mongoose from 'mongoose';

const borrowRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    status: {
      type: String,
      enum: ['pending', 'waitlist', 'approved', 'rejected'],
      default: 'pending',
    },
    requestedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rejectionReason: { type: String, default: '', trim: true },
    loanDaysUsed: { type: Number, default: null },
  },
  { timestamps: true }
);

borrowRequestSchema.index({ book: 1, status: 1 });
borrowRequestSchema.index(
  { user: 1, book: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['pending', 'waitlist'] } } }
);

export default mongoose.model('BorrowRequest', borrowRequestSchema);
