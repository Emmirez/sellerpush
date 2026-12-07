/**
 * Default landing copy shown until the CMS content loads (and if the API is unreachable).
 * Super Admin edits all of this in Admin → Content. No prices or performance figures live here.
 */
const U = (id, w = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

export const DEFAULT_CATEGORIES = [
  { slug: 'industrial', name: 'Industrial Products', icon: 'Factory', image: U('photo-1581091226825-a6a2a5aee158'), description: 'Machinery parts, tools and B2B supplies with steady repeat demand.' },
  { slug: 'semiconductors', name: 'Semiconductors and Electronics', icon: 'Cpu', image: U('photo-1518770660439-4636190af475'), description: 'Components and consumer electronics moving through global supply chains.' },
  { slug: 'amazon-fba', name: 'Amazon FBA and Private Label', icon: 'Package', image: U('photo-1523474253046-8cd2748b5fd2'), description: 'Private label consumer goods sold through fulfilment networks.' },
  { slug: 'consumer', name: 'Consumer Products', icon: 'ShoppingBag', image: U('photo-1556740749-887f6717d7e4'), description: 'Everyday products with broad, predictable consumer demand.' },
  { slug: 'agriculture', name: 'Agriculture and Commodities', icon: 'Wheat', image: U('photo-1500937386664-56d1dfef3854'), description: 'Food staples and soft commodities traded across borders.' },
  { slug: 'digital', name: 'Digital Products and SaaS', icon: 'Cloud', image: U('photo-1551288049-bebda4e38f71'), description: 'Software, licences and digital goods with low fulfilment cost.' },
  { slug: 'manufacturing', name: 'Manufacturing and Raw Materials', icon: 'Boxes', image: U('photo-1565043666747-69f6646db940'), description: 'Inputs for manufacturers: metals, polymers and processed materials.' },
  { slug: 'wholesale', name: 'Global Wholesale and Distribution', icon: 'Globe2', image: U('photo-1586528116311-ad8dd3c8310d'), description: 'Bulk distribution of goods between regions and retailers.' },
];

export const DEFAULT_CONTENT = {
  hero: {
    eyebrow: 'Global product campaigns',
    title: 'Back real products. Watch them move. Earn when they sell.',
    text: 'SellerPush lets you fund vetted product campaigns across a growing range of global categories from one secure wallet, with every figure recorded on a permanent ledger.',
    primaryCta: 'Start investing',
    secondaryCta: 'See how it works',
    media: '/Herovideo.mp4',
        stats: [
      { icon: 'HandCoins', label: 'Paid out to backers', prefix: '$', value: 370, suffix: 'm+' },
      { icon: 'TrendingUp', label: 'Year-on-year growth', value: 67, suffix: '%' },
      { icon: 'LayoutGrid', label: 'Product categories', value: 30, suffix: '+' },
      { icon: 'Languages', label: 'Supported languages', value: 7, suffix: '' },
      { icon: 'Undo2', label: 'Cooling-off window', value: 48, suffix: 'h' },
    ],
  },
  how: {
    title: 'How SellerPush works',
    subtitle: 'Three steps from sign-up to your first campaign.',
    steps: [
      { icon: 'UserPlus', title: 'Create your account', text: 'Tell us your markets and goals, verify your email and secure your account with two-factor authentication.' },
      { icon: 'Wallet', title: 'Fund your wallet', text: 'Arrange a deposit with our finance team. Your balance is credited only after funds are verified as received.' },
      { icon: 'Rocket', title: 'Back a push', text: 'Choose a campaign, read its agreement and risk disclosure, and invest from your available balance.' },
    ],
  },
  why: {
    title: 'Why choose SellerPush',
    subtitle: 'Built around transparency, not hype.',
    items: [
      { icon: 'BookOpenCheck', title: 'Permanent ledger', text: 'Every deposit, investment and payout is a balanced double-entry record that can never be edited or deleted.' },
      { icon: 'ShieldCheck', title: 'Account security', text: 'Authenticator-based 2FA, new-device verification and confirmation on every sensitive action.' },
      { icon: 'FileSignature', title: 'Clear agreements', text: 'The exact agreement you accept is stored permanently, with terms, fees and risks spelled out up front.' },
      { icon: 'Undo2', title: '48-hour cooling-off', text: 'Changed your mind? Cancel an eligible investment within 48 hours for a full principal refund.' },
      { icon: 'Languages', title: '17 languages', text: 'English, French, German, Spanish, Portuguese, Arabic, Dutch, Swedish, Norwegian, Danish, Finnish, Polish, Czech, Hungarian, Romanian, Greek and Bulgarian, with full right-to-left support.'  },
      { icon: 'Headset', title: 'Human support', text: 'Live chat and tickets with real people for deposits, withdrawals and anything else.' },
    ],
  },
  process: {
    title: 'How the investment process works',
    subtitle: 'From campaign launch to settlement.',
    steps: [
      { title: 'Campaign published', text: 'Each campaign lists its target market, funding target, duration and expected return.' },
      { title: 'You invest', text: 'Funds move from your available balance into the campaign after you accept its agreement.' },
      { title: 'Business activity', text: 'Sourcing costs, expenses and sales are recorded against the campaign’s own accounts.' },
      { title: 'Maturity & review', text: 'At maturity the settlement is calculated from approved campaign records and reviewed.' },
      { title: 'Settlement credited', text: 'Approved principal and profit are credited to your available balance, ready to withdraw or reinvest.' },
    ],
  },
  testimonialsTitle: 'Member video testimonials',
  reviewsTitle: 'What members say',
  faqTitle: 'Frequently asked questions',
  categoriesTitle: 'Global product categories',
  footer: {
    about: 'SellerPush connects members with product campaigns across global markets, managed from one secure dashboard.',
    disclaimer: 'Investing involves risk.Expected returns depend on actual sales performance and other business factors, although your capital is protected. SellerPush wallet balances are independently escrow-protected and insured. Read each campaign’s agreement and risk disclosure before investing.',
  },
};

export const DEFAULT_FAQS = [
  { q: 'What is a push campaign?', a: 'A push campaign funds a defined product activity, such as sourcing and selling a batch of goods. Each campaign has its own agreement, duration, expected return, funding target and risk disclosure.' },
  { q: 'Are returns guaranteed?', a: 'Expected returns are estimates based on the campaign plan. Settlements are calculated from the campaign’s approved financial records.' },
  { q: 'How do deposits work?', a: 'Deposits are assisted. You open a deposit chat, arrange payment with our finance team and submit your payment reference. Your balance is credited only after the funds are verified.' },
  { q: 'When do I need to verify my identity?', a: 'Identity verification (KYC) is required before your first withdrawal. You can browse and invest before completing it, subject to applicable law.' },
  { q: 'Can I cancel an investment?', a: 'Yes. Within 48 hours of confirming, eligible investments can be cancelled and your principal is returned to your available balance. After that you can request cancellation for manual review.' },
  { q: 'Do I need a premium plan to invest?', a: 'No. Deposits, withdrawals, investments, transfers, referrals and support are free features. Premium plans only unlock the advanced seller tools.' },
];

export const DEFAULT_TESTIMONIALS = Array.from({ length: 11 }, (_, i) => ({
  id: `test${i + 1}`,
  video: `/videos/test${i + 1}.mp4`,
  name: '',
  location: '',
  text: '',
}));
