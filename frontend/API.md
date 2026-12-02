# SellerPush API contract (used by this frontend)

Base: `VITE_API_URL` (default `/api/v1`). JSON unless noted *(multipart)*. Auth = httpOnly session cookie.
Headers on every call: `X-Device-Id`, `X-Requested-With: SellerPush`, `Accept-Language`.
Errors: `{ message, code?, fields? }`. Lists: `?q&page&limit&sort&from&to&status…` → `{ items, page, pages, total }`.
`SEC` = sensitive-action body `{ password, totp }` or `{ password, recoveryCode }`. `PW` = admin `{ password }`.

## Public
| Method | Path | Notes |
|---|---|---|
| GET | /public/status | `{ maintenance:{enabled,title,message,showCountdown,endsAt}, bypass }` |
| GET | /public/content?preview=1 | `{ sections[{key,order,visible,custom,data}], categories, testimonials, reviews, faqs, ticker{visible,speedSeconds,items[]}, seo{home…} }` (preview = draft, admins only) |
| GET | /public/legal/:slug | `{ page{title,body,version,updatedAt} }` |
| GET | /public/currencies | active currencies **without rates** (registration) |
| POST | /public/analytics | consent-gated page/event tracking |
| POST | /monitoring/client-errors | frontend error reports |

## Auth
| POST /auth/register | name, username, email, password, country, currency, language, referralCode?, onboarding{market,objective,businessModel,budget}, acceptedTerms |
|---|---|
| GET /auth/username-available?username | `{ available }` (case-insensitive) |
| POST /auth/verify-email | `{ email, code }` → `{ user }` (signs in) · 15 min expiry, 10 bad attempts → 30 min lock (`code:'LOCKED', retryAfterMinutes`) |
| POST /auth/resend-verification | `{ email }` (30 s throttle) |
| POST /auth/login | `{ identifier, password, captchaId?, captchaAnswer? }` → `{ user }` or `{ next:'verify_device', challengeId, email }` or `{ next:'device_limit', challengeId, devices[] }` or `{ next:'verify_email', email }`; errors `CAPTCHA_REQUIRED` (+`captcha{id,question|svg}`), `LOCKED` |
| POST /auth/verify-device | `{ challengeId, code }` · POST /auth/resend-device-code `{ challengeId }` |
| POST /auth/remove-device | `{ challengeId, deviceId }` → continues login |
| POST /auth/logout · GET /auth/me | |
| POST /auth/forgot-password · POST /auth/reset-password | `{ email }` · `{ token, password }` (single use, expires, kills sessions) |
| POST /auth/2fa/setup `{password}` → `{otpauthUrl, secret}` · /auth/2fa/enable `{code}` → `{user, recoveryCodes[15]}` · /auth/2fa/recovery-codes SEC → `{recoveryCodes}` · /auth/2fa/disable SEC → `{user}` | |

`user` includes: `_id name username email phone role(member|admin|super_admin) permissions[] adminRoleName sellerPushId avatarUrl country status kycStatus twoFactorEnabled recoveryCodesRemaining publicProfile badges[] usernameChangedAt activeWarnings restrictions[] suspension preferences{language,currency,notifications,dashboardLayout{order,hidden},historyView,sidebarCollapsed,worldClockCities} createdAt`.

## Account
PATCH /account/preferences · POST/DELETE /account/avatar *(multipart `avatar`)* · POST /account/password `{currentPassword,newPassword}` ·
POST /account/email/start `{newEmail}+SEC` → `{requestId}` · POST /account/email/confirm `{requestId,currentCode,newCode}` ·
POST /account/phone/start `{phone}` · POST /account/phone/confirm `{code}` · PATCH /account/username · PATCH /account/profile-visibility `{public}` ·
GET /account/devices → `{devices[{id,name,lastActiveAt,current,deviceKey}],limit}` · DELETE /account/devices/:id ·
POST /account/deactivate `{password}` · POST /account/deletion-request `{reason}+SEC` (409 `{blockers[]}`) · GET /account/warnings (active only) ·
GET /account/blocks · POST /account/blocks `{username}` · DELETE /account/blocks/:userId ·
GET /profiles/:username (403/404 if private/blocked/suspended viewer) · POST /profiles/:username/report-avatar ·
GET /reports · POST /reports *(multipart: username, category, description, incidentDate, evidence[])* · DELETE /reports/:id (hide only)

## Money
GET /currencies (with `rate`, `rateUpdatedAt`, `active`) · GET /wallet → `{ wallet{available,invested,referral,reserved} }` · GET /dashboard/summary
GET /deposits/overview → `{instructions,currencies,open[]}` · POST /deposits `{amount,currency}` → `{deposit,chat}` · POST /deposits/:id/evidence *(multipart paymentReference, paidAmount, evidence[])* · POST /deposits/:id/cancel
GET /withdrawals/options → `{methods[],available}` · POST /withdrawals/quote `{methodId,currency,amount}` → `{amountUsd,fee,feeMode,totalDebitUsd,netUsd,estimateLocal}` · POST /withdrawals `{methodId,currency,network,amount,destination,acceptedFee,idempotencyKey}+SEC` · POST /withdrawals/:id/cancel
GET /transfers/recipient?q → `{recipient{_id,name,username,sellerPushId,avatarUrl,country}}` · POST /transfers/quote `{amount}` · POST /transfers `{recipientId,amount,note,acceptedFee,idempotencyKey}+SEC`
GET /transactions (all, `type` filter) · GET /transactions/:id · GET /history/:kind (deposit|withdrawal|investment|transfer|referral_bonus|payout|subscription; `deleted=1` = Recently Deleted) · POST /history/hide|restore `{ids,recordType}` · POST /history/clear-deleted
GET /disputes · POST /disputes *(multipart transactionId, reason, description, evidence[])* · DELETE /disputes/:id (hide)

## Campaigns
GET /campaigns/meta · GET /campaigns (filters: category,targetMarket,minInvestment,maxInvestment,minReturn,maxDuration,minFunded,status; sort: newest|closing_soon|highest_return|lowest_minimum|most_funded|recently_updated) · GET /campaigns/:id → `{campaign,myInvestments}`
POST /campaigns/:id/quote `{amount}` → `{amount,adjusted,returnPct,returnType,compounding,expectedProfit,expectedPayout,fee{amount,mode},totalDebit,startDate,maturityDate,insufficient,agreement{version,text}}`
POST /campaigns/:id/invest `{amount,agreementVersion,acceptedAgreement,idempotencyKey}+SEC` → `{investment}` (`QUOTE_CHANGED` if capacity moved)
GET /investments/:id → `{investment,agreement}` · POST /investments/:id/cancel `{reason}` (auto refund within 48 h, else request)
GET /watchlist · POST/DELETE/PATCH /watchlist/:campaignId (`{alerts}`)

## Referrals · Seller tools · KYC · Support · Notifications
GET /referrals/summary?range · POST /referrals/terms/accept `{version}` · POST /referrals/transfer `{amount}+SEC` · GET /referrals/badges
GET /seller-tools/access · GET /seller-tools/plans · PATCH /seller-tools/auto-renew · GET/POST /seller-tools/:dataset · PATCH/DELETE /seller-tools/:dataset/:id (dataset: sales|inventory|orders|health; 402 `PREMIUM_REQUIRED` when locked)
GET /kyc · POST /kyc *(multipart: country, documentType, fullName, dateOfBirth, documentNumber, address, documentFront, documentBack, selfie, supporting[])*
GET /support/status · GET/POST /support/chats · GET /support/chats/:id → `{chat,messages}` · POST /support/chats/:id/messages *(json or multipart)* · POST /support/chats/:id/read
GET/POST /support/tickets · GET /support/tickets/:id → `{ticket,replies}` · POST /support/tickets/:id/replies
GET /notifications · GET /notifications/unread-count · POST /notifications/read `{ids|all}` · POST /notifications/push-subscriptions
Socket.io events: client `chat:join|chat:leave {chatId}`; server `chat:message`, `chat:read {chatId,at,readerRole}`, `chat:updated`, `support:status {online}`.

## Admin (all server-side permission checked)
Overview/analytics: GET /admin/overview?period · GET /admin/analytics?range
Members: GET /admin/members · GET /admin/members/:id · GET /admin/members/:id/transactions · POST /admin/members/:id/{restrictions|warnings|suspend|reinstate|investment-limit|referral-exceptions|subscriptions(PW)|2fa-reset|device-approvals|deletion(PW)|reactivate|avatar-removal} · POST …/restrictions/:rid/lift · POST …/warnings/:wid/resolve
Finance queues: GET /admin/{deposits|withdrawals|transfers} · GET /admin/transactions/:id · POST /admin/deposits/:id/{approve|reject|investigate|awaiting} · POST /admin/withdrawals/:id/{review|complete|hold|reject|high_value} · POST /admin/transfers/:id/{release|reverse} (all PW)
Ledger: GET /admin/ledger · GET /admin/reconciliation · POST /admin/reconciliation/run · POST /admin/reconciliation/discrepancies/:id/resolve · GET/POST /admin/adjustments · POST /admin/reversals
Currencies/fees: GET/POST /admin/currencies · PATCH /admin/currencies/:code · POST /admin/currencies/reorder · POST /admin/currencies/refresh-rates · POST /admin/currencies/:code/{override|restore-rate} · GET /admin/fees · PUT /admin/fees/:type · GET/POST /admin/withdrawal-methods · PATCH /admin/withdrawal-methods/:id
Campaigns: GET /admin/campaigns/meta · GET/POST /admin/campaigns · GET/PATCH/DELETE /admin/campaigns/:id · POST /admin/campaigns/:id/{submit|approve|reject|publish|pause|resume|close|extend|cancel|approve-change|reject-change|flag|resolve-flag} · GET /admin/campaigns/:id/investments · GET /admin/campaigns/:id/accounting · POST …/expenses · POST …/expenses/:eid/{verify|approve|reject} · POST …/revenue · POST …/revenue/:rid/{approve|reject} · POST …/profit-adjustments · GET …/settlements · POST …/settlements/{calculate|approve|resolution}
Cancellations: GET /admin/investments/cancellations · POST …/:id/{approve|reject}
Referrals: GET/PUT /admin/referrals/settings · POST /admin/referrals/programme/{pause|activate|schedule} · GET/POST /admin/referrals/terms · GET /admin/referrals/bonuses · POST …/:id/{extend|reverse} · GET /admin/referrals/flags · POST …/:id/{findings|decide} · GET /admin/referrals/analytics · GET …/analytics/export (Super Admin, CSV)
Subscriptions: GET/POST /admin/subscription-plans · PATCH /admin/subscription-plans/:id · GET /admin/subscriptions
KYC (Super Admin only): GET /admin/kyc/stats · GET /admin/kyc · GET /admin/kyc/:id · GET /admin/kyc/:id/documents/:docId?action=view|download → `{url}` (logged) · POST /admin/kyc/:id/{start|approve|resubmit|reject|authorise-replacement|investigate|priority} · GET /admin/kyc/access-logs
Support: GET /admin/support/chats · GET/PATCH /admin/support/chats/:id · POST …/messages · POST …/read · POST /admin/support/presence · GET /admin/tickets · GET/PATCH /admin/tickets/:id · POST …/replies
Cases: GET /admin/{reports|disputes} · GET …/:id · POST …/:id/{start|request-info|findings|decide|freeze|release|close}
System: GET /admin/security/{events|restrictions} · GET/PUT /admin/security/rules · GET/POST /admin/admins · PATCH /admin/admins/:id · GET /admin/audit · GET/PUT /admin/settings · GET/PUT /admin/maintenance · GET /admin/backups · POST /admin/backups/{run|restore-test} · POST /admin/backups/:id/restore · GET /admin/monitoring/{health|errors} · GET /admin/notifications/deliveries · POST …/:id/retry
CMS: GET /admin/cms · PUT /admin/cms/sections · POST /admin/cms/publish · GET /admin/cms/versions · POST …/:id/restore · POST /admin/cms/media *(multipart file)* · GET/POST /admin/cms/collections/:name · PATCH/DELETE …/:id · POST …/reorder · GET/PUT /admin/cms/seo · GET/PUT /admin/cms/legal/:slug
