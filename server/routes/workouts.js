const express = require('express');
const { body, validationResult } = require('express-validator');
const Workout = require('../models/Workout');
const User = require('../models/User');
const { protect, isTrainer, isOwnerOrTrainer } = require('../middleware/auth');

const router = express.Router();

// All routes are protected
router.use(protect);

// @desc    Get all workouts for current user
// @route   GET /api/workouts
// @access  Private
router.get('/', async (req, res) => {
  try {
    let workouts;

    if (req.user.role === 'trainer') {
      // Trainers see workouts they created
      workouts = await Workout.findByTrainer(req.user._id);
    } else {
      // Clients see workouts assigned to them
      workouts = await Workout.findByUser(req.user._id);
    }

    res.json({
      success: true,
      count: workouts.length,
      data: workouts
    });
  } catch (error) {
    console.error('Get workouts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get single workout
// @route   GET /api/workouts/:id
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const workout = await Workout.findById(req.params.id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    if (!workout) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    // Check if user has access to this workout
    const hasAccess = 
      workout.assignedTo._id.toString() === req.user._id.toString() ||
      workout.createdBy._id.toString() === req.user._id.toString();

    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({
      success: true,
      data: workout
    });
  } catch (error) {
    console.error('Get workout error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Workout not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Create new workout
// @route   POST /api/workouts
// @access  Private (Trainer only)
router.post('/', isTrainer, [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Workout name must be between 1 and 100 characters'),
  body('assignedTo')
    .isMongoId()
    .withMessage('Valid user ID is required'),
  body('exercises')
    .isArray({ min: 1 })
    .withMessage('At least one exercise is required'),
  body('exercises.*.name')
    .trim()
    .notEmpty()
    .withMessage('Exercise name is required'),
  body('exercises.*.sets')
    .isInt({ min: 1 })
    .withMessage('Sets must be at least 1'),
  body('exercises.*.reps')
    .isInt({ min: 1 })
    .withMessage('Reps must be at least 1'),
  body('exercises.*.weight')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Weight must be positive')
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

    const { name, description, category, difficulty, exercises, assignedTo, duration, tags } = req.body;

    // Verify assigned user exists and is a client
    const assignedUser = await User.findById(assignedTo);
    if (!assignedUser) {
      return res.status(404).json({ message: 'Assigned user not found' });
    }

    if (assignedUser.role !== 'client') {
      return res.status(400).json({ message: 'Workouts can only be assigned to clients' });
    }

    // Add order to exercises if not provided
    const orderedExercises = exercises.map((exercise, index) => ({
      ...exercise,
      order: exercise.order !== undefined ? exercise.order : index
    }));

    const workout = await Workout.create({
      name,
      description,
      category,
      difficulty,
      exercises: orderedExercises,
      assignedTo,
      createdBy: req.user._id,
      duration,
      tags
    });

    const populatedWorkout = await Workout.findById(workout._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Workout created successfully',
      data: populatedWorkout
    });

  } catch (error) {
    console.error('Create workout error:', error);
    res.status(500).json({ message: 'Server error during workout creation' });
  }
});
// @desc    Update workout
// @route   PUT /api/workouts/:id
// @access  Private (Creator only)
router.put('/:id', [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Workout name must be between 1 and 100 characters'),
  body('exercises')
    .optional()
    .isArray({ min: 1 })
    .withMessage('At least one exercise is required'),
  body('exercises.*.name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Exercise name is required'),
  body('exercises.*.sets')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Sets must be at least 1'),
  body('exercises.*.reps')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Reps must be at least 1')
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

    let workout = await Workout.findById(req.params.id);
    
    if (!workout) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    // Check if user is the creator
    if (workout.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this workout' });
    }

    const { name, description, category, difficulty, exercises, duration, tags } = req.body;

    // Update exercises with proper ordering if provided
    let updatedExercises = workout.exercises;
    if (exercises) {
      updatedExercises = exercises.map((exercise, index) => ({
        ...exercise,
        order: exercise.order !== undefined ? exercise.order : index
      }));
    }

    workout = await Workout.findByIdAndUpdate(
      req.params.id,
      {
        name,
        description,
        category,
        difficulty,
        exercises: updatedExercises,
        duration,
        tags
      },
      {
        new: true,
        runValidators: true
      }
    ).populate('assignedTo', 'name email')
     .populate('createdBy', 'name email');

    res.json({
      success: true,
      message: 'Workout updated successfully',
      data: workout
    });

  } catch (error) {
    console.error('Update workout error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Workout not found' });
    }
    res.status(500).json({ message: 'Server error during workout update' });
  }
});

// @desc    Delete workout
// @route   DELETE /api/workouts/:id
// @access  Private (Creator only)
router.delete('/:id', async (req, res) => {
  try {
    const workout = await Workout.findById(req.params.id);
    
    if (!workout) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    // Check if user is the creator
    if (workout.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this workout' });
    }

    // Soft delete - mark as inactive
    workout.isActive = false;
    await workout.save();

    res.json({
      success: true,
      message: 'Workout deleted successfully'
    });

  } catch (error) {
    console.error('Delete workout error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Workout not found' });
    }
    res.status(500).json({ message: 'Server error during workout deletion' });
  }
});

// @desc    Mark workout as completed
// @route   POST /api/workouts/:id/complete
// @access  Private (Assigned user only)
router.post('/:id/complete', async (req, res) => {
  try {
    const workout = await Workout.findById(req.params.id);
    
    if (!workout) {
      return res.status(404).json({ message: 'Workout not found' });
    }

    // Check if user is assigned to this workout
    if (workout.assignedTo.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to complete this workout' });
    }

    await workout.markCompleted();

    res.json({
      success: true,
      message: 'Workout marked as completed',
      data: {
        completedSessions: workout.completedSessions,
        lastCompleted: workout.lastCompleted
      }
    });

  } catch (error) {
    console.error('Complete workout error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Workout not found' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get workout templates
// @route   GET /api/workouts/templates
// @access  Private (Trainer only)
router.get('/templates', isTrainer, async (req, res) => {
  try {
    const templates = await Workout.find({
      createdBy: req.user._id,
      isTemplate: true,
      isActive: true
    }).sort({ updatedAt: -1 });

    res.json({
      success: true,
      count: templates.length,
      data: templates
    });
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Create workout from template
// @route   POST /api/workouts/templates/:id/use
// @access  Private (Trainer only)
router.post('/templates/:id/use', isTrainer, [
  body('assignedTo')
    .isMongoId()
    .withMessage('Valid user ID is required'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Workout name must be between 1 and 100 characters')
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

    const template = await Workout.findById(req.params.id);
    
    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }

    if (template.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to use this template' });
    }

    const { assignedTo, name } = req.body;

    // Verify assigned user exists and is a client
    const assignedUser = await User.findById(assignedTo);
    if (!assignedUser || assignedUser.role !== 'client') {
      return res.status(400).json({ message: 'Invalid client assignment' });
    }

    // Create new workout from template
    const newWorkout = await Workout.create({
      name: name || template.name,
      description: template.description,
      category: template.category,
      difficulty: template.difficulty,
      exercises: template.exercises,
      assignedTo,
      createdBy: req.user._id,
      duration: template.duration,
      tags: template.tags,
      isTemplate: false
    });

    const populatedWorkout = await Workout.findById(newWorkout._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Workout created from template',
      data: populatedWorkout
    });

  } catch (error) {
    console.error('Create from template error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;