import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { Currency, WithdrawalMethod } from '../models/finance.js';
import { Category } from '../models/campaign.js';
import { ReferralTerms, SubscriptionPlan } from '../models/growth.js';
import { CmsDoc, CmsItem } from '../models/system.js';
import { SEED_CURRENCIES, refreshRates } from '../services/fx.js';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { nextSellerPushId } from '../services/users.js';

/**
 * Super Admin is seeded from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD once. It is idempotent: later boots
 * never change the account. Controlled recovery: update the env vars, set SUPER_ADMIN_RECOVERY=true, restart
 * once (the password hash and email are reset and all sessions cleared), then set it back to false.
 */
export async function seedSuperAdmin() {
  const { email, password, name, recovery } = config.superAdmin;
  const existing = await User.findOne({ role: 'super_admin' }).select('+passwordHash');
  if (!existing) {
    await User.create({ name, username: 'superadmin', usernameDisplay: 'SuperAdmin', email: email.toLowerCase(), emailVerified: true, passwordHash: await bcrypt.hash(password, 12), role: 'super_admin', sellerPushId: await nextSellerPushId(), country: 'US' });
    logger.info('Super Admin account created');
  } else if (recovery) {
    existing.email = email.toLowerCase();
    existing.passwordHash = await bcrypt.hash(password, 12);
    existing.failedLogins = 0; existing.lockUntil = undefined;
    await existing.save();
    const { Session } = await import('../models/auth.js');
    await Session.deleteMany({ user: existing._id });
    logger.warn('Super Admin credentials reset via SUPER_ADMIN_RECOVERY. Set SUPER_ADMIN_RECOVERY=false now.');
  }
}

const CATEGORIES = [
  ['Industrial Products', 'industrial', 'Factory', 'photo-1581091226825-a6a2a5aee158', 'Machinery parts, tools and B2B supplies with steady repeat demand.'],
  ['Semiconductors and Electronics', 'semiconductors', 'Cpu', 'photo-1518770660439-4636190af475', 'Components and consumer electronics moving through global supply chains.'],
  ['Amazon FBA and Private Label', 'amazon-fba', 'Package', 'photo-1523474253046-8cd2748b5fd2', 'Private label consumer goods sold through fulfilment networks.'],
  ['Consumer Products', 'consumer', 'ShoppingBag', 'photo-1556740749-887f6717d7e4', 'Everyday products with broad, predictable consumer demand.'],
  ['Agriculture and Commodities', 'agriculture', 'Wheat', 'photo-1500937386664-56d1dfef3854', 'Food staples and soft commodities traded across borders.'],
  ['Digital Products and SaaS', 'digital', 'Cloud', 'photo-1551288049-bebda4e38f71', 'Software, licences and digital goods with low fulfilment cost.'],
  ['Manufacturing and Raw Materials', 'manufacturing', 'Boxes', 'photo-1565043666747-69f6646db940', 'Inputs for manufacturers: metals, polymers and processed materials.'],
  ['Global Wholesale and Distribution', 'wholesale', 'Globe2', 'photo-1586528116311-ad8dd3c8310d', 'Bulk distribution of goods between regions and retailers.'],
];

const DEFAULT_SECTIONS = [
  { key: 'hero', order: 0, visible: true, data: {} }, { key: 'ticker', order: 1, visible: true, data: { speedSeconds: 45 } },
  { key: 'how', order: 10, visible: true, data: {} }, { key: 'categories', order: 11, visible: true, data: {} }, { key: 'why', order: 12, visible: true, data: {} },
  { key: 'process', order: 13, visible: true, data: {} }, { key: 'testimonials', order: 14, visible: true, data: {} }, { key: 'reviews', order: 15, visible: true, data: {} },
  { key: 'faq', order: 16, visible: true, data: {} }, { key: 'footer', order: 99, visible: true, data: {} },
];

const LEGAL_TEMPLATE = (title) => ({ title, body: `${title}\n\nThis is a placeholder. Replace it in Admin → Content → Legal pages with text reviewed by qualified legal counsel for every jurisdiction where SellerPush operates, before accepting real customer funds.`, version: 1, updatedAt: new Date() });

export const DEFAULT_REFERRAL_TERMS = `SELLERPUSH REFERRAL PROGRAMME TERMS

1. Each member receives a personal referral code and link.
2. A referral is attributed when a new member registers using your link within 30 days of first clicking it.
3. Registration alone earns no reward. A reward becomes eligible only after the referred member verifies their email and completes a qualifying investment. Percentage rewards apply only to their first qualifying investment.
4. Rewards are credited to your referral wallet. Before moving rewards to your available balance you must have deposited your own funds and completed at least one qualifying personal investment.
5. Unused rewards expire on the date shown. Reward caps may apply.
6. SellerPush checks for fraud (including self-referrals and duplicate accounts). Rewards may be held for review and untransferred rewards may be reversed if fraud or a policy violation is confirmed.
7. SellerPush may pause, change or end the programme. Material changes require your renewed acceptance.`;

export async function seedAll() {
  await seedSuperAdmin();

  if (!(await Currency.countDocuments())) {
    await Currency.insertMany(SEED_CURRENCIES.map(([code, name, symbol, decimals, locale], i) => ({ code, name, symbol, decimals, locale, order: i, active: true, apiRate: code === 'USD' ? 1 : undefined })));
    if (!config.isTest) refreshRates().catch(() => {});
  }
  if (!(await Category.countDocuments())) {
    await Category.insertMany(CATEGORIES.map(([name, slug, icon, img, description], order) => ({ name, slug, icon, image: `https://images.unsplash.com/${img}?auto=format&fit=crop&w=900&q=70`, description, order })));
  }
  if (!(await CmsDoc.exists({ state: 'draft' }))) {
    const legal = { terms: LEGAL_TEMPLATE('Terms of Service'), privacy: LEGAL_TEMPLATE('Privacy Policy'), risk: LEGAL_TEMPLATE('Risk Disclosure'), cookies: LEGAL_TEMPLATE('Cookie Policy') };
    const seo = { home: { title: 'SellerPush | Invest • Grow • Earn', description: 'Back vetted product campaigns across eight global categories from one secure SellerPush wallet.', keywords: 'SellerPush, product campaigns, global trade' } };
    await CmsDoc.create({ state: 'draft', sections: DEFAULT_SECTIONS, seo, legal });
    await CmsDoc.create({ state: 'published', sections: DEFAULT_SECTIONS, seo, legal });
  }
  if (!(await CmsItem.exists({ collectionName: 'testimonials' }))) {
    // Slots for test1…test11. Unpublished until Super Admin adds a genuine member's name and publishes.
    await CmsItem.insertMany(Array.from({ length: 11 }, (_, i) => ({ collectionName: 'testimonials', order: i, data: { key: `test${i + 1}`, video: `/videos/test${i + 1}.mp4`, name: '', location: '', text: '', published: false } })));
  }
  if (!(await CmsItem.exists({ collectionName: 'faqs' }))) {
    const faqs = [
      ['What is a push campaign?', 'A push campaign funds a defined product activity, such as sourcing and selling a batch of goods. Each campaign has its own agreement, duration, expected return, funding target and risk disclosure.'],
      ['Are returns guaranteed?', 'No. Expected returns are estimates based on the campaign plan. Settlements are calculated from the campaign’s approved financial records, and you can lose money.'],
      ['How do deposits work?', 'Deposits are assisted. You open a deposit chat, arrange payment with our finance team and submit your payment reference. Your balance is credited only after the funds are verified.'],
      ['When do I need to verify my identity?', 'Identity verification (KYC) is required before your first withdrawal.'],
      ['Can I cancel an investment?', 'Within 48 hours of confirming, eligible investments can be cancelled and your principal is returned. After that you can request cancellation for manual review.'],
      ['Do I need a premium plan to invest?', 'No. Deposits, withdrawals, investments, transfers, referrals and support are free features. Premium plans only unlock the advanced seller tools.'],
    ];
    await CmsItem.insertMany(faqs.map(([q, a], order) => ({ collectionName: 'faqs', order, data: { q, a, published: true } })));
  }
  if (!(await CmsItem.exists({ collectionName: 'categories' }))) {
    const cats = await Category.find().sort({ order: 1 }).lean();
    await CmsItem.insertMany(cats.map((c, order) => ({ collectionName: 'categories', order, data: { name: c.name, slug: c.slug, icon: c.icon, image: c.image, description: c.description, active: true, categoryId: c._id } })));
  }
  if (!(await SubscriptionPlan.countDocuments())) {
    await SubscriptionPlan.insertMany([{ name: 'Seller Tools Monthly', period: 'monthly', durationDays: 30, priceUsd: 1900 }, { name: 'Seller Tools Quarterly', period: 'quarterly', durationDays: 90, priceUsd: 4900 }, { name: 'Seller Tools Yearly', period: 'yearly', durationDays: 365, priceUsd: 16900 }]);
  }
  if (!(await ReferralTerms.countDocuments())) await ReferralTerms.create({ version: 1, text: DEFAULT_REFERRAL_TERMS, material: true, publishedAt: new Date() });
  if (!(await WithdrawalMethod.countDocuments())) {
    await WithdrawalMethod.insertMany([
      { type: 'local_bank', name: 'Local bank transfer', currencies: ['NGN', 'GHS', 'KES', 'ZAR', 'GBP', 'EUR', 'USD'], fields: [{ key: 'bankName', label: 'Bank name', required: true }, { key: 'accountName', label: 'Account name', required: true }, { key: 'accountNumber', label: 'Account number', required: true }], minAmount: 10, processingTime: '1–2 business days', active: true },
      { type: 'international_bank', name: 'International bank transfer (SWIFT)', currencies: ['USD', 'EUR', 'GBP'], fields: [{ key: 'bankName', label: 'Bank name', required: true }, { key: 'accountName', label: 'Account holder', required: true }, { key: 'iban', label: 'IBAN / account number', required: true }, { key: 'swift', label: 'SWIFT/BIC', required: true }, { key: 'bankAddress', label: 'Bank address', required: false }], minAmount: 100, processingTime: '3–5 business days', active: true },
      { type: 'crypto', name: 'USDT', currencies: ['USD'], networks: ['TRC20', 'ERC20'], fields: [{ key: 'address', label: 'Wallet address', required: true }], minAmount: 20, processingTime: 'Within 24 hours', active: true },
      { type: 'paypal', name: 'PayPal', currencies: ['USD', 'EUR', 'GBP'], fields: [{ key: 'paypalEmail', label: 'PayPal email', required: true }], minAmount: 10, processingTime: '1–2 business days', active: false },
    ]);
  }
}
