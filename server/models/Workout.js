const mongoose = require('mongoose');

const exerciseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Exercise name is required'],
    trim: true
  },
  sets: {
    type: Number,
    required: [true, 'Sets are required'],
    min: [1, 'Must have at least 1 set']
  },
  reps: {
    type: Number,
    required: [true, 'Reps are required'],
    min: [1, 'Must have at least 1 rep']
  },
  weight: {
    type: Number,
    min: [0, 'Weight cannot be negative'],
    default: 0
  },
  restTime: {
    type: Number, // in seconds
    min: [0, 'Rest time cannot be negative'],
    default: 60
  },
  notes: {
    type: String,
    maxlength: [200, 'Notes cannot exceed 200 characters'],
    default: ''
  },
  order: {
    type: Number,
    required: true,
    min: 0
  }
});

const workoutSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Workout name is required'],
    trim: true,
    maxlength: [100, 'Workout name cannot exceed 100 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters'],
    default: ''
  },
  category: {
    type: String,
    enum: ['strength', 'cardio', 'flexibility', 'mixed'],
    default: 'strength'
  },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'beginner'
  },
  exercises: [exerciseSchema],
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Workout must be assigned to a user']
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Workout must have a creator']
  },
  duration: {
    type: Number, // estimated duration in minutes
    min: [1, 'Duration must be at least 1 minute']
  },
  isTemplate: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  completedSessions: {
    type: Number,
    default: 0,
    min: 0
  },
  lastCompleted: {
    type: Date
  }
}, {
  timestamps: true
});

// Indexes for performance
workoutSchema.index({ assignedTo: 1 });
workoutSchema.index({ createdBy: 1 });
workoutSchema.index({ category: 1 });
workoutSchema.index({ difficulty: 1 });
workoutSchema.index({ isActive: 1 });

// Virtual for total exercises count
workoutSchema.virtual('exerciseCount').get(function() {
  return this.exercises.length;
});

// Virtual for estimated calories (rough calculation)
workoutSchema.virtual('estimatedCalories').get(function() {
  // Basic calculation: 5 calories per minute (average)
  return this.duration ? this.duration * 5 : null;
});

// Static method to find workouts by user
workoutSchema.statics.findByUser = function(userId) {
  return this.find({ assignedTo: userId, isActive: true })
    .populate('createdBy', 'name email')
    .sort({ updatedAt: -1 });
};

// Static method to find workouts created by trainer
workoutSchema.statics.findByTrainer = function(trainerId) {
  return this.find({ createdBy: trainerId, isActive: true })
    .populate('assignedTo', 'name email')
    .sort({ updatedAt: -1 });
};

// Method to mark workout as completed
workoutSchema.methods.markCompleted = function() {
  this.completedSessions += 1;
  this.lastCompleted = new Date();
  return this.save();
};

// Method to calculate total volume (sets x reps x weight)
workoutSchema.methods.calculateVolume = function() {
  return this.exercises.reduce((total, exercise) => {
    return total + (exercise.sets * exercise.reps * (exercise.weight || 0));
  }, 0);
};

// Middleware to sort exercises by order before saving
workoutSchema.pre('save', function(next) {
  if (this.exercises && this.exercises.length > 0) {
    this.exercises.sort((a, b) => a.order - b.order);
  }
  next();
});

module.exports = mongoose.model('Workout', workoutSchema);