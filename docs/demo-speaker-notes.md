# Alipay+ 4-Workflow PM Demo — Speaker Notes (20 min)

> **Companion to:** `test-harness/public/alipayplus.html`
> **URL during demo:** http://localhost:3847/alipayplus.html
> **Source material:** `Alipay+ integration solution - 3.15.2026.pdf`

---

## Before you start

1. Run the test harness: `cd test-harness && node server.js`.
2. Open the demo page in a browser. Tabs load lazily — flip through once to prime Mermaid diagrams.
3. Open the **API Inspector** strip at the bottom — leave it visible the whole time. Everything your team hears about gets logged there.
4. Have the PDF open on a second monitor in case someone asks to see the exact slide.

**Tone:** you are *not* teaching implementation — you are teaching the shape of the integration so PMs can write PRDs, size effort, and spot gotchas. Keep it concrete.

---

## 00:00 – 02:00 — Overview (tab: *Overview*)

**Open with the product matrix.** "Alipay+ is one integration, many wallets. Think of it as the Visa of Asian e-wallets — we integrate once, and we reach Alipay CN, AlipayHK, DANA, GCash, TrueMoney, Touch'n'Go, KakaoPay, bKash, etc."

Walk through the 2×2 in the intro card:

|          | Online            | In-store                      |
|----------|-------------------|-------------------------------|
| One-off  | **Cashier**       | **Merchant-presented (MPM)**  |
| Recurring/scan-me-instead | **Auto Debit** | **User-presented (UPM)** |

**Point out the Actors table.** Five parties. The only one *we* control is the **Acquirer (ACQP)** — everything else is a counterparty. When a PM scopes an Alipay+ feature, our work lives entirely in the Acquirer column.

**End this minute on the expiry-default table.** These numbers matter in PRDs: if we don't capture within the window, the transaction auto-cancels.

- Cashier: 10 min
- Auto Debit: 1 min
- MPM: 3 min
- UPM: 1 min

---

## 02:00 – 06:00 — Tab 1: Cashier Payment

**One-sentence frame:** *Customer picks an Alipay+ wallet at checkout, we redirect to the wallet, wallet does the PIN dance, we get a webhook.*

**Click-through (3 min for clicks, 1 min for discussion):**

1. **Show the Mermaid diagram.** Read it left to right. Emphasize the three arrows going *to* Alipay+ from us (consult, pay, inquire) and the one coming *back* (notify).
2. **Click "Run consultPayment".**
   - Inspector shows the request body (currency, region) and the wallet list that comes back.
   - Narrate: *"This is what powers the wallet picker at checkout. We call this when the cart loads — before the user even picks a payment method — so we know which Alipay+ wallets to show."*
3. **Click "Run pay".**
   - Highlight `normalUrl` in the response. *"That's the redirect URL. We just open it in a new tab or redirect the customer there."*
   - Call out `paymentRequestId`: *"Idempotency key. If the user hits Pay twice, we send the same ID and don't double-charge."*
4. **Click "Simulate user confirms"** — narrate: *"In real life the user is typing their wallet PIN in a separate page. We see nothing."*
5. **Click "Simulate notify webhook".**
   - Point at the `retryPolicy` field in the response. *"Alipay+ retries 7 times over 24h if we don't 200-OK. So our webhook handler has to be idempotent."*
6. **(Optional) Click "Inquire latest paymentId".** *"Belt-and-braces fallback if we missed the webhook. Poll max once every 5 seconds."*

**Close the tab with the Takeaway box.** "This is identical in shape to any hosted-page card integration we've done. Only the field names are different."

---

## 06:00 – 10:00 — Tab 2: Auto Debit

**One-sentence frame:** *Two phases — bind once (OAuth-style), then charge forever. The token is the payment instrument.*

**Click-through:**

1. **Mermaid diagram.** Two "Notes" bar it into Phase 1 (binding) and Phase 2 (recurring charge). Point at the arrow between — *"that dashed line is hours, days, or months apart. Bind today, first charge a week later, then monthly."*
2. **Click "Run consultPayment".** Same API as Cashier — narrate that difference: *"We reuse the wallet picker, but we only show wallets that support the `AGREEMENT_PAY` scope."*
3. **Click "Run prepare".**
   - Show `authUrl`. *"This is the wallet's consent page. Like OAuth 'allow this app'."*
   - Call out the **two required scopes**: `AGREEMENT_PAY` (charge me later) and `USER_LOGIN_ID` (stable user ID we can reference).
4. **Click "Simulate user authorizes"** — *"User taps 'Authorize' in their wallet. Wallet redirects back to us with a one-time authCode."*
5. **Click "Run applyToken".**
   - Point at `accessToken` and `refreshToken`. *"accessToken ~90 days, refreshToken ~365 days. We have to refresh before expiry or the user has to re-authorize — which kills churn."*
6. **Click "Run pay (uses token from step 4)".**
   - This is the subscription charge. No user interaction. *"Note the charge expiry is 1 minute — Alipay+ expects this to be nearly-synchronous."*
7. **Click "Run cancelToken"** — *"When the user cancels their subscription, we revoke the token. Compliance requirement."*

**Close with the Takeaway.** "Two integration touchpoints, not one. Binding is a completely different user journey from charging, and PRDs should treat them separately."

---

## 10:00 – 14:00 — Tab 3: Merchant-presented Mode (MPM)

**One-sentence frame:** *POS shows a QR, customer scans it with their wallet, wallet does the rest.*

**Click-through:**

1. **Mermaid diagram.** Emphasize there's no redirect — the POS *is* the merchant UI, and the customer's phone is the wallet UI. They never touch.
2. **Click "Generate QR for HKD 153.30".**
   - A real QR image renders. *"This is what the POS screen would show. Customer opens their wallet, taps Scan, and points at this."*
   - Highlight `codeDetails.expireTime` — **3 minutes**. POS has to regenerate if the customer dawdles.
3. **Click "Simulate user scans + pays"** — *"On the wallet side: they see the merchant name and amount, enter PIN."*
4. **Click "Simulate webhook"** — *"This is what triggers the receipt printer and the 'Payment Successful' screen on the POS."*

**Then pivot to the Order-code-vs-Entry-code table.** This is the common gotcha:

- **Order code (dynamic)** — *"Amount is baked in. We call the API every transaction. Supermarket checkout."*
- **Entry code (static)** — *"One printed QR on the counter, reusable forever. Customer types the amount into their wallet. Think food truck or taxi."*

**Callout:** Brand rules. *"Receipt must say 'Alipay+', not 'GCash' or 'DANA'. POS button must say 'Alipay+'. Compliance audit point."*

**Close with Takeaway.** "One API call. The merchant integration is just 'render this string as a QR.'"

---

## 14:00 – 18:00 — Tab 4: User-presented Mode (UPM)

**One-sentence frame:** *Customer shows a QR on their phone, merchant scanner reads it, submits to us.*

**Click-through:**

1. **Mermaid diagram.** The arrow direction reverses — it's the POS calling our API, not us calling Alipay+ speculatively.
2. **Show the paymentCode input** with the default `2521234567890123456`.
3. **Click "Scan & pay"** — PASS. Explain: *"The prefix `25` tells our acquirer router this is Alipay+, not a card."*
4. **Click "Try a card PAN (should fail)"** then **"Scan & pay"** again — FAIL.
   - *"See the error? Our scanner got a card PAN (starts with 4 = Visa) so we reject routing to Alipay+. The POS would then fall back to its card rail."*
   - Point at `resultCode: PAYMENT_CODE_INVALID`.
5. **Click "Simulate webhook"** — brief. *"UPM is typically synchronous — webhook is just correction (e.g., wallet post-risk-rejects). Don't rely on it for primary status."*

**Spend 60 seconds on the "Why the prefix matters" panel.**
- 25 – 30 + 17–24 digits → Alipay+
- 4 / 5 + 13–19 digits → card rails
- "We build this routing logic into the POS integration, not on the Alipay+ side."

**Close with Takeaway.** "UPM is the simplest of the four. One synchronous API call. The only judgment call is the prefix router."

---

## 18:00 – 20:00 — Common APIs + close

Flip to the **Common APIs** tab.

**Three 20-second tours:**

- **Cancel** — "Before T+1 00:15 UTC+8. After that, use refund."
- **Inquire** — "Polling fallback when webhooks fail. Max 1 call per 5 seconds per payment."
- **Refund** — "Valid 365 days. Idempotent on refundRequestId."

**Then the two things PMs forget:**

1. **Webhook retry policy** — point at the table. *"7 retries over 24 hours. If our webhook has a 6-hour outage, we'll still get delivery. But if it has a 2-day outage, we have to reconcile via clearing files."*
2. **Clearing & settlement** — 3-bullet summary:
   - Clearing file at T+1 via SFTP.
   - Settlement file at T+2.
   - All wallets consolidated in one file, *except* AlipayCN (which has its own).

**Merchant registration** — 20 seconds. "7 days per wallet to propagate. Has to happen before go-live. Either API or Alipay+ Partner Workspace UI."

---

## Closing line (save 30 seconds)

> "So — four products, one API contract, five actors. Most of the complexity is shaped like things we've done before (hosted-page redirect, OAuth tokens, QR code render, POS scanner). The things to watch in our PRDs are: **token lifecycle** (Auto Debit), **prefix routing** (UPM), **webhook retry idempotency** (all four), and **merchant registration lead time** (all four). Questions?"

---

## Cheat sheet — the one sentence per product

| Product | 10-word summary |
|---|---|
| Cashier | Customer picks wallet, we redirect, wallet confirms, webhook tells us. |
| Auto Debit | OAuth-style token issuance; token is the saved payment instrument. |
| MPM | Merchant shows QR, customer scans — one API call. |
| UPM | Customer shows QR, merchant scans — one API call, prefix routes it. |

## Cheat sheet — the API per product

| Product | Mandatory endpoints (our side) |
|---|---|
| Cashier | `consultPayment`, `pay`, `notifyPayment` (webhook receiver), `inquiryPayment`, `cancelPayment`, `refund` |
| Auto Debit | ^ plus `authorizations/prepare`, `authorizations/applyToken`, `authorizations/cancelToken`, `authorizations/authNotify` (webhook receiver), `authorizations/consultUnbinding` (webhook receiver) |
| MPM | `pay`, `notifyPayment`, `inquiryPayment`, `cancelPayment`, `refund` |
| UPM | `pay`, `notifyPayment`, `inquiryPayment`, `cancelPayment`, `refund` |

## Likely questions from the team

- **"Why do Cashier and Auto Debit both call `pay`?"** — Same endpoint, different body. Cashier has `paymentRedirectUrl`, Auto Debit has `accessToken`. Alipay+ branches server-side.
- **"What about 3DS?"** — Wallet-side. Not our problem. Wallet may trigger its own SCA when the user hits Pay. We see nothing but the final result.
- **"How do we test without real wallet credentials?"** — Alipay+ Sandbox (Partner Workspace) provides test wallets. They redirect to mock wallet pages that accept any PIN.
- **"Do we need to register each wallet separately?"** — No. One merchant registration via Alipay+ propagates to all supported wallets (takes ~7 days).
- **"Can we refund partial?"** — Yes, refund API accepts a partial amount. Idempotent on `refundRequestId`.
- **"FX?"** — Alipay+ handles FX between transaction currency and settlement currency. We just declare both in `consultPayment`.
