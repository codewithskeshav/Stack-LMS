import cron from 'node-cron';
import Transaction from '../models/Transaction.js';
import { sendMailSafe } from '../utils/mailer.js';

function tomorrowRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export function startDueReminderJob() {
  const pattern = process.env.REMINDER_CRON || '0 9 * * *';
  const batch = Math.min(500, Math.max(1, Number(process.env.REMINDER_BATCH_SIZE || 200)));

  const task = cron.schedule(pattern, async () => {
    const { start, end } = tomorrowRange();
    try {
      const loans = await Transaction.find({
        status: 'active',
        dueDate: { $gte: start, $lte: end },
      })
        .populate('user', 'email name')
        .populate('book', 'title')
        .limit(batch)
        .lean();

      let sent = 0;
      for (const t of loans) {
        const email = t.user?.email;
        if (!email) continue;
        const title = t.book?.title || 'your library book';
        const dueStr = t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '';
        const r = await sendMailSafe({
          to: email,
          subject: `Library reminder: "${title}" is due tomorrow`,
          text: `Hello ${t.user?.name || ''},\n\nThis is a reminder that "${title}" is due on ${dueStr}.\n\nThank you.`,
        });
        if (r.sent) sent += 1;
      }
      console.log(`[due-reminders] scanned ${loans.length} loan(s) due tomorrow; sent ${sent} email(s).`);
    } catch (err) {
      console.warn('[due-reminders]', err.message);
    }
  });

  return task;
}
