import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { ok, notFound, errorHandler, asyncHandler } from './utils/http.js';
import { services } from './services/index.js';
import { getUsagePct } from './services/metaClient.js';
import { spendGuardOn } from './utils/spendGuard.js';
import campaigns from './routes/campaigns.js';
import adsets from './routes/adsets.js';
import ads from './routes/ads.js';
import bulk from './routes/bulk.js';
import validate from './routes/validate.js';
import uploads from './routes/uploads.js';

const app = express();
app.use(cors({ exposedHeaders: ['X-Meta-Usage'] }));
app.use(express.json({ limit: '2mb' }));

// Surface Meta rate-limit pressure to the UI (header present only when usage >= 80%)
app.use('/api', (req, res, next) => {
  const json = res.json.bind(res);
  res.json = (b) => {
    const pct = getUsagePct();
    if (pct >= 80) res.set('X-Meta-Usage', String(Math.round(pct)));
    return json(b);
  };
  next();
});

// Friendly root so opening the server URL in a browser isn't a 404
app.get('/', (req, res) =>
  res.json(ok({ name: 'ads-manager-server', mode: config.useMock ? 'mock' : 'live', try: ['/api/health', '/api/tree'] })));

app.get('/api/health', asyncHandler(async (req, res) => {
  const base = {
    status: 'up',
    mode: config.useMock ? 'mock' : 'live',
    apiVersion: config.apiVersion,
    pageId: config.pageId || (config.useMock ? '1234567890' : ''),
    spendGuard: spendGuardOn(),
  };
  let account = {};
  try {
    account = await services.accountInfo();
  } catch (e) {
    if (e.code === 'INVALID_TOKEN') throw e; // UI shows a persistent banner
    account = { accountError: e.message };
  }
  res.json(ok({ ...base, ...account }));
}));

app.use('/api', campaigns, adsets, ads, bulk, validate, uploads);
app.use(notFound);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`Server on http://localhost:${config.port} (${config.useMock ? 'MOCK' : 'LIVE'} mode)`);
});
