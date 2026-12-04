import {
  Activity, BadgeCheck, BarChart3, BookOpenCheck, Coins, FileClock, FileText, Flag, Gauge, Headset, Landmark, Layers, ListChecks, MessagesSquare,
  Percent, Scale, ScrollText, Settings, ShieldAlert, Ticket, Undo2, UserCog, Users, Wallet, ArrowLeftRight, Crown, Gift, Megaphone, Mail,
} from 'lucide-react';

/** perm: required permission key ('super' = Super Admin only). The API enforces the same rules. */
export const ADMIN_NAV = [
  { title: 'Overview', items: [{ to: '/admin', label: 'Dashboard', icon: Gauge, end: true, perm: 'dashboard.view' }, { to: '/admin/analytics', label: 'Analytics', icon: BarChart3, perm: 'analytics.view' }] },
  { title: 'Members', items: [{ to: '/admin/members', label: 'Members', icon: Users, perm: 'members.view' }, { to: '/admin/emails', label: 'Send email', icon: Mail, perm: 'members.manage' }, { to: '/admin/kyc', label: 'KYC reviews', icon: BadgeCheck, perm: 'super' }, { to: '/admin/kyc/access-history', label: 'KYC access history', icon: FileClock, perm: 'super' }] },
  {
    title: 'Finance',
    items: [
      { to: '/admin/deposits', label: 'Deposits', icon: Wallet, perm: 'finance.view' },
      { to: '/admin/withdrawals', label: 'Withdrawals', icon: ListChecks, perm: 'finance.view' },
      { to: '/admin/transfers', label: 'Transfers', icon: ArrowLeftRight, perm: 'finance.view' },
      { to: '/admin/ledger', label: 'Ledger & reconciliation', icon: BookOpenCheck, perm: 'ledger.view' },
      { to: '/admin/currencies', label: 'Currencies & rates', icon: Coins, perm: 'currencies.view' },
      { to: '/admin/fees', label: 'Fees & payout methods', icon: Percent, perm: 'fees.view' },
    ],
  },
  { title: 'Campaigns', items: [{ to: '/admin/campaigns', label: 'Campaigns', icon: Layers, perm: 'campaigns.view' }, { to: '/admin/cancellations', label: 'Cancellation requests', icon: Undo2, perm: 'campaigns.view' }] },
  { title: 'Growth', items: [{ to: '/admin/referrals', label: 'Referral programme', icon: Gift, perm: 'referrals.view' }, { to: '/admin/subscriptions', label: 'Seller tool plans', icon: Crown, perm: 'subscriptions.view' }] },
  {
    title: 'Support & cases',
    items: [
      { to: '/admin/support', label: 'Live chat', icon: MessagesSquare, perm: 'support.view' },
      { to: '/admin/tickets', label: 'Tickets', icon: Ticket, perm: 'support.view' },
      { to: '/admin/reports', label: 'Member reports', icon: Flag, perm: 'reports.view' },
      { to: '/admin/disputes', label: 'Disputes', icon: Scale, perm: 'disputes.view' },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/admin/security', label: 'Security & restrictions', icon: ShieldAlert, perm: 'security.view' },
      { to: '/admin/cms', label: 'Content & SEO', icon: FileText, perm: 'cms.view' },
      { to: '/admin/announcements', label: 'Announcements', icon: Megaphone, perm: 'announcements.manage' },
      { to: '/admin/admins', label: 'Admins & roles', icon: UserCog, perm: 'super' },
      { to: '/admin/audit', label: 'Audit log', icon: ScrollText, perm: 'audit.view' },
      { to: '/admin/monitoring', label: 'Monitoring', icon: Activity, perm: 'monitoring.view' },
      { to: '/admin/settings', label: 'Platform settings', icon: Settings, perm: 'super' },
    ],
  },
];

export const ALL_PERMISSIONS = [
  'dashboard.view', 'analytics.view', 'members.view', 'members.manage', 'finance.view', 'finance.approve', 'finance.reject', 'ledger.view',
  'currencies.view', 'currencies.manage', 'fees.view', 'fees.manage', 'campaigns.view', 'campaigns.create', 'campaigns.edit', 'campaigns.submit',
  'campaigns.delete_draft', 'campaign_expenses.submit', 'campaign_expenses.verify', 'referrals.view', 'referrals.investigate', 'subscriptions.view',
  'subscriptions.manage', 'support.view', 'support.reply', 'support.assign', 'support.identity_verify', 'reports.view', 'reports.investigate',
  'disputes.view', 'disputes.investigate', 'security.view', 'cms.view', 'cms.edit', 'cms.publish', 'announcements.manage', 'audit.view', 'monitoring.view', 'integrations.manage',
];

export const ROLE_PRESETS = {
  'Finance Admin': ['dashboard.view', 'finance.view', 'ledger.view', 'currencies.view', 'fees.view', 'campaign_expenses.verify', 'disputes.view', 'disputes.investigate'],
  'KYC Admin': ['dashboard.view', 'members.view'],
  'Support Admin': ['dashboard.view', 'members.view', 'support.view', 'support.reply', 'support.assign', 'support.identity_verify', 'reports.view', 'reports.investigate'],
  'Campaign Admin': ['dashboard.view', 'campaigns.view', 'campaigns.create', 'campaigns.edit', 'campaigns.submit', 'campaigns.delete_draft', 'campaign_expenses.submit'],
  'Referral Admin': ['dashboard.view', 'referrals.view', 'referrals.investigate'],
  'Subscription Admin': ['dashboard.view', 'subscriptions.view', 'subscriptions.manage', 'members.view'],
  'Integration Admin': ['dashboard.view', 'integrations.manage', 'monitoring.view'],
};
