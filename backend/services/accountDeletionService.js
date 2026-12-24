import User from '../models/User.js';
import Scrapper from '../models/Scrapper.js';
import Order from '../models/Order.js';
import Chat from '../models/Chat.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import HelpTicket from '../models/HelpTicket.js';
import Review from '../models/Review.js';
import Referral from '../models/Referral.js';
import ScrapperLead from '../models/ScrapperLead.js';
import Bid from '../models/Bid.js';
import MarketplaceRequest from '../models/MarketplaceRequest.js';
import WithdrawalRequest from '../models/WithdrawalRequest.js';
import { ORDER_STATUS, USER_ROLES } from '../config/constants.js';
import { withTransaction } from './walletService.js';
import { deleteFile } from './uploadService.js';
import { AppError } from '../utils/security.js';
import logger from '../utils/logger.js';

/**
 * Self-service account deletion (required by Google Play for apps with sign-up).
 *
 * Personal data is erased. Orders, payments, wallet transactions and
 * withdrawals stay as financial records, linked only to an anonymous account,
 * so the User/Scrapper documents are blanked rather than removed (other
 * people's order history still has to load).
 *
 * The phone number and email become free, so the person can sign up again.
 */

const OPEN_ORDER_STATUSES = [ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED, ORDER_STATUS.IN_PROGRESS];

/** Throws when something is still in progress that involves money or another person. */
const assertDeletable = async ({ id, role, forfeitBalance }, session = null) => {
  const isPartner = role === USER_ROLES.SCRAPPER;

  const openOrders = await Order.countDocuments({
    [isPartner ? 'scrapper' : 'user']: id,
    status: { $in: OPEN_ORDER_STATUSES }
  }).session(session);
  if (openOrders > 0) {
    throw new AppError('You have a pickup in progress. Complete or cancel it, then delete your account.', 409, 'OPEN_ORDERS');
  }

  if (isPartner) {
    const openDeals = await MarketplaceRequest.countDocuments({ winnerScrapper: id, status: 'deal_closed' }).session(session);
    if (openDeals > 0) {
      throw new AppError('You have a bulk lot in progress. Complete it, then delete your account.', 409, 'OPEN_ORDERS');
    }
  }

  const pendingWithdrawals = await WithdrawalRequest.countDocuments({ user: id, status: { $in: ['PENDING', 'APPROVED'] } }).session(session);
  if (pendingWithdrawals > 0) {
    throw new AppError('A withdrawal is still being processed. You can delete your account once it is paid.', 409, 'PENDING_WITHDRAWAL');
  }

  const holder = await (isPartner ? Scrapper : User).findById(id).select('wallet').session(session);
  const balance = holder?.wallet?.balance || 0;
  if (balance > 0 && !forfeitBalance) {
    throw new AppError('You still have money in your wallet. Withdraw it first, or confirm that you want to give it up.', 409, 'WALLET_BALANCE');
  }
  return balance;
};

/** ".../upload/v123/scrapto/kyc/abc.jpg" -> "scrapto/kyc/abc" */
const publicIdFromUrl = (url) => {
  const m = typeof url === 'string' && url.match(/\/upload\/(?:[^/]+\/)*?(?:v\d+\/)(.+)\.[a-z0-9]+(?:\?.*)?$/i);
  return m ? decodeURIComponent(m[1]) : null;
};

/** Identity documents must really be gone: any storage error stops the deletion. */
const deleteKycFiles = async (id, removeFile) => {
  const partner = await Scrapper.findById(id).select('+kyc.documents +kyc.aadhaarPhotoUrl +kyc.selfieUrl +kyc.licenseUrl');
  if (!partner) return;
  const files = [];
  for (const key of ['aadhaar', 'selfie', 'license']) {
    const doc = partner.kyc?.documents?.[key];
    if (doc?.publicId) files.push([doc.publicId, doc.resourceType || 'image', true]);
  }
  for (const url of [partner.kyc?.aadhaarPhotoUrl, partner.kyc?.selfieUrl, partner.kyc?.licenseUrl]) {
    const publicId = publicIdFromUrl(url);
    if (publicId) files.push([publicId, 'image', false]);
  }
  try {
    await Promise.all(files.map((f) => removeFile(...f)));
  } catch (error) {
    logger.error('[account] KYC file deletion failed; account kept', { userId: String(id), error: error.message });
    throw new AppError('Could not delete your documents right now. Please try again in a few minutes.', 502, 'STORAGE_ERROR');
  }
};

/**
 * @param {Object} account { id, role }
 * @param {Object} options
 * @param {boolean} options.forfeitBalance  the person agreed to lose their wallet balance
 * @param {Function} options.removeFile     storage delete (replaced in tests)
 * @returns {Promise<{ balance: number }>}
 */
export const deleteAccount = async ({ id, role }, { forfeitBalance = false, removeFile = deleteFile } = {}) => {
  if (role !== USER_ROLES.USER && role !== USER_ROLES.SCRAPPER) {
    throw new AppError('This account cannot be deleted from the app.', 403);
  }
  const isPartner = role === USER_ROLES.SCRAPPER;

  await assertDeletable({ id, role, forfeitBalance });
  if (isPartner) await deleteKycFiles(id, removeFile);

  let balance = 0;
  let photos = [];
  await withTransaction(async (session) => {
    const opts = { session };
    // Checked again inside the transaction: an order may have arrived meanwhile.
    balance = await assertDeletable({ id, role, forfeitBalance }, session);

    const account = await User.findById(id).select('phone').session(session);
    if (!account) throw new AppError('User not found', 404);
    const placeholder = `deleted-${id}`;

    await User.updateOne({ _id: id }, {
      $set: {
        name: isPartner ? 'Deleted partner' : 'Deleted user',
        email: `${placeholder}@deleted.invalid`,
        phone: placeholder,
        isActive: false,
        isVerified: false,
        isPhoneVerified: false,
        profileImage: null,
        addresses: [],
        fcmTokens: [],
        fcmTokenApp: [],
        refreshSessions: []
      },
      $unset: {
        address: 1, bankDetails: 1, referralCode: 1, password: 1,
        phoneVerificationOTP: 1, otpExpiresAt: 1, resetPasswordToken: 1, verificationToken: 1
      },
      $inc: { tokenVersion: 1 }
    }, opts);

    const chats = await Chat.find({ [isPartner ? 'scrapper' : 'user']: id }).select('_id').session(session);
    await Message.deleteMany({ senderId: id }, opts);
    await Chat.updateMany({ _id: { $in: chats.map((c) => c._id) } }, { $set: { status: 'closed', lastMessage: '' } }, opts);
    await Notification.deleteMany({ recipient: id }, opts);
    await HelpTicket.deleteMany({ $or: [{ user: id }, { scrapper: id }] }, opts);
    await Referral.updateMany({ referee: id }, { $unset: { refereeEmail: 1, refereePhone: 1, deviceInfo: 1, ipAddress: 1 } }, opts);

    if (isPartner) {
      await Scrapper.updateOne({ _id: id }, {
        $set: {
          name: 'Deleted partner',
          phone: placeholder,
          city: null,
          profilePic: null,
          'vehicleInfo.number': 'DELETED',
          kyc: { status: 'not_submitted', aadhaarLast4: null },
          liveLocation: { type: 'Point', coordinates: [0, 0], updatedAt: null },
          availableSlots: [],
          isOnline: false,
          isPhoneVerified: false,
          status: 'blocked',
          statusReason: 'Account deleted by owner',
          'subscription.autoRenew': false,
          fcmTokens: [],
          fcmTokenApp: []
        },
        $unset: { email: 1, referralCode: 1 }
      }, opts);
      await Bid.updateMany({ scrapperId: id, status: { $in: ['pending', 'negotiating'] } }, { $set: { status: 'cancelled' }, $unset: { message: 1 } }, opts);
      await ScrapperLead.deleteMany({ $or: [{ scrapper: id }, { phone: account.phone }] }, opts);
    } else {
      const orders = await Order.find({ user: id }).select('images').session(session);
      const reviews = await Review.find({ user: id }).select('images').session(session);
      photos = [...orders, ...reviews].flatMap((d) => d.images ?? []).map((i) => i.publicId || publicIdFromUrl(i.url)).filter(Boolean);
      // City and state stay for reporting; everything that points at a home goes.
      await Order.updateMany({ user: id }, {
        $set: { images: [], notes: '' },
        $unset: {
          'pickupAddress.street': 1, 'pickupAddress.pincode': 1, 'pickupAddress.coordinates': 1,
          'pickupAddress.location': 1, location: 1, leadInfo: 1
        }
      }, opts);
      await Review.updateMany({ user: id }, { $set: { images: [] }, $unset: { title: 1, comment: 1 } }, opts);
      await MarketplaceRequest.updateMany({ userId: id }, {
        $set: { customerName: 'Deleted user', phoneNumber: 'deleted', fullAddress: 'deleted' }
      }, opts);
      await MarketplaceRequest.updateMany({ userId: id, status: { $in: ['open', 'bidding'] } }, { $set: { status: 'cancelled' } }, opts);
    }
  });

  // Pickup photos: the account no longer refers to them, so a failure is only logged.
  const results = await Promise.allSettled(photos.map((p) => removeFile(p, 'image', false)));
  const failed = photos.filter((_, i) => results[i].status === 'rejected');
  if (failed.length) logger.error('[account] photos left in storage after account deletion', { userId: String(id), publicIds: failed });

  return { balance };
};
