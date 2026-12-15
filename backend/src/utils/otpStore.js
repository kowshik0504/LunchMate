const crypto = require('crypto');

let Redis = null;
try {
  Redis = require('ioredis');
} catch (_) {
  Redis = null;
}

const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const VERIFIED_TTL_SECONDS = 15 * 60;
const REDIS_RETRY_INTERVAL_MS = 15000;
const MAX_MEMORY_STORE_SIZE = 5000;

// In-memory store with TTL (used locally when Redis isn't running or in tests)
const memoryStore = new Map();
const otpCheckLocks = new Map();

function withPhoneLock(phone, fn) {
  const prev = otpCheckLocks.get(phone) || Promise.resolve();
  const next = prev.then(fn, fn);
  otpCheckLocks.set(phone, next);
  next.finally(() => {
    if (otpCheckLocks.get(phone) === next) {
      otpCheckLocks.delete(phone);
    }
  });
  return next;
}

let redisClient = null;
let redisHealthy = false;
let lastRedisAttemptAt = 0;

function getOtpSecret() {
  const secret = process.env.JWT_SECRET || '';
  if (process.env.NODE_ENV === 'production') {
    if (secret.length < 32) {
      throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
    }
    return secret;
  }
  return secret.length >= 16 ? secret : 'lunchmate_dev_otp_hmac_secret_2026';
}

/**
 * Normalizes a raw Indian phone input into its trailing 10 digits if possible.
 */
function normalizeIndianPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10) {
    if (digits.startsWith('0091') && digits.length === 14) {
      digits = digits.slice(4);
    } else if (digits.startsWith('91') && digits.length === 12) {
      digits = digits.slice(2);
    } else if (digits.startsWith('0') && digits.length === 11) {
      digits = digits.slice(1);
    } else {
      digits = digits.slice(-10);
    }
  }
  return digits;
}

function isValidIndianMobile(phone) {
  return /^[6-9]\d{9}$/.test(String(phone || ''));
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(phone, otp) {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${phone}:${otp}`)
    .digest('hex');
}

function constantTimeHexEqual(aHex, bHex) {
  const bufA = Buffer.from(String(aHex || ''), 'hex');
  const bufB = Buffer.from(String(bHex || ''), 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createVerificationToken(phone, provider = 'otp', ttlSeconds = VERIFIED_TTL_SECONDS) {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({
      phone,
      provider,
      verifiedAt: now,
      exp: now + ttlSeconds * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOtpSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyVerificationToken(token, expectedPhone = null) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, reason: 'Malformed verification token.' };
  }
  const [payload, sig] = token.split('.');
  if (!payload || !sig) {
    return { valid: false, reason: 'Incomplete verification token.' };
  }
  const expectedSig = crypto
    .createHmac('sha256', getOtpSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Invalid verification signature.' };
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decoded.exp && Date.now() > decoded.exp) {
      return { valid: false, reason: 'Verification token expired.' };
    }
    if (expectedPhone && decoded.phone !== normalizeIndianPhone(expectedPhone)) {
      return { valid: false, reason: 'Verification token phone mismatch.' };
    }
    return { valid: true, payload: decoded };
  } catch (_) {
    return { valid: false, reason: 'Invalid token payload.' };
  }
}

function pruneMemoryStore() {
  const now = Date.now();
  for (const [k, entry] of memoryStore.entries()) {
    if (!entry || now > entry.expiresAt) {
      memoryStore.delete(k);
    }
  }
  if (memoryStore.size > MAX_MEMORY_STORE_SIZE) {
    const excess = memoryStore.size - MAX_MEMORY_STORE_SIZE;
    let removed = 0;
    for (const k of memoryStore.keys()) {
      memoryStore.delete(k);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

async function getActiveRedis() {
  if (!Redis || !process.env.REDIS_URL || process.env.NODE_ENV === 'test') {
    return null;
  }
  if (redisHealthy && redisClient) {
    return redisClient;
  }
  const now = Date.now();
  if (now - lastRedisAttemptAt < REDIS_RETRY_INTERVAL_MS) {
    return null;
  }
  lastRedisAttemptAt = now;

  try {
    if (redisClient) {
      try {
        redisClient.disconnect();
      } catch (_) {}
      redisClient = null;
    }
    redisClient = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 700,
      retryStrategy: () => null,
    });
    redisClient.on('error', () => {
      redisHealthy = false;
    });
    await redisClient.connect();
    await redisClient.ping();
    redisHealthy = true;
    return redisClient;
  } catch (_) {
    redisHealthy = false;
    try {
      redisClient?.disconnect();
    } catch (__) {}
    redisClient = null;
    return null;
  }
}

async function storeGet(key) {
  const redis = await getActiveRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      redisHealthy = false;
    }
  }
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
}

async function storeSet(key, value, ttlSeconds) {
  const redis = await getActiveRedis();
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      return;
    } catch (_) {
      redisHealthy = false;
    }
  }
  if (memoryStore.size >= MAX_MEMORY_STORE_SIZE) {
    pruneMemoryStore();
  }
  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

async function storeDelete(key) {
  const redis = await getActiveRedis();
  if (redis) {
    try {
      await redis.del(key);
    } catch (_) {
      redisHealthy = false;
    }
  }
  memoryStore.delete(key);
}

/**
 * Generates and stores a hashed 6-digit OTP with resend cooldown & TTL enforcement.
 */
async function issueOtp(phone, options = {}) {
  const ttlSeconds = options.ttlSeconds || OTP_TTL_SECONDS;
  const cooldownSeconds = options.cooldownSeconds ?? RESEND_COOLDOWN_SECONDS;
  const maxAttempts = options.maxAttempts || MAX_ATTEMPTS;

  const cooldownKey = `otp:cooldown:${phone}`;
  const existingCooldown = await storeGet(cooldownKey);
  if (existingCooldown && existingCooldown.until > Date.now()) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existingCooldown.until - Date.now()) / 1000)
    );
    return {
      ok: false,
      status: 429,
      retryAfterSeconds,
      error: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
    };
  }

  const otp = generateOtpCode();
  const codeHash = hashOtp(phone, otp);
  const expiresAt = Date.now() + ttlSeconds * 1000;

  await storeSet(
    `otp:code:${phone}`,
    { hash: codeHash, attemptsLeft: maxAttempts, expiresAt },
    ttlSeconds
  );
  if (cooldownSeconds > 0) {
    await storeSet(
      cooldownKey,
      { until: Date.now() + cooldownSeconds * 1000 },
      cooldownSeconds
    );
  }

  return {
    ok: true,
    otp,
    expiresInSeconds: ttlSeconds,
    cooldownSeconds,
  };
}

/**
 * Verifies a 6-digit OTP against the hashed store entry, enforcing attempts & expiry.
 * Serialized per phone number so parallel requests cannot race attemptsLeft.
 */
async function checkOtp(phone, inputOtp, provider = 'otp') {
  return withPhoneLock(phone, async () => {
    const codeKey = `otp:code:${phone}`;
    const record = await storeGet(codeKey);
    if (!record || Date.now() > record.expiresAt) {
      await storeDelete(codeKey);
      return {
        ok: false,
        status: 400,
        error: 'OTP expired or not requested. Please request a new OTP.',
      };
    }

    const candidateHash = hashOtp(phone, String(inputOtp || '').trim());
    const matched = constantTimeHexEqual(record.hash, candidateHash);

    if (!matched) {
      const attemptsLeft = Math.max(0, (record.attemptsLeft || 1) - 1);
      if (attemptsLeft <= 0) {
        await storeDelete(codeKey);
        return {
          ok: false,
          status: 429,
          attemptsLeft: 0,
          error: 'Too many invalid OTP attempts. Please request a fresh OTP.',
        };
      }

      const remainingTtl = Math.max(1, Math.ceil((record.expiresAt - Date.now()) / 1000));
      await storeSet(
        codeKey,
        { ...record, attemptsLeft },
        remainingTtl
      );
      return {
        ok: false,
        status: 400,
        attemptsLeft,
        error: `Incorrect OTP. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} remaining.`,
      };
    }

    // Consume OTP & clear cooldown once verified
    await storeDelete(codeKey);
    await storeDelete(`otp:cooldown:${phone}`);

    const verificationToken = createVerificationToken(phone, provider);
    await storeSet(
      `otp:verified:${phone}`,
      { verifiedAt: Date.now(), verificationToken, provider },
      VERIFIED_TTL_SECONDS
    );

    return {
      ok: true,
      status: 200,
      verifiedPhone: phone,
      verificationToken,
    };
  });
}

async function markPhoneVerifiedExternal(phone, provider = 'phone.email') {
  const verificationToken = createVerificationToken(phone, provider);
  await storeSet(
    `otp:verified:${phone}`,
    { verifiedAt: Date.now(), verificationToken, provider },
    VERIFIED_TTL_SECONDS
  );
  return {
    verifiedPhone: phone,
    verificationToken,
    provider,
  };
}

async function clearOtpForTesting(phone) {
  await storeDelete(`otp:code:${phone}`);
  await storeDelete(`otp:cooldown:${phone}`);
  await storeDelete(`otp:verified:${phone}`);
}

module.exports = {
  normalizeIndianPhone,
  isValidIndianMobile,
  generateOtpCode,
  createVerificationToken,
  verifyVerificationToken,
  issueOtp,
  checkOtp,
  markPhoneVerifiedExternal,
  clearOtpForTesting,
  getActiveRedis,
};
