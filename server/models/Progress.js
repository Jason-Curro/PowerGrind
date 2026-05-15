const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required']
  },
  workout: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workout',
    required: [true, 'Workout is required']
  },
  exercise: {
    type: String,
    required: [true, 'Exercise name is required'],
    trim: true
  },
  date: {
    type: Date,
    required: [true, 'Date is required'],
    default: Date.now
  },
  sets: [{
    reps: {
      type: Number,
      required: true,
      min: [1, 'Must have at least 1 rep']
    },
    weight: {
      type: Number,
      required: true,
      min: [0, 'Weight cannot be negative']
    },
    completed: {
      type: Boolean,
      default: true
    }
  }],
  totalSets: {
    type: Number,
    required: true,
    min: 1
  },
  completedSets: {
    type: Number,
    default: 0,
    min: 0
  },
  duration: {
    type: Number, // in seconds
    min: [0, 'Duration cannot be negative']
  },
  notes: {
    type: String,
    maxlength: [300, 'Notes cannot exceed 300 characters'],
    default: ''
  },
  difficulty: {
    type: Number,
    min: 1,
    max: 10, // 1-10 scale
    default: 5
  },
  mood: {
    type: String,
    enum: ['excellent', 'good', 'average', 'poor', 'terrible'],
    default: 'average'
  },
  bodyWeight: {
    type: Number,
    min: [0, 'Body weight must be positive']
  }
}, {
  timestamps: true
});

// Compound indexes for performance
progressSchema.index({ user: 1, date: -1 });
progressSchema.index({ user: 1, exercise: 1, date: -1 });
progressSchema.index({ workout: 1, date: -1 });

// Virtual for completion percentage
progressSchema.virtual('completionRate').get(function() {
  if (this.totalSets === 0) return 0;
  return Math.round((this.completedSets / this.totalSets) * 100);
});

// Virtual for total volume
progressSchema.virtual('totalVolume').get(function() {
  return this.sets.reduce((total, set) => {
    return total + (set.reps * set.weight);
  }, 0);
});

// Virtual for max weight in session
progressSchema.virtual('maxWeight').get(function() {
  if (this.sets.length === 0) return 0;
  return Math.max(...this.sets.map(set => set.weight));
});

// Virtual for total reps
progressSchema.virtual('totalReps').get(function() {
  return this.sets.reduce((total, set) => total + set.reps, 0);
});

// Static method to get progress by user and date range
progressSchema.statics.getProgressByDateRange = function(userId, startDate, endDate) {
  return this.find({
    user: userId,
    date: {
      $gte: startDate,
      $lte: endDate
    }
  }).sort({ date: -1 });
};

// Static method to get exercise progress over time
progressSchema.statics.getExerciseProgress = function(userId, exerciseName, limit = 10) {
  return this.find({
    user: userId,
    exercise: exerciseName
  })
  .sort({ date: -1 })
  .limit(limit)
  .populate('workout', 'name');
};

// Static method to get workout statistics
progressSchema.statics.getWorkoutStats = function(userId, workoutId) {
  return this.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        workout: new mongoose.Types.ObjectId(workoutId)
      }
    },
    {
      $group: {
        _id: '$workout',
        totalSessions: { $sum: 1 },
        averageCompletion: { $avg: '$completionRate' },
        totalVolume: { $sum: '$totalVolume' },
        lastWorkout: { $max: '$date' },
        averageDifficulty: { $avg: '$difficulty' }
      }
    }
  ]);
};

// Static method to get user's weekly summary
progressSchema.statics.getWeeklySummary = function(userId, startOfWeek) {
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);

  return this.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        date: {
          $gte: startOfWeek,
          $lt: endOfWeek
        }
      }
    },
    {
      $group: {
        _id: null,
        totalWorkouts: { $sum: 1 },
        totalVolume: { $sum: '$totalVolume' },
        totalDuration: { $sum: '$duration' },
        averageDifficulty: { $avg: '$difficulty' },
        exercises: { $addToSet: '$exercise' }
      }
    },
    {
      $project: {
        _id: 0,
        totalWorkouts: 1,
        totalVolume: 1,
        totalDuration: 1,
        averageDifficulty: 1,
        uniqueExercises: { $size: '$exercises' }
      }
    }
  ]);
};

// Method to update completion rate
progressSchema.methods.updateCompletionRate = function() {
  this.completedSets = this.sets.filter(set => set.completed).length;
  return this.save();
};

// Pre-save middleware to calculate completed sets
progressSchema.pre('save', function(next) {
  if (this.sets && this.sets.length > 0) {
    this.completedSets = this.sets.filter(set => set.completed).length;
    this.totalSets = this.sets.length;
  }
  next();
});

module.exports = mongoose.model('Progress', progressSchema);