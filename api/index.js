/**
 * Alipay+ 4-Workflow Demo — Express handler (Vercel serverless-ready).
 *
 * This file exposes every endpoint the front-end calls. It is exported as a
 * plain Express `app` so Vercel can wrap it as a serverless function. When
 * run locally (`node api/index.js`) it also calls `.listen()` on PORT.
 */

const express = require('express');
const path = require('path');

const app = express();
app.use(express.json({ limit: '1mb' }));

// Static assets — Vercel serves /public automatically at root in production,
// but for local dev we serve them from Express too.
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/docs', express.static(path.join(__dirname, '..', 'docs')));

// ============== TEST LOG ==============
const testLog = [];
function logTest(apm, step, status, details, requestData, responseData) {
  const entry = {
    timestamp: new Date().toISOString(),
    apm, step, status, details,
    request: requestData,
    response: responseData
  };
  testLog.push(entry);
  if (testLog.length > 200) testLog.splice(0, testLog.length - 200);
  console.log(`[${apm}] ${step}: ${status} — ${details}`);
  return entry;
}

app.get('/api/test-log', (req, res) => {
  const passed = testLog.filter(t => t.status === 'PASS').length;
  const failed = testLog.filter(t => t.status === 'FAIL').length;
  res.json({ summary: { total: testLog.length, passed, failed }, log: testLog });
});

app.get('/api/test-log/clear', (req, res) => {
  testLog.length = 0;
  res.json({ message: 'Test log cleared' });
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'apm-alipay', time: new Date().toISOString() });
});

// ============== ALIPAY+ MOCK ROUTES ==============
// These mirror the official Alipay+ API list from the integration guide so the
// PM team can see request/response shapes and endpoint names per flow.

// CASHIER step 1 — consultPayment (list wallets for currency + region)
app.post('/api/alipayplus/consultPayment', (req, res) => {
  const { settlementCurrency, region } = req.body || {};
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Success' },
    paymentOptions: [
      { paymentMethodType: 'EWALLET_ALIPAYCN', paymentMethodName: 'Alipay',    logoUrl: 'https://logo.alipay.com/alipay.png',   supportCurrencies: ['CNY','USD','HKD'] },
      { paymentMethodType: 'EWALLET_ALIPAYHK', paymentMethodName: 'AlipayHK',  logoUrl: 'https://logo.alipay.com/alipayhk.png', supportCurrencies: ['HKD'] },
      { paymentMethodType: 'EWALLET_DANA',     paymentMethodName: 'DANA',      logoUrl: 'https://logo.alipay.com/dana.png',     supportCurrencies: ['IDR'] },
      { paymentMethodType: 'EWALLET_GCASH',    paymentMethodName: 'GCash',     logoUrl: 'https://logo.alipay.com/gcash.png',    supportCurrencies: ['PHP'] },
      { paymentMethodType: 'EWALLET_TRUEMONEY',paymentMethodName: 'TrueMoney', logoUrl: 'https://logo.alipay.com/tng.png',      supportCurrencies: ['THB'] },
      { paymentMethodType: 'EWALLET_KAKAOPAY', paymentMethodName: 'KakaoPay',  logoUrl: 'https://logo.alipay.com/kakao.png',    supportCurrencies: ['KRW'] },
      { paymentMethodType: 'EWALLET_TNG',      paymentMethodName: "Touch\u2019nGo", logoUrl: 'https://logo.alipay.com/tng.png',  supportCurrencies: ['MYR'] }
    ]
  };
  logTest('alipayplus', 'consultPayment', 'PASS', `region=${region||'SG'} currency=${settlementCurrency||'USD'} options=${response.paymentOptions.length}`, req.body, response);
  res.json(response);
});

// CASHIER step 2 — pay (online redirect)
app.post('/api/alipayplus/pay', (req, res) => {
  try {
    const { amount, currency, merchantOrderId } = req.body || {};
    const paymentId = `AP_PAY_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const raw = {
      result: { resultStatus: 'S', resultCode: 'SUCCESS' },
      paymentId,
      normalUrl: `https://render.alipay.com/p/f/enpcr/checkout?paymentId=${paymentId}`,
      paymentAmount: { value: String(Math.round((amount || 10) * 100)), currency: currency || 'USD' },
      paymentRequestId: merchantOrderId || `req-${Date.now()}`
    };
    logTest('alipayplus', 'pay-create', 'PASS', `Payment: ${paymentId}`, req.body, raw);
    res.json({
      transactionProcessingDetails: { transactionId: paymentId },
      gatewayResponse: { transactionState: 'PAYER_ACTION_REQUIRED' },
      checkoutInteractions: { actions: { url: raw.normalUrl } },
      paymentReceipt: { approvedAmount: { total: amount || 10, currency: currency || 'USD' } },
      _raw: raw
    });
  } catch (err) {
    logTest('alipayplus', 'pay-create', 'FAIL', err.message, req.body, null);
    res.status(500).json({ error: err.message });
  }
});

// CASHIER step 5 — inquiryPayment
app.get('/api/alipayplus/inquiry/:id', (req, res) => {
  const paymentId = req.params.id;
  const response = {
    result: { resultStatus: 'S' },
    paymentId,
    paymentStatus: 'SUCCESS',
    paymentAmount: { value: '1000', currency: 'USD' }
  };
  logTest('alipayplus', 'inquiry', 'PASS', `Inquiry: ${paymentId}`, null, response);
  res.json(response);
});

// COMMON — refund
app.post('/api/alipayplus/refund', (req, res) => {
  const refundId = `AP_REF_${Date.now()}`;
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Success' },
    refundId,
    refundRequestId: req.body?.refundRequestId || `refundReq-${Date.now()}`,
    refundAmount: { value: String(req.body?.amount || '1000'), currency: req.body?.currency || 'USD' },
    refundTime: new Date().toISOString()
  };
  logTest('alipayplus', 'refund', 'PASS', `Refund: ${refundId}`, req.body, response);
  res.json(response);
});

// AUTO DEBIT — authorizations/prepare
app.post('/api/alipayplus/authorizations/prepare', (req, res) => {
  const authState = `state_${Math.random().toString(36).slice(2, 10)}`;
  const scopes = Array.isArray(req.body?.scopes) && req.body.scopes.length ? req.body.scopes : ['AGREEMENT_PAY','USER_LOGIN_ID'];
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Success' },
    authUrl: `https://auth.mpp.alipayplus.com/authorize?state=${authState}&scope=${scopes.join('%20')}&client_id=ACQP_MOCK`,
    authState,
    scopes
  };
  logTest('alipayplus', 'authorizations/prepare', 'PASS', `scopes=${scopes.join('|')}`, req.body, response);
  res.json(response);
});

// AUTO DEBIT — authorizations/applyToken
app.post('/api/alipayplus/authorizations/applyToken', (req, res) => {
  const { authCode, refreshToken, grantType } = req.body || {};
  const isRefresh = grantType === 'REFRESH_TOKEN' || !!refreshToken;
  if (!isRefresh && !authCode) {
    const fail = { result: { resultStatus: 'F', resultCode: 'AUTH_CODE_INVALID', resultMessage: 'authCode missing' } };
    logTest('alipayplus', 'authorizations/applyToken', 'FAIL', 'missing authCode', req.body, fail);
    return res.status(400).json(fail);
  }
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Success' },
    accessToken: `ACCESS_${Math.random().toString(36).slice(2, 20).toUpperCase()}`,
    accessTokenExpiryTime: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
    refreshToken: `REFRESH_${Math.random().toString(36).slice(2, 20).toUpperCase()}`,
    refreshTokenExpiryTime: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
    customerId: `CUST_${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
    userLoginId: '138****5678'
  };
  logTest('alipayplus', 'authorizations/applyToken', 'PASS', isRefresh ? 'refresh' : `authCode=${String(authCode).slice(0,8)}...`, req.body, response);
  res.json(response);
});

// AUTO DEBIT — authorizations/cancelToken
app.post('/api/alipayplus/authorizations/cancelToken', (req, res) => {
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Token revoked' },
    accessToken: req.body?.accessToken || null
  };
  logTest('alipayplus', 'authorizations/cancelToken', 'PASS', 'token revoked', req.body, response);
  res.json(response);
});

// AUTO DEBIT — pay with accessToken
app.post('/api/alipayplus/payWithToken', (req, res) => {
  const { accessToken, paymentAmount, paymentRequestId } = req.body || {};
  if (!accessToken) {
    const fail = { result: { resultStatus: 'F', resultCode: 'ACCESS_TOKEN_INVALID', resultMessage: 'accessToken missing' } };
    logTest('alipayplus', 'payWithToken', 'FAIL', 'missing accessToken', req.body, fail);
    return res.status(400).json(fail);
  }
  const paymentId = `AP_AUTO_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Payment processed' },
    paymentId,
    paymentRequestId: paymentRequestId || `req-${Date.now()}`,
    paymentAmount: paymentAmount || { value: '1000', currency: 'USD' },
    paymentStatus: 'SUCCESS',
    paymentTime: new Date().toISOString()
  };
  logTest('alipayplus', 'payWithToken', 'PASS', `${paymentId} via ${String(accessToken).slice(0,10)}...`, req.body, response);
  res.json(response);
});

// MPM — merchant-presented QR
app.post('/api/alipayplus/pay/mpm', (req, res) => {
  const { paymentAmount, paymentRequestId, order } = req.body || {};
  const paymentId = `AP_MPM_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const codeValue = `https://qr.alipay.com/${paymentId.toLowerCase()}`;
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Order code generated' },
    paymentId,
    paymentRequestId: paymentRequestId || `req-${Date.now()}`,
    paymentAmount: paymentAmount || { value: '15330', currency: 'HKD' },
    codeDetails: {
      codeValue,
      codeType: 'ORDER_CODE',
      displayType: 'BIG_QR',
      expireTime: new Date(Date.now() + 3 * 60 * 1000).toISOString()
    },
    order: order || null
  };
  logTest('alipayplus', 'pay/mpm', 'PASS', `${paymentId} qr=${codeValue}`, req.body, response);
  res.json(response);
});

// UPM — user-presented code, enforces Alipay+ prefix rule (25–30, 17–24 digits)
app.post('/api/alipayplus/pay/upm', (req, res) => {
  const { paymentCode, paymentAmount, paymentRequestId } = req.body || {};
  const code = String(paymentCode || '').trim();
  const valid = /^(2[5-9]|30)\d{15,22}$/.test(code);
  if (!valid) {
    const fail = {
      result: { resultStatus: 'F', resultCode: 'PAYMENT_CODE_INVALID',
        resultMessage: 'Alipay+ wallet codes are 17-24 digits and must start with 25, 26, 27, 28, 29, or 30.' },
      paymentCodeReceived: code || '(empty)'
    };
    logTest('alipayplus', 'pay/upm', 'FAIL', `rejected code=${code.slice(0,6)}...`, req.body, fail);
    return res.status(400).json(fail);
  }
  const paymentId = `AP_UPM_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Payment captured' },
    paymentId,
    paymentRequestId: paymentRequestId || `req-${Date.now()}`,
    paymentAmount: paymentAmount || { value: '15330', currency: 'HKD' },
    paymentStatus: 'SUCCESS',
    paymentTime: new Date().toISOString(),
    walletBrandName: 'AlipayHK',
    paymentCodePrefix: code.slice(0, 2)
  };
  logTest('alipayplus', 'pay/upm', 'PASS', `${paymentId} prefix=${code.slice(0,2)}`, req.body, response);
  res.json(response);
});

// COMMON — cancelPayment
app.post('/api/alipayplus/cancelPayment', (req, res) => {
  const response = {
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Payment cancelled' },
    paymentId: req.body?.paymentId || null,
    cancelTime: new Date().toISOString(),
    paymentStatus: 'CANCELLED'
  };
  logTest('alipayplus', 'cancelPayment', 'PASS', `paymentId=${response.paymentId}`, req.body, response);
  res.json(response);
});

// COMMON — notifyPayment simulator (Alipay+ -> Acquirer webhook)
app.post('/api/alipayplus/notifyPayment/simulate', (req, res) => {
  const { paymentId, paymentStatus, product } = req.body || {};
  const notification = {
    notifyType: 'PAYMENT_RESULT',
    result: { resultStatus: 'S', resultCode: 'SUCCESS', resultMessage: 'Success' },
    paymentId: paymentId || `AP_SIM_${Date.now()}`,
    paymentRequestId: req.body?.paymentRequestId || `req-${Date.now()}`,
    paymentStatus: paymentStatus || 'SUCCESS',
    paymentAmount: req.body?.paymentAmount || { value: '15330', currency: 'HKD' },
    paymentTime: new Date().toISOString(),
    acquirerResponseRequired: true,
    retryPolicy: { intervals: ['2m','10m','10m','1h','2h','6h','15h'], maxAttempts: 7 }
  };
  logTest('alipayplus', 'notifyPayment', 'PASS', `${product||'cashier'} -> acquirer webhook`, req.body, notification);
  res.json(notification);
});

// ============== LOCAL DEV ==============
if (require.main === module) {
  const PORT = process.env.PORT || 3847;
  app.listen(PORT, () => {
    console.log(`\nAlipay+ demo running at http://localhost:${PORT}`);
    console.log(`  Demo page:    http://localhost:${PORT}/`);
    console.log(`  Test log:     http://localhost:${PORT}/api/test-log`);
    console.log(`  Health:       http://localhost:${PORT}/api/health\n`);
  });
}

module.exports = app;
