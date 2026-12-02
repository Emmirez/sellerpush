# SellerPush — Frontend

React 18 + Vite + Tailwind CSS + React Router + Framer Motion + Lucide icons. JavaScript (ES modules), no TypeScript.

> This is the **frontend** package. The backend (Node/Express/MongoDB) ships as a separate ZIP. Every screen calls the
> REST API described in `API.md`; nothing here fakes data. Until the backend is running, pages show their loading/error states.

## Quick start

```bash
npm install
cp .env.example .env        # defaults work for local development
npm run dev                 # http://localhost:5173  (proxies /api and /socket.io to http://localhost:5000)
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Vitest unit + component tests (17 tests) |
| `npm run lint:imports` | Checks every relative import resolves |

## Your assets (put these in `public/`)

| Path | Used for |
|---|---|
| `public/logo.png` | Your official logo — header, sidebar, auth pages, loaders, footer, favicon, PWA icon. Not included in this ZIP; copy yours in. A gold "S" wordmark shows only if the file is missing. |
| `public/Herovideo.png` | Hero media (exact path kept). Super Admin can swap it for an image or video in **Admin → Content**. |
| `public/videos/test1.mp4` … `test11.mp4` | Testimonial videos (optional; you can also upload videos in the CMS). |

Testimonials and reviews only appear on the site once Super Admin publishes them with a real member name. No invented testimonials are shipped.

## Environment variables (`.env`)

| Variable | Dev value | Production |
|---|---|---|
| `VITE_API_URL` | `/api/v1` | `https://api.selllerpushapp.co/api/v1` |
| `VITE_SOCKET_URL` | *(empty)* | `https://api.selllerpushapp.co` |
| `VITE_SITE_URL` | `http://localhost:5173` | `https://selllerpushapp.co` |
| `VITE_VAPID_PUBLIC_KEY` | *(empty)* | Public VAPID key (the private key is backend-only) |

No secrets belong in the frontend. All API keys (Brevo, Cloudinary, exchange rates) live on the backend.

## How the frontend talks to the backend

* **Auth** uses an httpOnly session cookie set by the API (`credentials: 'include'`). Tokens are never stored in JavaScript.
* Every request sends `X-Device-Id` (stable per browser, used for new-device verification and the 5-device limit) and
  `X-Requested-With: SellerPush` (the API rejects mutating requests without it — CSRF defence).
* Live chat uses **socket.io** with the same cookie.
* Sensitive actions send `{ password, totp }` or `{ password, recoveryCode }` in the request body.
* Errors come back as `{ message, code, fields }`; `fields` are shown next to form inputs.

Full endpoint list: **`API.md`**.

## Project structure

```
src/
  api/client.js              fetch wrapper (cookies, device id, CSRF header, errors, downloads)
  i18n/                      i18next setup + 7 locales (en fr de es pt ar nl). English default; Arabic = RTL;
                             missing strings fall back to English marked "(EN)"
  context/                   Auth (session, roles, permissions, preferences), Currency (USD + local), Toasts
  hooks/                     useApi, useChat (socket.io), useDebounce, useSeo, useLocalPref, useCountdown
  services/                  analytics (consent-gated), push (PWA), socket, monitoring (client error reporting)
  data/                      navigation, admin navigation/permissions, countries, seller tools, landing defaults
  layouts/                   DashboardLayout (sidebar / drawer / bottom nav), AdminLayout
  components/
    ui/                      Modal, Drawer, Field inputs, Money (USD + local), SecurityConfirm, StatusBadge, states…
    landing/                 Header, Hero, AmazonTicker, HowItWorks, Categories, WhyChoose, InvestmentProcess,
                             VideoTestimonials, Reviews, Faq, CustomSection, Footer, CookieConsent, Reveal
    dashboard/               nav/, widgets/ (wallets, charts, world clock, currency converter, economic calendar…), WidgetGrid
    campaigns/ history/ money/ seller/ account/ support/ admin/ charts/ auth/ shared/ guards/
  pages/
    public/ auth/ dashboard/ (campaigns, history, money, referrals, seller, account, support) admin/ (finance,
    campaigns, members, kyc, referrals, support, cms, system)
public/  manifest.webmanifest, sw.js (offline shell + web push), robots.txt
```

## Notable behaviour

* **Bottom navigation (mobile):** More · Push · Home · Deposit · Profile. More opens the left drawer (right in Arabic).
* **Desktop sidebar** collapses to icons; the choice is saved to the member's account.
* **Dashboard widgets** drag-and-drop (mouse, touch, keyboard), hide/show, Restore Default; saved to the account. Super Admin decides which widgets are available.
* **Projected vs actual** figures are always shown separately; expected profit is never presented as money earned.
* **Economic calendar** uses TradingView's free embeddable widget (live data, no key). If it can't load, the page says so and shows no sample data.
* **Currency converter** uses the platform's stored rates and never touches wallet endpoints.
* **Amazon Prices ticker** replaces the Market Desk ticker; it's display-only, labels manual prices, and shows the last updated time. No Amazon/marketplace API integration anywhere.
* **Seller tools** (six tools) use manual data entry only and are stored separately from investment records.
* **History pages:** search, filters, custom date range, sort, bulk select, delete → Recently Deleted (30 days), restore, table/card switch saved to the account, 20 per page. Deleting only hides items from the member's view.
* **Admin financial actions** ask for the admin's password. KYC screens are Super Admin only.

## Deployment (Vercel)

* Framework preset: Vite · Build command `npm run build` · Output `dist`.
* `vercel.json` handles SPA rewrites, security headers, `noindex` on public profile URLs (`/u/*`) and the `www.selllerpushapp.co → selllerpushapp.co` redirect.
* Set the production environment variables above in Vercel.

## Legal note

The platform takes deposits and offers fixed-return campaigns. Before accepting real customer funds or advertising returns,
have the business model and the Terms, Privacy, Risk Disclosure and Cookie pages (editable in Admin → Content → Legal pages)
reviewed by qualified counsel in each jurisdiction you operate in.
