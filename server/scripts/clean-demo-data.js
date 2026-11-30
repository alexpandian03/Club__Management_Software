import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import {
  User,
  Role,
  Member,
  Project,
  Meeting,
  Subscription,
  SubscriptionPlan,
  Payment,
  PaymentReversal,
  AccountTransaction,
  Counter,
  Enquiry,
  EmailLog,
  ReminderLog,
  PasswordResetToken,
  RefreshToken,
  RotatedRefreshToken
} from '../src/models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

export const cleanDemoData = async () => {
  const superAdminRole = await Role.findOne({ name: 'Super Admin' });
  if (!superAdminRole) {
    throw new Error('Super Admin role not found. Aborting to protect admin access.');
  }

  const superAdmins = await User.find({ roleId: superAdminRole._id }).select('_id email');
  if (superAdmins.length === 0) {
    throw new Error('No Super Admin user found. Aborting to prevent lockout.');
  }

  // Unlink any demo memberId from preserved Super Admin accounts
  await User.updateMany(
    { roleId: superAdminRole._id, memberId: { $ne: null } },
    { $set: { memberId: null } }
  );

  const [
    usersRes,
    membersRes,
    projectsRes,
    meetingsRes,
    subscriptionsRes,
    plansRes,
    paymentsRes,
    reversalsRes,
    transactionsRes,
    countersRes,
    enquiriesRes,
    emailLogsRes,
    reminderLogsRes,
    resetTokensRes,
    refreshTokensRes,
    rotatedTokensRes
  ] = await Promise.all([
    User.deleteMany({ roleId: { $ne: superAdminRole._id } }),
    Member.deleteMany({}),
    Project.deleteMany({}),
    Meeting.deleteMany({}),
    Subscription.deleteMany({}),
    SubscriptionPlan.deleteMany({}),
    Payment.collection.deleteMany({}),
    PaymentReversal.collection.deleteMany({}),
    AccountTransaction.collection.deleteMany({}),
    Counter.deleteMany({}),
    Enquiry.deleteMany({}),
    EmailLog.deleteMany({}),
    ReminderLog.deleteMany({}),
    PasswordResetToken.deleteMany({}),
    RefreshToken.deleteMany({ userId: { $nin: superAdmins.map((u) => u._id) } }),
    RotatedRefreshToken.deleteMany({ userId: { $nin: superAdmins.map((u) => u._id) } })
  ]);

  return {
    preservedSuperAdmins: superAdmins.length,
    deleted: {
      demoUsers: usersRes.deletedCount || 0,
      members: membersRes.deletedCount || 0,
      projects: projectsRes.deletedCount || 0,
      meetings: meetingsRes.deletedCount || 0,
      subscriptions: subscriptionsRes.deletedCount || 0,
      subscriptionPlans: plansRes.deletedCount || 0,
      payments: paymentsRes.deletedCount || 0,
      paymentReversals: reversalsRes.deletedCount || 0,
      accountTransactions: transactionsRes.deletedCount || 0,
      counters: countersRes.deletedCount || 0,
      enquiries: enquiriesRes.deletedCount || 0,
      emailLogs: emailLogsRes.deletedCount || 0,
      reminderLogs: reminderLogsRes.deletedCount || 0,
      passwordResetTokens: resetTokensRes.deletedCount || 0,
      refreshTokens: refreshTokensRes.deletedCount || 0,
      rotatedRefreshTokens: rotatedTokensRes.deletedCount || 0
    }
  };
};

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set in server/.env');
    process.exit(1);
  }

  mongoose
    .connect(uri)
    .then(async () => {
      const summary = await cleanDemoData();
      console.log('DEMO_CLEANUP_SUMMARY:', JSON.stringify(summary, null, 2));
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Cleanup failed:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
