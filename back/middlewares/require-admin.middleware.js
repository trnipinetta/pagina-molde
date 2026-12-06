const adminService = require('../service/admin.service');

function getSessionToken(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('owner_session='));

  return cookie ? cookie.slice('owner_session='.length) : '';
}

async function requireAdmin(req, res, next) {
  try {
    const session = await adminService.getSession(getSessionToken(req));
    if (!session) {
      res.status(401).json({ error: 'Iniciá sesión para ver la agenda.' });
      return;
    }

    req.admin = session;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { getSessionToken, requireAdmin };
