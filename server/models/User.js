const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters']
  },
  role: {
    type: String,
    enum: ['client', 'trainer'],
    default: 'client'
  },
  trainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  avatar: {
    type: String,
    default: ''
  },
  bio: {
    type: String,
    maxlength: [200, 'Bio cannot exceed 200 characters'],
    default: ''
  },
  goals: {
    type: String,
    maxlength: [500, 'Goals cannot exceed 500 characters'],
    default: ''
  },
  // Physical stats
  weight: {
    type: Number,
    min: [0, 'Weight must be positive']
  },
  height: {
    type: Number,
    min: [0, 'Height must be positive']
  },
  age: {
    type: Number,
    min: [0, 'Age must be positive']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for performance
userSchema.index({ email: 1 });
userSchema.index({ role: 1 });
userSchema.index({ trainer: 1 });

// Hash password before saving
userSchema.pre('save', async function(next) {
  // Only hash if password is modified or new
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Get user without password
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  return user;
};

// Get full name for display
userSchema.virtual('displayName').get(function() {
  return this.name;
});

// Static method to find clients of a trainer
userSchema.statics.findClientsByTrainer = function(trainerId) {
  return this.find({ trainer: trainerId, role: 'client' }).select('-password');
};

// Static method to count clients
userSchema.statics.countClients = function(trainerId) {
  return this.countDocuments({ trainer: trainerId, role: 'client' });
};

module.exports = mongoose.model('User', userSchema);