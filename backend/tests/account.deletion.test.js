import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startTestDb, stopTestDb, clearTestDb, syncIndexes } from './setup.js';

const { default: request } = await import('supertest');
const { buildApp } = await import('../server.js');
const { default: User } = await import('../models/User.js');
const { default: Scrapper } = await import('../models/Scrapper.js');
const { default: Order } = await import('../models/Order.js');
const { default: Notification } = await import('../models/Notification.js');
const { default: HelpTicket } = await import('../models/HelpTicket.js');
const { deleteAccount } = await import('../services/accountDeletionService.js');
const { makeUser, makeAdmin, makeScrapper, makeOrder, authHeader } = await import('./helpers.js');

const URL = '/api/v1/auth/delete-account';

describe('Self-service account deletion', () => {
  let app;
  const del = (user, body = { confirm: 'DELETE' }) => request(app).post(URL).set(authHeader(user)).send(body);

  before(async () => {
    await startTestDb();
    await syncIndexes();
    app = buildApp();
  });
  after(stopTestDb);
  beforeEach(clearTestDb);

  test('needs a login and an explicit confirmation', async () => {
    const user = await makeUser();
    assert.equal((await request(app).post(URL).send({ confirm: 'DELETE' })).status, 401);
    const res = await del(user, {});
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'CONFIRMATION_REQUIRED');
    assert.equal((await User.findById(user._id)).phone, user.phone);
  });

  test('erases a user, keeps the anonymous order, ends the session and frees the phone', async () => {
    const user = await makeUser();
    const other = await makeUser();
    await User.updateOne({ _id: user._id }, { $set: { addresses: [{ street: '1 Test Road', city: 'Delhi' }], fcmTokenApp: ['t'], bankDetails: { ifsc: 'HDFC0000001' } } });
    const order = await makeOrder({ user: user._id, status: 'completed' });
    const otherOrder = await makeOrder({ user: other._id, status: 'completed' });
    await Notification.create({ recipient: user._id, title: 'Hi' });
    await HelpTicket.create({ user: user._id, subject: 's', message: 'm' });

    const res = await del(user);
    assert.equal(res.status, 200, JSON.stringify(res.body));

    const raw = await User.collection.findOne({ _id: user._id });
    const text = JSON.stringify(raw);
    for (const secret of [user.phone, user.email, user.name, '1 Test Road', 'HDFC0000001', user.referralCode]) {
      assert.ok(!text.includes(secret), `left behind: ${secret}`);
    }
    assert.equal(raw.isActive, false);

    const kept = await Order.collection.findOne({ _id: order._id });
    assert.equal(kept.totalAmount, order.totalAmount);
    assert.equal(kept.pickupAddress.city, 'Delhi');
    assert.equal(kept.pickupAddress.street, undefined);
    assert.equal(kept.location, undefined);
    assert.equal(await Notification.countDocuments({ recipient: user._id }), 0);
    assert.equal(await HelpTicket.countDocuments({ user: user._id }), 0);

    // Nobody else is touched.
    assert.equal((await User.findById(other._id)).phone, other.phone);
    assert.equal((await Order.findById(otherOrder._id)).pickupAddress.street, '1 Test Road');

    const me = await request(app).get('/api/v1/auth/me').set(authHeader(user));
    assert.ok([401, 403].includes(me.status));
    await makeUser({ phone: user.phone, email: user.email }); // unique indexes allow signing up again
  });

  test('is refused while a pickup is open', async () => {
    const user = await makeUser();
    await makeOrder({ user: user._id });
    const res = await del(user);
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'OPEN_ORDERS');
    assert.equal((await User.findById(user._id)).phone, user.phone);
  });

  test('warns about a wallet balance, then allows giving it up', async () => {
    const user = await makeUser({ wallet: { balance: 120 } });
    const res = await del(user);
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'WALLET_BALANCE');
    assert.equal((await del(user, { confirm: 'DELETE', forfeitBalance: true })).status, 200);
  });

  test('erases a partner including KYC data and files', async () => {
    const { user } = await makeScrapper({ wallet: { balance: 0 } });
    await Scrapper.updateOne({ _id: user._id }, {
      $set: {
        'kyc.aadhaarNumber': 'enc-aadhaar', 'kyc.aadhaarLast4': '1012',
        'kyc.documents': { aadhaar: { publicId: 'kyc/a' }, selfie: { publicId: 'kyc/s' } },
        'kyc.licenseUrl': 'https://res.cloudinary.com/x/image/upload/v17/scrapto/kyc/old.jpg'
      }
    });
    const removed = [];
    await deleteAccount({ id: user._id.toString(), role: 'scrapper' }, { removeFile: async (...a) => removed.push(a) });

    assert.deepEqual(removed.sort(), [['kyc/a', 'image', true], ['kyc/s', 'image', true], ['scrapto/kyc/old', 'image', false]]);
    const raw = await Scrapper.collection.findOne({ _id: user._id });
    const text = JSON.stringify(raw);
    for (const secret of [user.phone, user.email, user.name, 'enc-aadhaar', '1012', 'kyc/a', 'old.jpg', 'DL1AB1234', '77.209']) {
      assert.ok(!text.includes(secret), `left behind: ${secret}`);
    }
    assert.equal(raw.isOnline, false);
  });

  test('keeps the partner account when KYC files cannot be deleted', async () => {
    const { user } = await makeScrapper({ wallet: { balance: 0 } });
    await Scrapper.updateOne({ _id: user._id }, { $set: { 'kyc.documents': { selfie: { publicId: 'kyc/s' } } } });
    await assert.rejects(
      deleteAccount({ id: user._id.toString(), role: 'scrapper' }, { removeFile: async () => { throw new Error('down'); } }),
      { code: 'STORAGE_ERROR' }
    );
    assert.equal((await User.findById(user._id)).phone, user.phone);
  });

  test('admins cannot delete themselves here', async () => {
    const admin = await makeAdmin();
    assert.equal((await del(admin)).status, 403);
    assert.equal((await User.findById(admin._id)).isActive, true);
  });
});
