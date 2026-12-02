import {
  LayoutDashboard, Layers, History, Bookmark, BadgeDollarSign, FolderClock, ArrowDownToLine, ListChecks, ArrowLeftRight, ReceiptText,
  CalendarCheck2, Users, Award, Gift, User, ShieldCheck, Settings, BadgeCheck, Headset, LogOut, Crown, Wrench, Bell, Ban, Flag, Scale, CreditCard,
} from 'lucide-react';

/** Member drawer / sidebar sections (spec §26, exact grouping). */
export const MEMBER_NAV = [
  { title: 'nav.overview', items: [{ to: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard, end: true }] },
  {
    title: 'nav.campaigns',
    items: [
      { to: '/dashboard/campaigns', label: 'nav.pushCampaigns', icon: Layers },
      { to: '/dashboard/investments', label: 'nav.campaignsHistory', icon: History },
      { to: '/dashboard/watchlist', label: 'nav.watchlist', icon: Bookmark },
      { to: '/dashboard/payouts', label: 'nav.payoutHistory', icon: CalendarCheck2 },
    ],
  },
  {
    title: 'nav.money',
    items: [
      { to: '/dashboard/deposit', label: 'nav.addFunds', icon: BadgeDollarSign },
      { to: '/dashboard/deposits', label: 'nav.fundHistory', icon: FolderClock },
      { to: '/dashboard/withdraw', label: 'nav.withdraw', icon: ArrowDownToLine },
      { to: '/dashboard/withdrawals', label: 'nav.withdrawalHistory', icon: ListChecks },
      { to: '/dashboard/transfer', label: 'nav.transfer', icon: ArrowLeftRight },
      { to: '/dashboard/transfers', label: 'nav.transferHistory', icon: History },
      { to: '/dashboard/transactions', label: 'nav.transactions', icon: ReceiptText },
    ],
  },
  {
    title: 'nav.growth',
    items: [
      { to: '/dashboard/referrals', label: 'nav.referrals', icon: Users, end: true },
      { to: '/dashboard/referrals/badges', label: 'nav.referralBadges', icon: Award },
      { to: '/dashboard/referrals/history', label: 'nav.referralHistory', icon: Gift },
    ],
  },
  {
    title: 'nav.account',
    items: [
      { to: '/dashboard/profile', label: 'nav.profile', icon: User },
      { to: '/dashboard/security', label: 'nav.twoFactor', icon: ShieldCheck },
      { to: '/dashboard/settings', label: 'nav.settings', icon: Settings },
      { to: '/dashboard/verification', label: 'nav.verification', icon: BadgeCheck },
      { to: '/dashboard/notifications', label: 'nav.notifications', icon: Bell },
      { to: '/dashboard/support', label: 'nav.support', icon: Headset },
      { to: '/dashboard/disputes', label: 'nav.disputes', icon: Scale },
      { to: '/dashboard/reports', label: 'nav.myReports', icon: Flag },
      { to: '/dashboard/blocked', label: 'nav.blocked', icon: Ban },
      { action: 'logout', label: 'nav.logout', icon: LogOut },
    ],
  },
  {
    title: null,
    items: [
      { to: '/dashboard/seller-tools?upgrade=1', label: 'nav.upgrade', icon: Crown, highlight: true },
      { to: '/dashboard/seller-tools', label: 'nav.sellerTools', icon: Wrench },
      { to: '/dashboard/subscriptions', label: 'nav.subscriptionHistory', icon: CreditCard },
    ],
  },
];
