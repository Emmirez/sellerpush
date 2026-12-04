import { Router } from 'express';
import { ah } from '../utils/errors.js';
import { requireAdmin, requirePerm, requireSuper, requirePassword } from '../middleware/auth.js';
import { upload, uploadMedia, parseMultipartJson } from '../middleware/common.js';
import * as fin from '../controllers/admin/financeController.js';
import * as camp from '../controllers/admin/campaignController.js';
import * as campPerf from '../controllers/admin/campaignPerformanceController.js';
import * as mem from '../controllers/admin/memberController.js';
import * as memail from '../controllers/admin/memberEmailController.js';
import * as sup from '../controllers/admin/supportController.js';
import * as gro from '../controllers/admin/growthController.js';
import * as sys from '../controllers/admin/systemController.js';
import { menuCounts } from '../controllers/admin/menuCountsController.js';
import * as ann from '../controllers/admin/announcementController.js';

/**
 * Every admin route checks permissions server-side. Financial actions also require the admin's password.
 * Note: multipart routes parse the body first so requirePassword can read it.
 */
const r = Router();
const mp = [upload.any(), parseMultipartJson];
r.use(requireAdmin);

// Overview & analytics (all admins may view analytics)
r.get('/overview', requirePerm('dashboard.view'), ah(fin.overview));
r.get('/analytics', ah(sys.analytics));

// Members
r.get('/member-emails', requirePerm('members.manage'), ah(memail.list));
r.post('/member-emails', requirePerm('members.manage'), ah(memail.send));
r.delete('/member-emails/:id', requirePerm('members.manage'), ah(memail.remove));
r.get('/members', requirePerm('members.view'), ah(mem.list));
r.get('/members/:id', requirePerm('members.view'), ah(mem.get));
r.get('/members/:id/transactions', requirePerm('members.view', 'finance.view'), ah(mem.memberTransactions));
r.post('/members/:id/subscriptions', requirePerm('subscriptions.manage'), requirePassword, ah((req, res) => { req.params.action = 'subscriptions'; return mem.action(req, res); }));
r.post('/members/:id/deletion', requireSuper, requirePassword, ah((req, res) => { req.params.action = 'deletion'; return mem.action(req, res); }));
r.post('/members/:id/restrictions/:rid/lift', requirePerm('members.manage'), ah(mem.liftRestriction));
r.post('/members/:id/warnings/:wid/resolve', requirePerm('members.manage'), ah(mem.resolveWarning));
r.post('/members/:id/:action', requirePerm('members.manage', 'support.identity_verify'), ah(mem.action));

// Finance queues
r.get('/deposits', requirePerm('finance.view'), ah(fin.queue('deposit')));
r.get('/withdrawals', requirePerm('finance.view'), ah(fin.queue('withdrawal')));
r.get('/transfers', requirePerm('finance.view'), ah(fin.queue('transfer')));
r.get('/transactions/:id', requirePerm('finance.view'), ah(fin.txDetail));
r.post('/deposits/:id/:action', requirePerm('finance.approve', 'finance.reject'), ...mp, requirePassword, ah(fin.depositAction));
r.post('/withdrawals/:id/:action', requirePerm('finance.approve', 'finance.reject'), ...mp, requirePassword, ah(fin.withdrawalAction));
r.post('/transfers/:id/:action', requirePerm('finance.approve'), ...mp, requirePassword, ah(fin.transferAction));

// Ledger
r.get('/ledger', requirePerm('ledger.view'), ah(fin.ledger));
r.get('/reconciliation', requirePerm('ledger.view'), ah(fin.reconciliation));
r.post('/reconciliation/run', requirePerm('ledger.view'), ah(fin.runReconciliation));
r.post('/reconciliation/discrepancies/:id/resolve', requireSuper, ...mp, requirePassword, ah(fin.resolveDiscrepancy));
r.get('/adjustments', requirePerm('ledger.view'), ah(fin.listAdjustments));
r.post('/adjustments', requireSuper, ...mp, requirePassword, ah(fin.createAdjustment));
r.post('/reversals', requireSuper, ...mp, requirePassword, ah(fin.createReversal));

// Currencies & fees
r.get('/currencies', requirePerm('currencies.view'), ah(fin.listCurrencies));
r.post('/currencies', requirePerm('currencies.manage'), ah(fin.addCurrency));
r.post('/currencies/reorder', requirePerm('currencies.manage'), ah(fin.reorderCurrencies));
r.post('/currencies/refresh-rates', requirePerm('currencies.manage'), ah(fin.refreshCurrencyRates));
r.patch('/currencies/:code', requirePerm('currencies.manage'), ah(fin.updateCurrency));
r.post('/currencies/:code/override', requirePerm('currencies.manage'), requirePassword, ah(fin.overrideRate));
r.post('/currencies/:code/restore-rate', requirePerm('currencies.manage'), ah(fin.restoreRate));
r.get('/fees', requirePerm('fees.view'), ah(fin.getFees));
r.put('/fees/:type', requirePerm('fees.manage'), ah(fin.setFee));
r.get('/withdrawal-methods', requirePerm('fees.view'), ah(fin.listMethods));
r.post('/withdrawal-methods', requirePerm('fees.manage'), ah(fin.saveMethod));
r.patch('/withdrawal-methods/:id', requirePerm('fees.manage'), ah(fin.saveMethod));

// Campaigns
r.get('/campaigns/meta', requirePerm('campaigns.view'), ah(camp.meta));
r.get('/campaigns', requirePerm('campaigns.view'), ah(camp.list));
r.post('/campaigns', requirePerm('campaigns.create'), ...mp, ah(camp.create));
r.get('/campaigns/:id', requirePerm('campaigns.view'), ah(camp.get));
r.patch('/campaigns/:id', requirePerm('campaigns.edit'), ...mp, ah(camp.update));
r.delete('/campaigns/:id', requirePerm('campaigns.delete_draft'), ah(camp.remove));
r.delete('/campaigns/:id/cancelled', requireSuper, requirePassword, ah(camp.removeCancelled));
r.get('/campaigns/:id/investments', requirePerm('campaigns.view'), ah(camp.investments));
r.get('/campaigns/:id/accounting', requirePerm('campaigns.view', 'ledger.view'), ah(camp.accounting));
r.post('/campaigns/:id/profit-adjustments', requireSuper, ...mp, requirePassword, ah(camp.profitAdjustment));
r.get('/campaigns/:id/settlements', requirePerm('campaigns.view', 'ledger.view'), ah(camp.settlements));
r.post('/campaigns/:id/settlements/calculate', requireSuper, ah(camp.calculate));
r.post('/campaigns/:id/settlements/approve', requireSuper, requirePassword, ah(camp.approve));
r.post('/campaigns/:id/settlements/resolution', requireSuper, ...mp, requirePassword, ah(camp.resolution));
r.post('/campaigns/:id/:type(expenses|revenue)', requirePerm('campaign_expenses.submit'), ...mp, requirePassword, ah(camp.addEntry));
r.get('/campaigns/:id/performance', requirePerm('campaigns.view'), ah(campPerf.performance));
r.post('/campaigns/:id/performance/metrics', requirePerm('campaign_expenses.submit'), ah(campPerf.addMetric));
r.delete('/campaigns/:id/performance/metrics/:mid', requirePerm('campaign_expenses.submit'), ah(campPerf.deleteMetric));
r.post('/campaigns/:id/performance/import', requirePerm('campaign_expenses.submit'), ...mp, requirePassword, ah(campPerf.importCsv));
r.post('/campaigns/:id/performance/approve-sales', requirePerm('campaign_expenses.verify'), requirePassword, ah(campPerf.approveRecordedSales));
r.post('/campaigns/:id/:type(expenses|revenue)/:eid/:action', requirePerm('campaign_expenses.verify'), ...mp, requirePassword, ah(camp.entryAction));
r.post('/campaigns/:id/cancel', requireSuper, requirePassword, ah((req, res) => { req.params.action = 'cancel'; return camp.action(req, res); }));
r.post('/campaigns/:id/:action', requirePerm('campaigns.view'), ah(camp.action));
r.get('/investments/cancellations', requirePerm('campaigns.view'), ah(camp.cancellations));
r.post('/investments/cancellations/:id/:decision(approve|reject)', requireSuper, requirePassword, ah(camp.decideCancellation));

// Referrals & subscriptions
r.get('/referrals/settings', requirePerm('referrals.view'), ah(gro.settings));
r.put('/referrals/settings', requireSuper, ah(gro.saveSettings));
r.post('/referrals/programme/:action', requireSuper, ah(gro.programme));
r.get('/referrals/terms', requirePerm('referrals.view'), ah(gro.terms));
r.post('/referrals/terms', requireSuper, ah(gro.publishTerms));
r.get('/referrals/bonuses', requirePerm('referrals.view'), ah(gro.bonuses));
r.post('/referrals/bonuses/:id/:action', requireSuper, requirePassword, ah(gro.bonusAction));
r.get('/referrals/flags', requirePerm('referrals.view'), ah(gro.flags));
r.post('/referrals/flags/:id/decide', requireSuper, ...mp, requirePassword, ah((req, res) => { req.params.action = 'decide'; return gro.flagAction(req, res); }));
r.post('/referrals/flags/:id/findings', requirePerm('referrals.investigate'), ...mp, ah((req, res) => { req.params.action = 'findings'; return gro.flagAction(req, res); }));
r.get('/referrals/analytics', requirePerm('referrals.view'), ah(gro.analytics));
r.get('/referrals/analytics/export', requireSuper, ah(gro.exportAnalytics));
r.get('/subscription-plans', requirePerm('subscriptions.view'), ah(gro.plans));
r.post('/subscription-plans', requireSuper, ah(gro.savePlan));
r.patch('/subscription-plans/:id', requireSuper, ah(gro.savePlan));
r.get('/subscriptions', requirePerm('subscriptions.view'), ah(gro.subscriptions));

// KYC — Super Admin only (KYC Admin role has no access to applications or documents)
r.get('/kyc/stats', requireSuper, ah(mem.kycStats));
r.get('/kyc/access-logs', requireSuper, ah(mem.kycAccessLogs));
r.get('/kyc', requireSuper, ah(mem.kycList));
r.get('/kyc/:id', requireSuper, ah(mem.kycGet));
r.get('/kyc/:id/documents/:docId', requireSuper, ah(mem.kycDocument));
r.post('/kyc/:id/:action', requireSuper, ah(mem.kycAction));

// Support
r.get('/support/chats', requirePerm('support.view'), ah(sup.chats));
r.get('/support/unread-count', requirePerm('support.view'), ah(sup.unreadCount));
r.get('/menu-counts', ah(menuCounts));
r.get('/announcements', ah(ann.list));
r.post('/announcements', ah(ann.create));
r.patch('/announcements/:id', ah(ann.update));
r.post('/announcements/:id/end', ah(ann.end));
r.delete('/announcements/:id', ah(ann.remove));
r.get('/support/chats/:id', requirePerm('support.view'), ah(sup.getChat));
r.patch('/support/chats/:id', requirePerm('support.view'), ah(sup.updateChat));
r.post('/support/chats/:id/messages', requirePerm('support.reply'), ...mp, ah(sup.postChatMessage));
r.post('/support/chats/:id/read', requirePerm('support.view'), ah(sup.readChat));
r.post('/support/presence', requirePerm('support.view'), ah(sup.presence));
r.get('/tickets', requirePerm('support.view'), ah(sup.tickets));
r.get('/tickets/:id', requirePerm('support.view'), ah(sup.getTicket));
r.patch('/tickets/:id', requirePerm('support.view'), ah(sup.updateTicket));
r.post('/tickets/:id/replies', requirePerm('support.reply'), ...mp, ah(sup.replyTicket));
for (const kind of ['reports', 'disputes']) {
  r.get(`/${kind}`, requirePerm(`${kind}.view`), ah(sup.caseList(kind)));
  r.get(`/${kind}/:id`, requirePerm(`${kind}.view`), ah(sup.caseGet(kind)));
  const pw = kind === 'disputes' ? [requirePassword] : [];
  r.post(`/${kind}/:id/:action(decide|freeze|release)`, requireSuper, ...mp, ...pw, ah(sup.caseAction(kind)));
  r.post(`/${kind}/:id/:action`, requirePerm(`${kind}.view`), ...mp, ah(sup.caseAction(kind)));
}

// System
r.get('/security/events', requirePerm('security.view'), ah(sys.securityEvents));
r.get('/security/restrictions', requirePerm('security.view'), ah(sys.restrictions));
r.get('/security/rules', requirePerm('security.view'), ah(sys.getRules));
r.put('/security/rules', requireSuper, ah(sys.saveRules));
r.get('/admins', requireSuper, ah(sys.admins));
r.post('/admins', requireSuper, ah(sys.createAdmin));
r.patch('/admins/:id', requireSuper, ah(sys.updateAdmin));
r.get('/audit', requirePerm('audit.view'), ah(sys.auditLog));
r.get('/settings', requireSuper, ah(sys.getSettings));
r.put('/settings', requireSuper, ah(sys.saveSettings));
r.get('/maintenance', requireSuper, ah(sys.getMaintenance));
r.put('/maintenance', requireSuper, ah(sys.saveMaintenance));
r.get('/backups', requireSuper, ah(sys.backups));
r.post('/backups/run', requireSuper, ah(sys.backupNow));
r.post('/backups/restore-test', requireSuper, ah(sys.backupRestoreTest));
r.post('/backups/:id/restore', requireSuper, requirePassword, ah(sys.backupRestore));
r.get('/monitoring/health', requirePerm('monitoring.view'), ah(sys.health));
r.get('/monitoring/errors', requirePerm('monitoring.view'), ah(sys.errors));
r.get('/notifications/deliveries', requirePerm('monitoring.view'), ah(sys.deliveries));
r.post('/notifications/deliveries/:id/retry', requirePerm('monitoring.view'), ah(sys.retry));

// CMS
r.get('/cms', requirePerm('cms.view'), ah(sys.cms));
r.put('/cms/sections', requirePerm('cms.edit'), ah(sys.saveSections));
r.post('/cms/publish', requirePerm('cms.publish'), ah(sys.publish));
r.get('/cms/versions', requirePerm('cms.view'), ah(sys.versions));
r.post('/cms/versions/:id/restore', requirePerm('cms.publish'), ah(sys.restoreVersion));
r.post('/cms/media', requirePerm('cms.edit'), uploadMedia.any(), ah(sys.uploadMedia));
r.get('/cms/seo', requirePerm('cms.view'), ah(sys.getSeo));
r.put('/cms/seo', requirePerm('cms.edit'), ah(sys.saveSeo));
r.get('/cms/legal/:slug', requirePerm('cms.view'), ah(sys.getLegal));
r.put('/cms/legal/:slug', requirePerm('cms.edit'), ah(sys.saveLegal));
r.get('/cms/collections/:name', requirePerm('cms.view'), ah(sys.listCollection));
r.post('/cms/collections/:name/reorder', requirePerm('cms.edit'), ah(sys.reorderItems));
r.post('/cms/collections/:name', requirePerm('cms.edit'), ah(sys.createItem));
r.patch('/cms/collections/:name/:id', requirePerm('cms.edit'), ah(sys.updateItem));
r.delete('/cms/collections/:name/:id', requirePerm('cms.edit'), ah(sys.deleteItem));

export default r;
