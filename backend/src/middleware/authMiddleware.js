const { verifyAuthJwt } = require('../utils/security');

/**
 * Verifies `Authorization: Bearer <jwt>` and attaches `req.user`.
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Missing Bearer token.',
    });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Empty Bearer token.',
    });
  }

  try {
    const decoded = verifyAuthJwt(token);
    req.user = {
      id: decoded.sub,
      role: String(decoded.role || '').toUpperCase(),
      phone: decoded.phone,
      name: decoded.name,
    };
    return next();
  } catch (_) {
    return res.status(401).json({
      success: false,
      message: 'Session expired or invalid token. Please sign in again.',
    });
  }
}

/**
 * Restricts route access to one or more roles (`PARENT`, `DRIVER`, `ADMIN`).
 */
function requireRole(...allowedRoles) {
  const normalized = new Set(allowedRoles.map((r) => String(r).toUpperCase()));
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!normalized.has(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: requires role ${[...normalized].join(' or ')}.`,
      });
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
