import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PageLoader } from './components/ui/States.jsx';
import { RequireAdmin, RequireAuth, RequireGuest } from './components/guards/Guards.jsx';
import MaintenanceGate from './components/guards/MaintenanceGate.jsx';
import GoogleTranslate from './components/shared/GoogleTranslate.jsx';
import TelegramButton from './components/shared/Telegram.jsx';
import { track } from './services/analytics.js';

const L = (fn) => lazy(fn);

// Public
const LandingPage = L(() => import('./pages/public/LandingPage.jsx'));
const LegalPage = L(() => import('./pages/public/LegalPage.jsx'));
const ContactPage = L(() => import('./pages/public/ContactPage.jsx'));
const NotFoundPage = L(() => import('./pages/public/NotFoundPage.jsx'));
// Auth
const LoginPage = L(() => import('./pages/auth/LoginPage.jsx'));
const RegisterPage = L(() => import('./pages/auth/RegisterPage.jsx'));
const VerifyEmailPage = L(() => import('./pages/auth/VerifyEmailPage.jsx'));
const ForgotPasswordPage = L(() => import('./pages/auth/ForgotPasswordPage.jsx'));
const ResetPasswordPage = L(() => import('./pages/auth/ResetPasswordPage.jsx'));
// Member
const DashboardLayout = L(() => import('./layouts/DashboardLayout.jsx'));
const HomePage = L(() => import('./pages/dashboard/HomePage.jsx'));
const CampaignsPage = L(() => import('./pages/dashboard/campaigns/CampaignsPage.jsx'));
const CampaignDetailPage = L(() => import('./pages/dashboard/campaigns/CampaignDetailPage.jsx'));
const WatchlistPage = L(() => import('./pages/dashboard/campaigns/WatchlistPage.jsx'));
const HistoryPage = L(() => import('./pages/dashboard/history/HistoryPage.jsx'));
const AllTransactionsPage = L(() => import('./pages/dashboard/history/AllTransactionsPage.jsx'));
const DepositPage = L(() => import('./pages/dashboard/money/DepositPage.jsx'));
const WithdrawPage = L(() => import('./pages/dashboard/money/WithdrawPage.jsx'));
const TransferPage = L(() => import('./pages/dashboard/money/TransferPage.jsx'));
const ReferralsPage = L(() => import('./pages/dashboard/referrals/ReferralsPage.jsx'));
const BadgesPage = L(() => import('./pages/dashboard/referrals/BadgesPage.jsx'));
const SellerToolsPage = L(() => import('./pages/dashboard/seller/SellerToolsPage.jsx'));
const ProfilePage = L(() => import('./pages/dashboard/account/ProfilePage.jsx'));
const SettingsPage = L(() => import('./pages/dashboard/account/SettingsPage.jsx'));
const TwoFactorPage = L(() => import('./pages/dashboard/account/TwoFactorPage.jsx'));
const KycPage = L(() => import('./pages/dashboard/account/KycPage.jsx'));
const BlockedPage = L(() => import('./pages/dashboard/account/BlockedPage.jsx'));
const MyReportsPage = L(() => import('./pages/dashboard/account/MyReportsPage.jsx'));
const PublicProfilePage = L(() => import('./pages/dashboard/account/PublicProfilePage.jsx'));
const NotificationsPage = L(() => import('./pages/dashboard/NotificationsPage.jsx'));
const SupportPage = L(() => import('./pages/dashboard/support/SupportPage.jsx'));
const TicketPage = L(() => import('./pages/dashboard/support/TicketPage.jsx'));
const DisputesPage = L(() => import('./pages/dashboard/support/DisputesPage.jsx'));
// Admin
const AdminLayout = L(() => import('./layouts/AdminLayout.jsx'));
const AdminOverview = L(() => import('./pages/admin/AdminOverview.jsx'));
const AdminMembers = L(() => import('./pages/admin/members/AdminMembers.jsx'));
const AdminSendEmail = L(() => import('./pages/admin/members/AdminSendEmail.jsx'));
const AdminMemberDetail = L(() => import('./pages/admin/members/AdminMemberDetail.jsx'));
const AdminFinanceQueue = L(() => import('./pages/admin/finance/AdminFinanceQueue.jsx'));
const AdminLedger = L(() => import('./pages/admin/finance/AdminLedger.jsx'));
const AdminCurrencies = L(() => import('./pages/admin/finance/AdminCurrencies.jsx'));
const AdminFees = L(() => import('./pages/admin/finance/AdminFees.jsx'));
const AdminCampaigns = L(() => import('./pages/admin/campaigns/AdminCampaigns.jsx'));
const AdminCampaignEditor = L(() => import('./pages/admin/campaigns/AdminCampaignEditor.jsx'));
const AdminCampaignDetail = L(() => import('./pages/admin/campaigns/AdminCampaignDetail.jsx'));
const AdminCancellations = L(() => import('./pages/admin/campaigns/AdminCancellations.jsx'));
const AdminReferrals = L(() => import('./pages/admin/referrals/AdminReferrals.jsx'));
const AdminSubscriptions = L(() => import('./pages/admin/AdminSubscriptions.jsx'));
const AdminKyc = L(() => import('./pages/admin/kyc/AdminKyc.jsx'));
const AdminKycAccess = L(() => import('./pages/admin/kyc/AdminKycAccess.jsx'));
const AdminSupport = L(() => import('./pages/admin/support/AdminSupport.jsx'));
const AdminTickets = L(() => import('./pages/admin/support/AdminTickets.jsx'));
const AdminCases = L(() => import('./pages/admin/support/AdminCases.jsx'));
const AdminSecurity = L(() => import('./pages/admin/system/AdminSecurity.jsx'));
const AdminAdmins = L(() => import('./pages/admin/system/AdminAdmins.jsx'));
const AdminAudit = L(() => import('./pages/admin/system/AdminAudit.jsx'));
const AdminAnnouncements = L(() => import('./pages/admin/system/AdminAnnouncements.jsx'));
const AdminCms = L(() => import('./pages/admin/cms/AdminCms.jsx'));
const AdminAnalytics = L(() => import('./pages/admin/system/AdminAnalytics.jsx'));
const AdminSettings = L(() => import('./pages/admin/system/AdminSettings.jsx'));
const AdminMonitoring = L(() => import('./pages/admin/system/AdminMonitoring.jsx'));

function PageViews() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (!pathname.startsWith('/admin')) track('page_view');
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <MaintenanceGate>
    <PageViews />
    <GoogleTranslate />
      <TelegramButton /> 
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/legal/:slug" element={<LegalPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route element={<RequireGuest />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

          <Route element={<RequireAuth />}>
            <Route path="/u/:username" element={<PublicProfilePage />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<HomePage />} />
              <Route path="campaigns" element={<CampaignsPage />} />
              <Route path="campaigns/:id" element={<CampaignDetailPage />} />
              <Route path="watchlist" element={<WatchlistPage />} />
              <Route path="investments" element={<HistoryPage kind="investment" />} />
              <Route path="payouts" element={<HistoryPage kind="payout" />} />
              <Route path="deposit" element={<DepositPage />} />
              <Route path="deposits" element={<HistoryPage kind="deposit" />} />
              <Route path="withdraw" element={<WithdrawPage />} />
              <Route path="withdrawals" element={<HistoryPage kind="withdrawal" />} />
              <Route path="transfer" element={<TransferPage />} />
              <Route path="transfers" element={<HistoryPage kind="transfer" />} />
              <Route path="transactions" element={<AllTransactionsPage />} />
              <Route path="referrals" element={<ReferralsPage />} />
              <Route path="referrals/badges" element={<BadgesPage />} />
              <Route path="referrals/history" element={<HistoryPage kind="referral_bonus" />} />
              <Route path="seller-tools" element={<SellerToolsPage />} />
              <Route path="seller-tools/:tool" element={<SellerToolsPage />} />
              <Route path="subscriptions" element={<HistoryPage kind="subscription" />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="security" element={<TwoFactorPage />} />
              <Route path="verification" element={<KycPage />} />
              <Route path="blocked" element={<BlockedPage />} />
              <Route path="reports" element={<MyReportsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="support" element={<SupportPage />} />
              <Route path="support/tickets/:id" element={<TicketPage />} />
              <Route path="disputes" element={<DisputesPage />} />
            </Route>
          </Route>

          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="members" element={<AdminMembers />} />
              <Route path="emails" element={<AdminSendEmail />} />
              <Route path="members/:id" element={<AdminMemberDetail />} />
              <Route path="deposits" element={<AdminFinanceQueue kind="deposit" />} />
              <Route path="withdrawals" element={<AdminFinanceQueue kind="withdrawal" />} />
              <Route path="transfers" element={<AdminFinanceQueue kind="transfer" />} />
              <Route path="ledger" element={<AdminLedger />} />
              <Route path="currencies" element={<AdminCurrencies />} />
              <Route path="fees" element={<AdminFees />} />
              <Route path="campaigns" element={<AdminCampaigns />} />
              <Route path="campaigns/new" element={<AdminCampaignEditor />} />
              <Route path="campaigns/:id/edit" element={<AdminCampaignEditor />} />
              <Route path="campaigns/:id" element={<AdminCampaignDetail />} />
              <Route path="cancellations" element={<AdminCancellations />} />
              <Route path="referrals" element={<AdminReferrals />} />
              <Route path="subscriptions" element={<AdminSubscriptions />} />
              <Route path="kyc" element={<AdminKyc />} />
              <Route path="kyc/access-history" element={<AdminKycAccess />} />
              <Route path="support" element={<AdminSupport />} />
              <Route path="tickets" element={<AdminTickets />} />
              <Route path="reports" element={<AdminCases kind="reports" />} />
              <Route path="disputes" element={<AdminCases kind="disputes" />} />
              <Route path="security" element={<AdminSecurity />} />
              <Route path="admins" element={<AdminAdmins />} />
              <Route path="audit" element={<AdminAudit />} />
              <Route path="announcements" element={<AdminAnnouncements />} />
              <Route path="cms" element={<AdminCms />} />
              <Route path="analytics" element={<AdminAnalytics />} />
              <Route path="settings" element={<AdminSettings />} />
              <Route path="monitoring" element={<AdminMonitoring />} />
            </Route>
          </Route>

          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </MaintenanceGate>
  );
}
