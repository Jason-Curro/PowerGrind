const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Progress = require('../models/Progress');
const Workout = require('../models/Workout');
const { protect, isOwnerOrTrainer } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @desc    Get progress entries for user
// @route   GET /api/progress
// @access  Private
router.get('/', [
  query('userId')
    .optional()
    .isMongoId()
    .withMessage('Valid user ID required'),
  query('exercise')
    .optional()
    .isString()
    .withMessage('Exercise name must be a string'),
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be valid ISO date'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be valid ISO date'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { userId, exercise, startDate, endDate, limit = 20 } = req.query;
    
    let targetUserId = req.user._id;
    
    if (userId) {
      if (req.user.role === 'trainer') {
        targetUserId = userId;
      } else if (req.user._id.toString() !== userId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    let query = { user: targetUserId };
    
    if (exercise) {
      query.exercise = new RegExp(exercise, 'i');
    }
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const progress = await Progress.find(query)
      .populate('workout', 'name category')
      .populate('user', 'name email')
      .sort({ date: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: progress.length,
      data: progress
    });

  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get progress analytics - SPOSTATA QUI!
// @route   GET /api/progress/analytics
// @access  Private
router.get('/analytics', [
  query('period')
    .optional()
    .isIn(['week', 'month', '3months', '6months', 'year'])
    .withMessage('Period must be one of: week, month, 3months, 6months, year'),
  query('userId')
    .optional()
    .isMongoId()
    .withMessage('Valid user ID required')
], async (req, res) => {
  try {
    const { period = 'month', userId } = req.query;
    
    let targetUserId = req.user._id;
    if (userId && req.user.role === 'trainer') {
      targetUserId = userId;
    }

    const endDate = new Date();
    const startDate = new Date();
    
    switch (period) {
      case 'week':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(endDate.getMonth() - 1);
        break;
      case '3months':
        startDate.setMonth(endDate.getMonth() - 3);
        break;
      case '6months':
        startDate.setMonth(endDate.getMonth() - 6);
        break;
      case 'year':
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
    }

    const progressData = await Progress.find({
      user: targetUserId,
      date: { $gte: startDate, $lte: endDate }
    }).sort({ date: 1 });

    const analytics = {
      totalSessions: progressData.length,
      totalVolume: progressData.reduce((sum, p) => sum + (p.totalVolume || 0), 0),
      averageDifficulty: progressData.length > 0 
        ? progressData.reduce((sum, p) => sum + (p.difficulty || 5), 0) / progressData.length 
        : 0,
      uniqueExercises: [...new Set(progressData.map(p => p.exercise))].length,
      completionRate: progressData.length > 0
        ? progressData.reduce((sum, p) => sum + (p.completionRate || 0), 0) / progressData.length
        : 0,
      progressByDay: {},
      exerciseFrequency: {}
    };

    progressData.forEach(progress => {
      const day = progress.date.toISOString().split('T')[0];
      if (!analytics.progressByDay[day]) {
        analytics.progressByDay[day] = { sessions: 0, volume: 0 };
      }
      analytics.progressByDay[day].sessions += 1;
      analytics.progressByDay[day].volume += progress.totalVolume || 0;

      analytics.exerciseFrequency[progress.exercise] = 
        (analytics.exerciseFrequency[progress.exercise] || 0) + 1;
    });

    res.json({
      success: true,
      period,
      dateRange: { startDate, endDate },
      data: analytics
    });

  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get weekly summary - SPOSTATA QUI!
// @route   GET /api/progress/summary/weekly
// @access  Private
router.get('/summary/weekly', [
  query('week')
    .optional()
    .isISO8601()
    .withMessage('Week start date must be valid ISO date'),
  query('userId')
    .optional()
    .isMongoId()
    .withMessage('Valid user ID required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { week, userId } = req.query;
    
    let targetUserId = req.user._id;
    if (userId && req.user.role === 'trainer') {
      targetUserId = userId;
    }

    let startOfWeek = new Date();
    if (week) {
      startOfWeek = new Date(week);
    } else {
      const day = startOfWeek.getDay();
      const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
      startOfWeek.setDate(diff);
      startOfWeek.setHours(0, 0, 0, 0);
    }

    const summary = await Progress.getWeeklySummary(targetUserId, startOfWeek);

    res.json({
      success: true,
      weekStart: startOfWeek,
      data: summary[0] || {
        totalWorkouts: 0,
        totalVolume: 0,
        totalDuration: 0,
        averageDifficulty: 0,
        uniqueExercises: 0
      }
    });

  } catch (error) {
    console.error('Get weekly summary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get exercise progress over time - SPOSTATA QUI!
// @route   GET /api/progress/exercise/:exerciseName
// @access  Private
router.get('/exercise/:exerciseName', [
  query('userId')
    .optional()
    .isMongoId()
    .withMessage('Valid user ID required'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { exerciseName } = req.params;
    const { userId, limit = 10 } = req.query;
    
    let targetUserId = req.user._id;
    if (userId && req.user.role === 'trainer') {
      targetUserId = userId;
    }

    const progress = await Progress.getExerciseProgress(
      targetUserId, 
      exerciseName, 
      parseInt(limit)
    );

    res.json({
      success: true,
      exercise: exerciseName,
      count: progress.length,
      data: progress
    });

  } catch (error) {
    console.error('Get exercise progress error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get workout statistics - SPOSTATA QUI!
// @route   GET /api/progress/workout/:workoutId/stats
// @access  Private
router.get('/workout/:workoutId/stats', async (req, res) => {
  try {
    const { workoutId } = req.params;
    
    const workout = await Workout.findById(workoutId);
    if (!workout) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    const hasAccess = 
      workout.assignedTo.toString() === req.user._id.toString() ||
      workout.createdBy.toString() === req.user._id.toString();

    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const stats = await Progress.getWorkoutStats(req.user._id, workoutId);

    res.json({
      success: true,
      workoutId,
      data: stats[0] || null
    });

  } catch (error) {
    console.error('Get workout stats error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Workout not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get single progress entry - ORA DOPO LE ROUTE SPECIFICHE!
// @route   GET /api/progress/:id
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const progress = await Progress.findById(req.params.id)
      .populate('workout', 'name category')
      .populate('user', 'name email');

    if (!progress) {
      return res.status(404).json({ message: 'Progress entry not found' });
    }

    const hasAccess = 
      progress.user._id.toString() === req.user._id.toString() ||
      req.user.role === 'trainer';

    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({
      success: true,
      data: progress
    });

  } catch (error) {
    console.error('Get progress entry error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Progress entry not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Create progress entry
// @route   POST /api/progress
// @access  Private
router.post('/', [
  body('workout')
    .isMongoId()
    .withMessage('Valid workout ID is required'),
  body('exercise')
    .trim()
    .notEmpty()
    .withMessage('Exercise name is required'),
  body('sets')
    .isArray({ min: 1 })
    .withMessage('At least one set is required'),
  body('sets.*.reps')
    .isInt({ min: 1 })
    .withMessage('Reps must be at least 1'),
  body('sets.*.weight')
    .isFloat({ min: 0 })
    .withMessage('Weight must be positive'),
  body('difficulty')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Difficulty must be between 1 and 10'),
  body('bodyWeight')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Body weight must be positive')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { workout, exercise, sets, duration, notes, difficulty, mood, bodyWeight } = req.body;

    const workoutDoc = await Workout.findById(workout);
    if (!workoutDoc) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    const hasAccess = 
      workoutDoc.assignedTo.toString() === req.user._id.toString() ||
      workoutDoc.createdBy.toString() === req.user._id.toString();

    if (!hasAccess) {
      return res.status(403).json({ message: 'Not authorized to log progress for this workout' });
    }

    const completedSets = sets.filter(set => set.completed !== false).length;

    const progress = await Progress.create({
      user: req.user._id,
      workout,
      exercise,
      sets,
      totalSets: sets.length,
      completedSets,
      duration,
      notes,
      difficulty,
      mood,
      bodyWeight
    });

    const populatedProgress = await Progress.findById(progress._id)
      .populate('workout', 'name category')
      .populate('user', 'name email');

    res.status(201).json({
      success: true,
      message: 'Progress logged successfully',
      data: populatedProgress
    });

  } catch (error) {
    console.error('Create progress error:', error);
    res.status(500).json({ message: 'Server error during progress creation' });
  }
});

// @desc    Update progress entry
// @route   PUT /api/progress/:id
// @access  Private (Owner only)
router.put('/:id', [
  body('sets')
    .optional()
    .isArray({ min: 1 })
    .withMessage('At least one set is required'),
  body('sets.*.reps')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Reps must be at least 1'),
  body('sets.*.weight')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Weight must be positive'),
  body('difficulty')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Difficulty must be between 1 and 10')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    let progress = await Progress.findById(req.params.id);
    
    if (!progress) {
      return res.status(404).json({ message: 'Progress entry not found' });
    }

    if (progress.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this progress entry' });
    }

    const { sets, duration, notes, difficulty, mood, bodyWeight } = req.body;

    if (sets) {
      progress.sets = sets;
      progress.totalSets = sets.length;
      progress.completedSets = sets.filter(set => set.completed !== false).length;
    }
    if (duration !== undefined) progress.duration = duration;
    if (notes !== undefined) progress.notes = notes;
    if (difficulty !== undefined) progress.difficulty = difficulty;
    if (mood !== undefined) progress.mood = mood;
    if (bodyWeight !== undefined) progress.bodyWeight = bodyWeight;

    await progress.save();

    const populatedProgress = await Progress.findById(progress._id)
      .populate('workout', 'name category')
      .populate('user', 'name email');

    res.json({
      success: true,
      message: 'Progress updated successfully',
      data: populatedProgress
    });

  } catch (error) {
    console.error('Update progress error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Progress entry not found' });
    }
    res.status(500).json({ message: 'Server error during progress update' });
  }
});

// @desc    Delete progress entry
// @route   DELETE /api/progress/:id
// @access  Private (Owner only)
router.delete('/:id', async (req, res) => {
  try {
    const progress = await Progress.findById(req.params.id);
    
    if (!progress) {
      return res.status(404).json({ message: 'Progress entry not found' });
    }

    if (progress.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this progress entry' });
    }

    await Progress.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Progress entry deleted successfully'
    });

  } catch (error) {
    console.error('Delete progress error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Progress entry not found' });
    }
    res.status(500).json({ message: 'Server error during progress deletion' });
  }
});

module.exports = router;