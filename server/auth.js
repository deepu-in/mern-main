import jwt from 'jsonwebtoken';
import { dbInstance } from './db.js';

// JWT Secret with fallback
const JWT_SECRET = process.env.JWT_SECRET || 'college-lost-found-super-secret-key-2026';

/**
 * Generate a JWT for a user
 */
export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * Middleware to verify a JWT token and attach user to Request
 */
export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return;
  }

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      res.status(403).json({ error: 'Authentication token is invalid or expired.' });
      return;
    }

    try {
      // Verify user is not banned and still exists in database
      const user = await dbInstance.getUserById(decoded.id);
      if (!user) {
        res.status(403).json({ error: 'User account not found.' });
        return;
      }

      if (user.banned) {
        res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
        return;
      }

      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      };
      next();
    } catch (error) {
      console.error('Database error in authenticateToken middleware:', error);
      res.status(500).json({ error: 'Internal server error during authentication.' });
    }
  });
}

/**
 * Middleware to check if user has admin role
 */
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Access denied. Admin role is required.' });
    return;
  }
  next();
}
