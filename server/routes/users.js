const express = require('express');
const { body, validationResult, query } = require('express-validator');
const User = require('../models/User');
const { protect, isTrainer, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @desc    Get all clients (for trainers)
// @route   GET /api/users/clients
// @access  Private (Trainer only)
router.get('/clients', isTrainer, [
  query('search')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Search query cannot exceed 50 characters'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { search, limit = 20 } = req.query;
    
    let query = { 
      trainer: req.user._id, 
      role: 'client',
      isActive: true 
    };

    // Add search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const clients = await User.find(query)
      .select('-password')
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: clients.length,
      data: clients
    });

  } catch (error) {
    console.error('Get clients error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get all available trainers
// @route   GET /api/users/trainers
// @access  Private
router.get('/trainers', [
  query('search')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Search query cannot exceed 50 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { search } = req.query;
    
    let query = { 
      role: 'trainer',
      isActive: true 
    };

    // Add search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { bio: { $regex: search, $options: 'i' } }
      ];
    }

    const trainers = await User.find(query)
      .select('name email bio avatar createdAt')
      .sort({ createdAt: -1 });

    // Add client count for each trainer
    const trainersWithStats = await Promise.all(
      trainers.map(async (trainer) => {
        const clientCount = await User.countClients(trainer._id);
        return {
          ...trainer.toJSON(),
          clientCount
        };
      })
    );

    res.json({
      success: true,
      count: trainersWithStats.length,
      data: trainersWithStats
    });

  } catch (error) {
    console.error('Get trainers error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get user profile
// @route   GET /api/users/:id
// @access  Private (Own profile or trainer viewing client)
router.get('/:id', async (req, res) => {
  try {
    const requestedUserId = req.params.id;
    const currentUser = req.user;

    // Check if user can view this profile
    let canView = false;

    if (currentUser._id.toString() === requestedUserId) {
      // User viewing their own profile
      canView = true;
    } else if (currentUser.role === 'trainer') {
      // Trainer viewing client profile - check if client is assigned to trainer
      const targetUser = await User.findById(requestedUserId);
      if (targetUser && targetUser.trainer?.toString() === currentUser._id.toString()) {
        canView = true;
      }
    }

    if (!canView) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const user = await User.findById(requestedUserId)
      .populate('trainer', 'name email bio')
      .select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      data: user
    });

  } catch (error) {
    console.error('Get user profile error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Assign trainer to client
// @route   PUT /api/users/:id/assign-trainer
// @access  Private (Client only - for self assignment)
router.put('/:id/assign-trainer', [
  body('trainerId')
    .isMongoId()
    .withMessage('Valid trainer ID is required')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const clientId = req.params.id;
    const { trainerId } = req.body;

    // Check if current user is the client being updated
    if (req.user._id.toString() !== clientId || req.user.role !== 'client') {
      return res.status(403).json({ message: 'You can only assign a trainer to your own account' });
    }

    // Verify trainer exists and is active
    const trainer = await User.findById(trainerId);
    if (!trainer || trainer.role !== 'trainer' || !trainer.isActive) {
      return res.status(400).json({ message: 'Invalid trainer selected' });
    }

    // Update client's trainer
    const client = await User.findByIdAndUpdate(
      clientId,
      { trainer: trainerId },
      { new: true, runValidators: true }
    ).populate('trainer', 'name email bio');

    res.json({
      success: true,
      message: 'Trainer assigned successfully',
      data: client
    });

  } catch (error) {
    console.error('Assign trainer error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});
// @desc    Remove trainer from client
// @route   DELETE /api/users/:id/trainer
// @access  Private (Client or their trainer)
router.delete('/:id/trainer', async (req, res) => {
  try {
    const clientId = req.params.id;

    // Get the client
    const client = await User.findById(clientId);
    if (!client || client.role !== 'client') {
      return res.status(404).json({ message: 'Client not found' });
    }

    // Check permissions - client can remove their own trainer, or trainer can remove themselves
    const canRemove = 
      req.user._id.toString() === clientId || // Client removing their trainer
      (req.user.role === 'trainer' && client.trainer?.toString() === req.user._id.toString()); // Trainer removing themselves

    if (!canRemove) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Remove trainer assignment
    client.trainer = null;
    await client.save();

    res.json({
      success: true,
      message: 'Trainer assignment removed successfully'
    });

  } catch (error) {
    console.error('Remove trainer error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Update user profile (by trainer or self)
// @route   PUT /api/users/:id
// @access  Private
router.put('/:id', [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('bio')
    .optional()
    .isLength({ max: 200 })
    .withMessage('Bio cannot exceed 200 characters'),
  body('goals')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Goals cannot exceed 500 characters'),
  body('weight')
    .optional()
    .isNumeric()
    .isFloat({ min: 0, max: 500 })
    .withMessage('Weight must be between 0 and 500'),
  body('height')
    .optional()
    .isNumeric()
    .isFloat({ min: 0, max: 300 })
    .withMessage('Height must be between 0 and 300'),
  body('age')
    .optional()
    .isInt({ min: 0, max: 120 })
    .withMessage('Age must be between 0 and 120')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const targetUserId = req.params.id;
    const currentUser = req.user;

    // Check if user can update this profile
    let canUpdate = false;

    if (currentUser._id.toString() === targetUserId) {
      // User updating their own profile
      canUpdate = true;
    } else if (currentUser.role === 'trainer') {
      // Trainer updating client profile - check if client is assigned to trainer
      const targetUser = await User.findById(targetUserId);
      if (targetUser && targetUser.trainer?.toString() === currentUser._id.toString()) {
        canUpdate = true;
      }
    }

    if (!canUpdate) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { name, bio, goals, weight, height, age } = req.body;

    const user = await User.findByIdAndUpdate(
      targetUserId,
      { name, bio, goals, weight, height, age },
      { 
        new: true, 
        runValidators: true,
        omitUndefined: true // Only update provided fields
      }
    ).populate('trainer', 'name email bio');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: user
    });

  } catch (error) {
    console.error('Update profile error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get client statistics (for trainers)
// @route   GET /api/users/:id/stats
// @access  Private (Trainer only for their clients, or self)
router.get('/:id/stats', async (req, res) => {
  try {
    const targetUserId = req.params.id;
    const currentUser = req.user;

    // Check permissions
    let canView = false;

    if (currentUser._id.toString() === targetUserId) {
      // User viewing their own stats
      canView = true;
    } else if (currentUser.role === 'trainer') {
      // Trainer viewing client stats
      const targetUser = await User.findById(targetUserId);
      if (targetUser && targetUser.trainer?.toString() === currentUser._id.toString()) {
        canView = true;
      }
    }

    if (!canView) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Import models here to avoid circular dependency
    const Workout = require('../models/Workout');
    const Progress = require('../models/Progress');

    // Get basic user stats
    const user = await User.findById(targetUserId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Calculate workout stats
    const totalWorkouts = await Workout.countDocuments({ 
      assignedTo: targetUserId, 
      isActive: true 
    });

    const completedWorkouts = await Workout.countDocuments({ 
      assignedTo: targetUserId, 
      isActive: true,
      completedSessions: { $gt: 0 }
    });

    // Calculate progress stats
    const totalProgressEntries = await Progress.countDocuments({ user: targetUserId });

    // Get recent progress (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentProgress = await Progress.countDocuments({
      user: targetUserId,
      date: { $gte: thirtyDaysAgo }
    });

    // Get most performed exercise
    const exerciseStats = await Progress.aggregate([
      { $match: { user: user._id } },
      { $group: { _id: '$exercise', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 1 }
    ]);

    const stats = {
      user: {
        name: user.name,
        role: user.role,
        joinDate: user.createdAt,
        lastLogin: user.lastLogin,
        isActive: user.isActive
      },
      workouts: {
        total: totalWorkouts,
        completed: completedWorkouts,
        completionRate: totalWorkouts > 0 ? Math.round((completedWorkouts / totalWorkouts) * 100) : 0
      },
      progress: {
        totalEntries: totalProgressEntries,
        recentEntries: recentProgress,
        favoriteExercise: exerciseStats.length > 0 ? exerciseStats[0]._id : null
      },
      physical: {
        currentWeight: user.weight,
        height: user.height,
        age: user.age
      }
    };

    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Get user stats error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Search users (for trainers to find clients)
// @route   GET /api/users/search
// @access  Private (Trainer only)
router.get('/search', isTrainer, [
  query('q')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Search query must be between 2 and 50 characters'),
  query('role')
    .optional()
    .isIn(['client', 'trainer'])
    .withMessage('Role must be client or trainer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Limit must be between 1 and 20')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { q, role = 'client', limit = 10 } = req.query;

    const searchQuery = {
      role,
      isActive: true,
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ]
    };

    // If searching for clients, exclude those already assigned to this trainer
    if (role === 'client') {
      searchQuery.$and = [
        { $or: [{ trainer: null }, { trainer: { $ne: req.user._id } }] }
      ];
    }

    const users = await User.find(searchQuery)
      .select('name email bio avatar createdAt')
      .limit(parseInt(limit))
      .sort({ name: 1 });

    res.json({
      success: true,
      query: q,
      count: users.length,
      data: users
    });

  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;