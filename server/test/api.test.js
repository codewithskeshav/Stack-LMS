import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import app from '../src/app.js';
import Transaction from '../src/models/Transaction.js';
import BorrowRequest from '../src/models/BorrowRequest.js';
import AuditLog from '../src/models/AuditLog.js';
import { seedLibrarian } from '../src/seedLibrarian.js';

let mongo;
let agent;

async function clearDb() {
  const cols = await mongoose.connection.db.collections();
  for (const c of cols) {
    await c.deleteMany({});
  }
}

before(async () => {
  process.env.JWT_SECRET = 'test-jwt-secret-for-ci';
  process.env.FINE_PER_DAY = '2';
  process.env.DEFAULT_LOAN_DAYS = '7';
  process.env.REMINDER_DAYS_AHEAD = '3';

  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  agent = request(app);
});

beforeEach(async () => {
  await clearDb();
  await seedLibrarian();
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test('borrow request, admin approve, return with fine; member cannot self-issue', async () => {
  const userRes = await agent
    .post('/api/auth/register')
    .send({ name: 'Pat', email: 'u@x.com', password: 'secret1' })
    .expect(201);
  const userToken = userRes.body.token;

  const adminLogin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);
  const adminToken = adminLogin.body.token;

  const bookRes = await agent
    .post('/api/books')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Test Book',
      author: 'Author A',
      isbn: '1234567890123',
      category: 'Fiction',
      totalCopies: 1,
    })
    .expect(201);
  const bookId = bookRes.body.book._id;

  await agent
    .post('/api/transactions/issue')
    .set('Authorization', `Bearer ${userToken}`)
    .send({ bookId })
    .expect(403);

  const reqRes = await agent
    .post('/api/borrow-requests')
    .set('Authorization', `Bearer ${userToken}`)
    .send({ bookId })
    .expect(201);
  const requestId = reqRes.body.request._id;

  const pending = await agent.get('/api/borrow-requests/pending').set('Authorization', `Bearer ${adminToken}`).expect(200);
  assert.equal(pending.body.pending.length, 1);
  assert.equal(pending.body.waitlist.length, 0);

  const approve = await agent
    .post(`/api/borrow-requests/${requestId}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ loanDays: 7 })
    .expect(201);
  const txId = approve.body.transaction._id;
  assert.equal(approve.body.request.status, 'approved');

  const booksMid = await agent.get('/api/books').expect(200);
  const bMid = booksMid.body.books.find((x) => String(x._id) === String(bookId));
  assert.equal(bMid.availableCopies, 0);

  const pastDue = new Date();
  pastDue.setDate(pastDue.getDate() - 3);
  await Transaction.updateOne({ _id: txId }, { $set: { dueDate: pastDue } });

  await agent
    .post('/api/transactions/return')
    .set('Authorization', `Bearer ${userToken}`)
    .send({ transactionId: txId })
    .expect(403);

  await agent
    .post('/api/transactions/return-request')
    .set('Authorization', `Bearer ${userToken}`)
    .send({ transactionId: txId })
    .expect(200);

  const ret = await agent
    .post('/api/transactions/return')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ transactionId: txId })
    .expect(200);
  assert.ok(ret.body.transaction.fine > 0);
  assert.equal(ret.body.transaction.status, 'returned');

  const booksAfter = await agent.get('/api/books').expect(200);
  const b = booksAfter.body.books.find((x) => String(x._id) === String(bookId));
  assert.equal(b.availableCopies, 1);
});

test('cannot exceed pending slots for available copies', async () => {
  const u1 = await agent.post('/api/auth/register').send({ name: 'A', email: 'a1@x.com', password: 'secret1' }).expect(201);
  const u2 = await agent.post('/api/auth/register').send({ name: 'B', email: 'a2@x.com', password: 'secret1' }).expect(201);
  const admin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);

  const bookRes = await agent
    .post('/api/books')
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ title: 'One', author: 'X', isbn: '999', category: 'Y', totalCopies: 1 })
    .expect(201);
  const bookId = bookRes.body.book._id;

  await agent.post('/api/borrow-requests').set('Authorization', `Bearer ${u1.body.token}`).send({ bookId }).expect(201);
  await agent.post('/api/borrow-requests').set('Authorization', `Bearer ${u2.body.token}`).send({ bookId }).expect(400);
});

test('admin can reject a borrow request', async () => {
  const user = await agent.post('/api/auth/register').send({ name: 'R', email: 'r@x.com', password: 'secret1' }).expect(201);
  const admin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);

  const bookRes = await agent
    .post('/api/books')
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ title: 'Rj', author: 'Z', isbn: '888', category: 'Z', totalCopies: 2 })
    .expect(201);
  const bookId = bookRes.body.book._id;

  const br = await agent
    .post('/api/borrow-requests')
    .set('Authorization', `Bearer ${user.body.token}`)
    .send({ bookId })
    .expect(201);

  const rej = await agent
    .post(`/api/borrow-requests/${br.body.request._id}/reject`)
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ reason: 'Course reserve' })
    .expect(200);
  assert.equal(rej.body.request.status, 'rejected');
  assert.equal(rej.body.request.rejectionReason, 'Course reserve');

  const books = await agent.get('/api/books').expect(200);
  const b = books.body.books.find((x) => String(x._id) === String(bookId));
  assert.equal(b.availableCopies, 2);
});

test('invalid login rejected', async () => {
  await agent.post('/api/auth/register').send({ name: 'U', email: 'z@z.com', password: 'secret1' }).expect(201);
  await agent.post('/api/auth/login').send({ email: 'z@z.com', password: 'wrong' }).expect(401);
});

test('non-admin cannot create books', async () => {
  const r = await agent.post('/api/auth/register').send({ name: 'U', email: 'm@m.com', password: 'secret1' }).expect(201);
  await agent
    .post('/api/books')
    .set('Authorization', `Bearer ${r.body.token}`)
    .send({ title: 'X', author: 'Y', isbn: '111', category: 'Z', totalCopies: 1 })
    .expect(403);
});

test('cannot register using seeded librarian email', async () => {
  await agent
    .post('/api/auth/register')
    .send({ name: 'X', email: 'librarian@lms.local', password: 'secret1' })
    .expect(400);
});

test('waitlist when no shelf copies; FIFO promotion after return', async () => {
  const u1 = await agent.post('/api/auth/register').send({ name: 'W1', email: 'w1@x.com', password: 'secret1' }).expect(201);
  const u2 = await agent.post('/api/auth/register').send({ name: 'W2', email: 'w2@x.com', password: 'secret1' }).expect(201);
  const admin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);

  const bookRes = await agent
    .post('/api/books')
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ title: 'Wait', author: 'W', isbn: 'wait-1', category: 'X', totalCopies: 1 })
    .expect(201);
  const bookId = bookRes.body.book._id;

  const br1 = await agent
    .post('/api/borrow-requests')
    .set('Authorization', `Bearer ${u1.body.token}`)
    .send({ bookId })
    .expect(201);
  assert.equal(br1.body.request.status, 'pending');

  const approve = await agent
    .post(`/api/borrow-requests/${br1.body.request._id}/approve`)
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ loanDays: 7 })
    .expect(201);
  const txId = approve.body.transaction._id;

  const wl = await agent
    .post('/api/borrow-requests')
    .set('Authorization', `Bearer ${u2.body.token}`)
    .send({ bookId })
    .expect(201);
  assert.equal(wl.body.waitlisted, true);
  assert.equal(wl.body.request.status, 'waitlist');

  const queue = await agent.get('/api/borrow-requests/pending').set('Authorization', `Bearer ${admin.body.token}`).expect(200);
  assert.equal(queue.body.pending.length, 0);
  assert.equal(queue.body.waitlist.length, 1);

  await agent
    .post('/api/transactions/return')
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ transactionId: txId })
    .expect(200);

  const promoted = await BorrowRequest.findById(wl.body.request._id).lean();
  assert.equal(promoted.status, 'pending');
});

test('renewal request, approve, and block renewal when return pending', async () => {
  const user = await agent.post('/api/auth/register').send({ name: 'Rn', email: 'rn@x.com', password: 'secret1' }).expect(201);
  const admin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);

  const bookRes = await agent
    .post('/api/books')
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ title: 'Renew', author: 'R', isbn: 'ren-1', category: 'X', totalCopies: 1 })
    .expect(201);
  const bookId = bookRes.body.book._id;

  const br = await agent
    .post('/api/borrow-requests')
    .set('Authorization', `Bearer ${user.body.token}`)
    .send({ bookId })
    .expect(201);
  const approve = await agent
    .post(`/api/borrow-requests/${br.body.request._id}/approve`)
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ loanDays: 7 })
    .expect(201);
  const txId = approve.body.transaction._id;

  await agent
    .post('/api/transactions/renewal-request')
    .set('Authorization', `Bearer ${user.body.token}`)
    .send({ transactionId: txId, note: 'please' })
    .expect(200);

  const renewed = await agent
    .post(`/api/transactions/${txId}/approve-renewal`)
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ extendDays: 3 })
    .expect(200);
  assert.ok(renewed.body.transaction.dueDate);
  assert.equal(renewed.body.transaction.renewalRequestedAt, null);

  await agent
    .post('/api/transactions/renewal-request')
    .set('Authorization', `Bearer ${user.body.token}`)
    .send({ transactionId: txId })
    .expect(200);

  await agent
    .post('/api/transactions/return-request')
    .set('Authorization', `Bearer ${user.body.token}`)
    .send({ transactionId: txId })
    .expect(200);

  await agent
    .post('/api/transactions/renewal-request')
    .set('Authorization', `Bearer ${user.body.token}`)
    .send({ transactionId: txId })
    .expect(400);
});

test('admin CSV export returns csv header', async () => {
  const admin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);

  const res = await agent
    .get('/api/admin/export/transactions.csv')
    .set('Authorization', `Bearer ${admin.body.token}`)
    .expect(200);
  assert.equal(res.headers['content-type'].includes('text/csv'), true);
  const first = String(res.text).split('\n')[0];
  assert.ok(first.includes('loan_id'));
  assert.ok(first.includes('program'));
});

test('audit log records borrow create', async () => {
  const user = await agent.post('/api/auth/register').send({ name: 'Au', email: 'au@x.com', password: 'secret1' }).expect(201);
  const admin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);

  const bookRes = await agent
    .post('/api/books')
    .set('Authorization', `Bearer ${admin.body.token}`)
    .send({ title: 'Aud', author: 'A', isbn: 'aud-1', category: 'X', totalCopies: 2 })
    .expect(201);
  const bookId = bookRes.body.book._id;

  await agent.post('/api/borrow-requests').set('Authorization', `Bearer ${user.body.token}`).send({ bookId }).expect(201);

  await new Promise((r) => setTimeout(r, 50));
  const n = await AuditLog.countDocuments({ action: 'borrow_request_create' });
  assert.ok(n >= 1);
});

test('admin members search by name or roll; member cannot search', async () => {
  const user = await agent
    .post('/api/auth/register')
    .send({ name: 'Roll Student', email: 'rollstu@x.com', password: 'secret1' })
    .expect(201);
  await agent
    .patch('/api/auth/profile')
    .set('Authorization', `Bearer ${user.body.token}`)
    .send({ studentId: 'CS-ROLL-99' })
    .expect(200);

  const admin = await agent
    .post('/api/auth/login')
    .send({ email: 'librarian@lms.local', password: 'Librarian123!' })
    .expect(200);

  const byRoll = await agent
    .get('/api/admin/members/search')
    .query({ q: 'ROLL-99' })
    .set('Authorization', `Bearer ${admin.body.token}`)
    .expect(200);
  assert.ok(byRoll.body.members.some((m) => String(m.email) === 'rollstu@x.com'));

  const byName = await agent
    .get('/api/admin/members/search')
    .query({ q: 'Roll Stu' })
    .set('Authorization', `Bearer ${admin.body.token}`)
    .expect(200);
  assert.ok(byName.body.members.length >= 1);

  await agent.get('/api/admin/members/search').query({ q: 'xx' }).set('Authorization', `Bearer ${user.body.token}`).expect(403);
});
