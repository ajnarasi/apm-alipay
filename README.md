# Alipay+ 4-Workflow PM Demo

Interactive 20-minute educational walkthrough of all four Alipay+ payment products — **Cashier Payment**, **Auto Debit**, **Merchant-presented Mode**, and **User-presented Mode** — with live mock API calls, Mermaid sequence diagrams, and a shared request/response inspector.

Source material: _Alipay+ integration solution - 3.15.2026.pdf_.

## What it answers

For every flow, the demo answers three questions:

1. **How does the workflow work?** (actor-by-actor sequence diagram)
2. **What data parameters are required?** (mandatory fields per step)
3. **What endpoints are called at each step?** (from the official Alipay+ API list)

## Local dev

```bash
npm install
npm run dev
# → http://localhost:3847
```

The server is a single Express app at `api/index.js`. It serves the static HTML under `public/` and exposes mock Alipay+ endpoints at `/api/alipayplus/*`.

## Deploy to Vercel

The repo is Vercel-ready via `vercel.json`:

- **Option A — Vercel dashboard (recommended):**
  1. Go to <https://vercel.com/new>.
  2. Import `ajnarasi/apm-alipay`.
  3. Click **Deploy** (framework preset: "Other", no build step needed).

- **Option B — Vercel CLI:**
  ```bash
  npm i -g vercel
  vercel          # first-time: link to project
  vercel --prod   # deploy
  ```

## Mock endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/alipayplus/consultPayment` | List Alipay+ wallets for currency / region |
| POST | `/api/alipayplus/pay` | Cashier payment — returns `normalUrl` redirect |
| POST | `/api/alipayplus/authorizations/prepare` | Auto Debit — get wallet auth URL |
| POST | `/api/alipayplus/authorizations/applyToken` | Auto Debit — exchange `authCode` → `accessToken` |
| POST | `/api/alipayplus/authorizations/cancelToken` | Auto Debit — revoke saved token |
| POST | `/api/alipayplus/payWithToken` | Auto Debit — recurring charge |
| POST | `/api/alipayplus/pay/mpm` | Merchant-presented — generate order QR |
| POST | `/api/alipayplus/pay/upm` | User-presented — submit scanned `paymentCode` (enforces prefix rule 25–30, 17–24 digits) |
| POST | `/api/alipayplus/cancelPayment` | Cancel before T+1 settlement |
| POST | `/api/alipayplus/refund` | Full / partial refund |
| POST | `/api/alipayplus/notifyPayment/simulate` | Simulated Alipay+ → Acquirer webhook |
| GET  | `/api/alipayplus/inquiry/:id` | Poll payment status |
| GET  | `/api/test-log` | All request/response events |
| GET  | `/api/health` | Liveness probe |

All responses mirror the field shapes from the Alipay+ integration guide. No real credentials, no real settlement — purely explanatory.

## Speaker notes

See [`docs/demo-speaker-notes.md`](docs/demo-speaker-notes.md) for the minute-by-minute 20-minute script with cheat sheets and expected Q&A.

## Layout

```
apm-alipay/
├── api/
│   └── index.js          # Express app (serverless handler on Vercel)
├── public/
│   └── index.html        # The demo page
├── docs/
│   └── demo-speaker-notes.md
├── vercel.json
├── package.json
└── README.md
```

## License

MIT. Integration guide content is summarised from Alipay+ official documentation and belongs to Ant International.
