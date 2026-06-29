const jwt = require('jsonwebtoken');
const pool = require('../db');

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    
    // Asynchronously update user's last seen time in DB
    pool.query('UPDATE users SET last_seen = NOW() WHERE id = $1', [decoded.id]).catch((err) => {
      console.error('Failed to update last_seen:', err.message);
    });

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = authMiddleware;
