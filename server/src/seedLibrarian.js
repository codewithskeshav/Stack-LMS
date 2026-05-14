import User from './models/User.js';

/** Default demo librarian — override with SEED_LIBRARIAN_EMAIL / SEED_LIBRARIAN_PASSWORD in server/.env */
export const DEFAULT_LIBRARIAN_EMAIL = 'librarian@lms.local';
export const DEFAULT_LIBRARIAN_PASSWORD = 'Librarian123!';

/**
 * Ensures one librarian (admin) account exists. Idempotent; safe to call on every server start.
 */
export async function seedLibrarian() {
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && process.env.SEED_LIBRARIAN_RESET_PASSWORD === 'true') {
    console.error(
      '[lms-server] FATAL: SEED_LIBRARIAN_RESET_PASSWORD must not be "true" in production (it resets the admin password on every start).'
    );
    process.exit(1);
  }

  const email = String(process.env.SEED_LIBRARIAN_EMAIL || DEFAULT_LIBRARIAN_EMAIL)
    .trim()
    .toLowerCase();
  const password = String(process.env.SEED_LIBRARIAN_PASSWORD || DEFAULT_LIBRARIAN_PASSWORD);
  const name = String(process.env.SEED_LIBRARIAN_NAME || 'Head Librarian').trim();

  if (isProd && password === DEFAULT_LIBRARIAN_PASSWORD) {
    console.warn(
      '[lms-server] SECURITY: SEED_LIBRARIAN_PASSWORD is still the demo default. Set a strong SEED_LIBRARIAN_PASSWORD in production.'
    );
  }

  let user = await User.findOne({ email }).select('+password');
  if (!user) {
    await User.create({ name, email, password, role: 'admin' });
    console.log(`[lms-server] Seeded librarian account: ${email}`);
    return { created: true, email };
  }

  if (user.role !== 'admin') {
    user.role = 'admin';
    user.password = password;
    await user.save();
    console.log(`[lms-server] Updated existing user to librarian (admin): ${email}`);
    return { upgraded: true, email };
  }

  if (process.env.SEED_LIBRARIAN_RESET_PASSWORD === 'true') {
    user.password = password;
    await user.save();
    console.log(`[lms-server] Reset librarian password (SEED_LIBRARIAN_RESET_PASSWORD=true): ${email}`);
  }

  return { exists: true, email };
}
