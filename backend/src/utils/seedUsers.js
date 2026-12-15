const { prisma } = require('../utils/prisma');
const { hashPassword } = require('../utils/security');
const { normalizeIndianPhone, isValidIndianMobile } = require('../utils/otpStore');
const { generateCustomId } = require('../utils/generateCustomId');

/**
 * Securely seeds an Admin account ONLY from explicit environment variables (`ADMIN_SEED_PHONE` + `ADMIN_SEED_PASSWORD`).
 */
async function ensureSeededAdmin() {
  const cleanPhone = normalizeIndianPhone(process.env.ADMIN_SEED_PHONE);
  const rawPassword = String(process.env.ADMIN_SEED_PASSWORD || '');
  if (!isValidIndianMobile(cleanPhone) || rawPassword.length < 8) {
    return { skipped: true, reason: 'ADMIN_SEED_PHONE / ADMIN_SEED_PASSWORD not configured.' };
  }

  const existing = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existing) {
    return { skipped: true, reason: 'Admin user already exists.', id: existing.id };
  }

  const customId = await generateCustomId('ADMIN', prisma);
  const admin = await prisma.user.create({
    data: {
      id: customId,
      role: 'ADMIN',
      name: String(process.env.ADMIN_SEED_NAME || 'LunchMate Admin').trim(),
      phone: cleanPhone,
      password_hash: hashPassword(rawPassword),
    },
  });
  return { skipped: false, id: admin.id };
}

/**
 * Seeds fixed test accounts for local/dev QA when NODE_ENV !== 'production'.
 * Never runs in production.
 */
async function ensureDevTestAccounts() {
  if (process.env.NODE_ENV === 'production') {
    return { skipped: true, reason: 'Disabled in production.' };
  }

  const devAccounts = [
    {
      email: 'parenttest@gmail.com',
      phone: '9840000001',
      role: 'PARENT',
      name: 'Parent Test',
      password: 'test@123',
      parentSub: {
        student_name: 'Aarav',
        class_dept: 'Class 5 - A',
        school_name: 'DAV Boys Senior Secondary School',
        school_district: 'Chennai',
        delivery_address: '10 Main St, Gopalapuram, Chennai - 600086',
        lunch_time: '12:30 PM',
        distance_km: 5.2,
      },
    },
    {
      email: 'drivertest@gmail.com',
      phone: '9840000002',
      role: 'DRIVER',
      name: 'Driver Test',
      password: 'test@123',
      driverDetails: {
        vehicle_model: 'Honda Activa 6G (TN-07-XX-1234)',
        license_number: 'TN072021004921',
        area: 'Chennai',
        approval_status: 'VERIFIED',
        is_online: false,
        is_backup: true,
      },
    },
  ];

  const results = [];
  for (const acct of devAccounts) {
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: acct.email }, { phone: acct.phone }] },
    });

    const passwordHash = hashPassword(acct.password);
    let userId = existing?.id;

    if (!existing) {
      userId = await generateCustomId(acct.role, prisma);
      await prisma.user.create({
        data: {
          id: userId,
          role: acct.role,
          name: acct.name,
          phone: acct.phone,
          email: acct.email,
          password_hash: passwordHash,
        },
      });
    } else if (!existing.email || !existing.password_hash) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          email: acct.email,
          password_hash: existing.password_hash || passwordHash,
        },
      });
    }

    if (acct.role === 'PARENT' && acct.parentSub) {
      await prisma.parentSubscription.upsert({
        where: { user_id: userId },
        update: {},
        create: {
          user_id: userId,
          parent_phone: acct.phone,
          ...acct.parentSub,
        },
      });
    } else if (acct.role === 'DRIVER' && acct.driverDetails) {
      await prisma.driverDetails.upsert({
        where: { driver_id: userId },
        update: {},
        create: {
          driver_id: userId,
          ...acct.driverDetails,
        },
      });
    }
    results.push({ email: acct.email, id: userId });
  }
  return { skipped: false, accounts: results };
}

module.exports = { ensureSeededAdmin, ensureDevTestAccounts };
