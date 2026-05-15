const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Protect routes - require authentication
const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from token
      req.user = await User.findById(decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).json({ message: 'User not found' });
      }

      if (!req.user.isActive) {
        return res.status(401).json({ message: 'Account is deactivated' });
      }

      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
};

// Admin/Trainer only middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `User role ${req.user.role} is not authorized to access this route` 
      });
    }

    next();
  };
};

// Check if user is trainer
const isTrainer = (req, res, next) => {
  if (req.user && req.user.role === 'trainer') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Trainer role required.' });
  }
};

// Check if user is client
const isClient = (req, res, next) => {
  if (req.user && req.user.role === 'client') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Client role required.' });
  }
};

// Check if user owns resource or is trainer
const isOwnerOrTrainer = async (req, res, next) => {
  try {
    const userId = req.params.userId || req.params.id;
    
    // If trainer, allow access to any resource
    if (req.user.role === 'trainer') {
      return next();
    }
    
    // If client, only allow access to their own resources
    if (req.user.role === 'client' && req.user._id.toString() === userId) {
      return next();
    }
    
    res.status(403).json({ message: 'Access denied. You can only access your own resources.' });
  } catch (error) {
    console.error('Authorization error:', error);
    res.status(500).json({ message: 'Authorization check failed' });
  }
};

// Check if trainer owns the client
const isTrainerOfClient = async (req, res, next) => {
  try {
    const clientId = req.params.userId || req.params.clientId;
    
    // Only trainers can use this middleware
    if (req.user.role !== 'trainer') {
      return res.status(403).json({ message: 'Access denied. Trainer role required.' });
    }
    
    // Check if the client belongs to this trainer
    const client = await User.findById(clientId);
    
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    
    if (client.trainer?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. This client is not assigned to you.' });
    }
    
    next();
  } catch (error) {
    console.error('Trainer authorization error:', error);
    res.status(500).json({ message: 'Authorization check failed' });
  }
};

// Generate JWT token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d',
  });
};

// Verify token utility
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};

module.exports = {
  protect,
  authorize,
  isTrainer,
  isClient,
  isOwnerOrTrainer,
  isTrainerOfClient,
  generateToken,
  verifyToken
};