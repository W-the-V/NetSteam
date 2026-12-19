const jwt = require('jsonwebtoken');
const { jwtConfig, environment } = require('../config');
const { User } = require('../db/models');
const { httpError } = require('./errors');

const { secret, expiresIn } = jwtConfig;
const ALGORITHM = 'HS256';

// Sends a JWT Cookie. The token holds only the user id; everything else is
// read from the database on each request, so it can't go stale.
const setTokenCookie = (res, user) => {
  const token = jwt.sign({ data: { id: user.id } }, secret, {
    algorithm: ALGORITHM,
    expiresIn,
  });

  const isProduction = environment === 'production';

  res.cookie('token', token, {
    maxAge: expiresIn * 1000, // maxAge in milliseconds
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
  });

  return token;
};

const restoreUser = (req, res, next) => {
  const { token } = req.cookies;

  return jwt.verify(token, secret, { algorithms: [ALGORITHM] }, async (err, jwtPayload) => {
    if (err) {
      return next();
    }

    try {
      const { id } = jwtPayload.data;
      req.user = await User.scope('currentUser').findByPk(id);
    } catch {
      res.clearCookie('token');
      return next();
    }

    if (!req.user) res.clearCookie('token');

    return next();
  });
};

// If there is no current user, return an error
const requireAuth = [
  restoreUser,
  function (req, _res, next) {
    if (req.user) return next();
    return next(httpError(401, 'Unauthorized'));
  },
];

module.exports = { setTokenCookie, restoreUser, requireAuth };
