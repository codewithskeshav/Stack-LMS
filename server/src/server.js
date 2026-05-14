import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import app from './app.js';
import { startDueReminderJob } from './jobs/dueReminders.js';
import { seedLibrarian } from './seedLibrarian.js';
import { isMailerReady } from './utils/mailer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    console.error('FATAL: Set JWT_SECRET in server/.env before running in production.');
    process.exit(1);
  }
  process.env.JWT_SECRET = 'dev-only-insecure-jwt-secret-change-in-server-env';
  console.warn(
    '[lms-server] JWT_SECRET was not set; using a development default. Add JWT_SECRET to server/.env for a stable secret.'
  );
}

const PORT = Number(process.env.PORT) || 5001;
const HOST = process.env.HOST || '0.0.0.0';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lms';
const isProd = process.env.NODE_ENV === 'production';

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: isProd ? 30_000 : 10_000,
    });
    await seedLibrarian();
    const server = app.listen(PORT, HOST, () => {
      console.log(
        `[lms-server] Listening on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT} (${isProd ? 'production' : 'development'})`
      );
      if (isMailerReady()) {
        startDueReminderJob();
        console.log('[lms-server] Due-date email reminders cron is active (see REMINDER_CRON).');
      }
    });
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(
          `[lms-server] Port ${PORT} is already in use.\n` +
            '  Run from repo root: npm run dev:kill\n' +
            '  Then start again. Or set a different PORT in server/.env and the same value in client/.env as VITE_API_PORT.'
        );
        process.exit(1);
      }
      console.error(err);
      process.exit(1);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
