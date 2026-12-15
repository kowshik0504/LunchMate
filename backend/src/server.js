const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { prisma } = require('./utils/prisma');
const { getActiveRedis } = require('./utils/otpStore');
const { assertProductionSecrets } = require('./utils/security');
const { ensureSeededAdmin, ensureDevTestAccounts } = require('./utils/seedUsers');
const {
  driverRouter,
  adminRouter,
  leaveRouter,
  notificationRouter,
  schoolRouter,
  supportRouter,
} = require('./routes/portalRoutes');

assertProductionSecrets();

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const defaultOrigins = [
  'https://lunch-mate-opal.vercel.app',
  'http://localhost:3000',
  'http://localhost:4173',
  'http://localhost:4174',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:4174',
  'http://127.0.0.1:5173',
];
const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = new Set([...defaultOrigins, ...configuredOrigins]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin) || process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS policy'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-YouPI-Signature'],
  })
);

app.use(express.json({ limit: '64kb' }));

function buildLimiter({ windowMs = 60_000, limit = 60 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test' && process.env.ENABLE_TEST_RATE_LIMIT !== 'true',
    message: {
      success: false,
      message: 'Too many requests from this IP. Please try again shortly.',
    },
  });
}

// Routes
app.use('/api/auth', buildLimiter({ windowMs: 60_000, limit: 30 }), require('./routes/authRoutes'));
app.use('/api/users', buildLimiter({ windowMs: 60_000, limit: 40 }), require('./routes/userRoutes'));
app.use('/api/payments', buildLimiter({ windowMs: 60_000, limit: 60 }), require('./routes/paymentRoutes'));
app.use('/api/orders', buildLimiter({ windowMs: 60_000, limit: 120 }), require('./routes/orderRoutes'));
app.use('/api/drivers', buildLimiter({ windowMs: 60_000, limit: 60 }), driverRouter);
app.use('/api/admin', buildLimiter({ windowMs: 60_000, limit: 60 }), adminRouter);
app.use('/api/leaves', buildLimiter({ windowMs: 60_000, limit: 40 }), leaveRouter);
app.use('/api/notifications', buildLimiter({ windowMs: 60_000, limit: 60 }), notificationRouter);
app.use('/api/schools', buildLimiter({ windowMs: 60_000, limit: 60 }), schoolRouter);
app.use('/api/support', buildLimiter({ windowMs: 60_000, limit: 30 }), supportRouter);

// Health check routes
app.get('/', (req, res) => {
  res.send('LunchMate API is running perfectly!');
});

app.get('/api/health', async (req, res) => {
  let database = 'unavailable';
  let redis = 'memory-fallback';
  try {
    if (typeof prisma.$queryRaw === 'function') {
      await prisma.$queryRaw`SELECT 1`;
      database = 'connected';
    }
  } catch (_) {
    database = 'unavailable';
  }
  try {
    const client = await getActiveRedis();
    if (client) {
      await client.ping();
      redis = 'connected';
    }
  } catch (_) {
    redis = 'memory-fallback';
  }

  res.status(200).json({
    status: 'ok',
    service: 'LunchMate Backend API',
    database,
    redis,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// JSON 404 for unknown /api routes
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global JSON error handler
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON request payload.' });
  }
  if (err?.message === 'Not allowed by CORS policy') {
    return res.status(403).json({ success: false, message: 'Origin not allowed by CORS policy.' });
  }
  console.error('Unhandled API Error:', err);
  return res.status(err?.statusCode || 500).json({
    success: false,
    message: 'Internal server error.',
  });
});

let serverInstance = null;
if (require.main === module) {
  serverInstance = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    ensureSeededAdmin().catch((err) => console.warn('Admin seed skipped:', err?.message));
    ensureDevTestAccounts().catch((err) => console.warn('Dev test accounts seed skipped:', err?.message));
  });

  const shutdown = async () => {
    try {
      serverInstance?.close();
      if (typeof prisma.$disconnect === 'function') await prisma.$disconnect();
      const client = await getActiveRedis().catch(() => null);
      if (client && typeof client.quit === 'function') await client.quit();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = app;
