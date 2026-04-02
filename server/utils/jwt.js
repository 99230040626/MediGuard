const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_change_in_production';
const JWT_EXPIRY = '7d';

/**
 * Sign a JWT containing userId and role.
 * @param {string} userId
 * @param {string} role
 * @returns {string} signed token
 */
const generateToken = (userId, role) => {
  return jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: JWT_EXPIRY });
};

/**
 * Verify a JWT and return the decoded payload, or null on failure.
 * @param {string} token
 * @returns {object|null}
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
};

module.exports = { generateToken, verifyToken };
