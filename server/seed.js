const mongoose = require('mongoose');
const User = require('./models/User');
const Workout = require('./models/Workout');
const Progress = require('./models/Progress');
require('dotenv').config();

const connectDB = require('./config/database');

const seedData = async () => {
  try {
    await connectDB();

    console.log('Cleaning old data...');
    // Decommentare per cancellare i dati esistenti
    // await User.deleteMany({});
    // await Workout.deleteMany({});
    // await Progress.deleteMany({});

    console.log('Creating users...');
    
    // Crea un trainer di esempio
    const trainer = await User.create({
      name: 'Mario Rossi',
      email: 'trainer@powergrind.com',
      password: 'password123',
      role: 'trainer'
    });

    // Crea un client di esempio
    const client = await User.create({
      name: 'Luigi Verdi',
      email: 'client@powergrind.com',
      password: 'password123',
      role: 'client',
      trainer: trainer._id
    });

    console.log('Creating workouts...');

    const workout1 = await Workout.create({
      name: 'Full Body Strength',
      description: 'Complete full body workout for building overall strength and muscle mass',
      category: 'strength',
      difficulty: 'intermediate',
      duration: 60,
      createdBy: trainer._id,
      assignedTo: client._id,
      tags: ['strength', 'full-body', 'mass-building'],
      exercises: [
        {
          name: 'Squat',
          sets: 4,
          reps: 10,
          weight: 80,
          restTime: 90,
          notes: 'Keep your back straight and core engaged',
          order: 0
        },
        {
          name: 'Bench Press',
          sets: 4,
          reps: 8,
          weight: 70,
          restTime: 120,
          notes: 'Full range of motion, touch chest',
          order: 1
        },
        {
          name: 'Deadlift',
          sets: 3,
          reps: 8,
          weight: 100,
          restTime: 120,
          notes: 'Engage your core, keep back neutral',
          order: 2
        },
        {
          name: 'Pull-ups',
          sets: 3,
          reps: 10,
          weight: 0,
          restTime: 90,
          notes: 'Use assistance band if needed',
          order: 3
        },
        {
          name: 'Overhead Press',
          sets: 3,
          reps: 10,
          weight: 40,
          restTime: 90,
          notes: 'Don\'t arch your back excessively',
          order: 4
        }
      ]
    });

    const workout2 = await Workout.create({
      name: 'Upper Body Push',
      description: 'Focus on chest, shoulders, and triceps development',
      category: 'strength',
      difficulty: 'intermediate',
      duration: 45,
      createdBy: trainer._id,
      assignedTo: client._id,
      tags: ['upper-body', 'push', 'chest', 'shoulders'],
      exercises: [
        {
          name: 'Bench Press',
          sets: 4,
          reps: 8,
          weight: 70,
          restTime: 120,
          notes: 'Focus on controlled movement',
          order: 0
        },
        {
          name: 'Incline Dumbbell Press',
          sets: 3,
          reps: 10,
          weight: 25,
          restTime: 90,
          notes: 'Upper chest focus, 30-45 degree angle',
          order: 1
        },
        {
          name: 'Overhead Press',
          sets: 4,
          reps: 8,
          weight: 40,
          restTime: 90,
          notes: 'Build shoulder strength',
          order: 2
        },
        {
          name: 'Tricep Dips',
          sets: 3,
          reps: 12,
          weight: 0,
          restTime: 60,
          notes: 'Lean forward slightly for chest activation',
          order: 3
        },
        {
          name: 'Lateral Raises',
          sets: 3,
          reps: 15,
          weight: 10,
          restTime: 60,
          notes: 'Light weight, controlled movement',
          order: 4
        }
      ]
    });

    const workout3 = await Workout.create({
      name: 'Leg Day Beast Mode',
      description: 'Complete lower body workout for serious leg development',
      category: 'strength',
      difficulty: 'advanced',
      duration: 60,
      createdBy: trainer._id,
      assignedTo: client._id,
      tags: ['legs', 'lower-body', 'advanced'],
      exercises: [
        {
          name: 'Squat',
          sets: 5,
          reps: 5,
          weight: 100,
          restTime: 180,
          notes: 'Heavy weight, low reps for strength',
          order: 0
        },
        {
          name: 'Romanian Deadlift',
          sets: 4,
          reps: 8,
          weight: 80,
          restTime: 120,
          notes: 'Hamstring focus, keep slight knee bend',
          order: 1
        },
        {
          name: 'Leg Press',
          sets: 4,
          reps: 12,
          weight: 150,
          restTime: 90,
          notes: 'Full range of motion',
          order: 2
        },
        {
          name: 'Leg Curl',
          sets: 3,
          reps: 12,
          weight: 40,
          restTime: 60,
          notes: 'Control the negative phase',
          order: 3
        },
        {
          name: 'Calf Raises',
          sets: 4,
          reps: 15,
          weight: 60,
          restTime: 45,
          notes: 'Pause at the top for 1 second',
          order: 4
        }
      ]
    });

    const workout4 = await Workout.create({
      name: 'HIIT Cardio Blast',
      description: 'High intensity interval training for fat loss and conditioning',
      category: 'cardio',
      difficulty: 'intermediate',
      duration: 30,
      createdBy: trainer._id,
      assignedTo: client._id,
      tags: ['cardio', 'hiit', 'fat-loss', 'conditioning'],
      exercises: [
        {
          name: 'Burpees',
          sets: 5,
          reps: 15,
          weight: 0,
          restTime: 60,
          notes: 'Explosive movement, full extension',
          order: 0
        },
        {
          name: 'Mountain Climbers',
          sets: 5,
          reps: 30,
          weight: 0,
          restTime: 45,
          notes: 'Keep core tight, fast pace',
          order: 1
        },
        {
          name: 'Jump Squats',
          sets: 5,
          reps: 12,
          weight: 0,
          restTime: 60,
          notes: 'Land softly, absorb impact',
          order: 2
        },
        {
          name: 'High Knees',
          sets: 5,
          reps: 30,
          weight: 0,
          restTime: 30,
          notes: 'Maximum effort, drive knees up',
          order: 3
        },
        {
          name: 'Box Jumps',
          sets: 5,
          reps: 10,
          weight: 0,
          restTime: 60,
          notes: 'Step down to avoid joint stress',
          order: 4
        }
      ]
    });

    const workout5 = await Workout.create({
      name: 'Beginner Complete Routine',
      description: 'Perfect starting point for your fitness journey',
      category: 'mixed',
      difficulty: 'beginner',
      duration: 30,
      createdBy: trainer._id,
      assignedTo: client._id,
      tags: ['beginner', 'full-body', 'starter'],
      exercises: [
        {
          name: 'Bodyweight Squat',
          sets: 3,
          reps: 15,
          weight: 0,
          restTime: 60,
          notes: 'Learn proper squat form',
          order: 0
        },
        {
          name: 'Push-ups',
          sets: 3,
          reps: 10,
          weight: 0,
          restTime: 60,
          notes: 'Knees down if needed',
          order: 1
        },
        {
          name: 'Dumbbell Row',
          sets: 3,
          reps: 12,
          weight: 15,
          restTime: 60,
          notes: 'Each arm, control the movement',
          order: 2
        },
        {
          name: 'Plank',
          sets: 3,
          reps: 30,
          weight: 0,
          restTime: 45,
          notes: 'Hold for 30 seconds, keep body straight',
          order: 3
        },
        {
          name: 'Lunges',
          sets: 3,
          reps: 10,
          weight: 0,
          restTime: 60,
          notes: '10 reps each leg',
          order: 4
        }
      ]
    });

    const workout6 = await Workout.create({
      name: 'Upper Body Pull Day',
      description: 'Back and biceps focused workout',
      category: 'strength',
      difficulty: 'intermediate',
      duration: 45,
      createdBy: trainer._id,
      assignedTo: client._id,
      tags: ['upper-body', 'pull', 'back', 'biceps'],
      exercises: [
        {
          name: 'Pull-ups',
          sets: 4,
          reps: 8,
          weight: 0,
          restTime: 120,
          notes: 'Full range of motion',
          order: 0
        },
        {
          name: 'Barbell Row',
          sets: 4,
          reps: 10,
          weight: 60,
          restTime: 90,
          notes: 'Pull to lower chest',
          order: 1
        },
        {
          name: 'Lat Pulldown',
          sets: 3,
          reps: 12,
          weight: 50,
          restTime: 60,
          notes: 'Wide grip, control the weight',
          order: 2
        },
        {
          name: 'Dumbbell Curl',
          sets: 3,
          reps: 12,
          weight: 15,
          restTime: 60,
          notes: 'Don\'t swing, strict form',
          order: 3
        },
        {
          name: 'Face Pulls',
          sets: 3,
          reps: 15,
          weight: 20,
          restTime: 45,
          notes: 'For rear delts and posture',
          order: 4
        }
      ]
    });

    console.log('Seed data created successfully');
    console.log('\nLogin credentials:');
    console.log('--------------------------------');
    console.log('Trainer: trainer@powergrind.com');
    console.log('Password: password123');
    console.log('--------------------------------');
    console.log('Client:  client@powergrind.com');
    console.log('Password: password123');
    console.log('--------------------------------');
    console.log('\nCreated 6 workouts:');
    console.log('1. Full Body Strength (Intermediate)');
    console.log('2. Upper Body Push (Intermediate)');
    console.log('3. Leg Day Beast Mode (Advanced)');
    console.log('4. HIIT Cardio Blast (Intermediate)');
    console.log('5. Beginner Complete Routine (Beginner)');
    console.log('6. Upper Body Pull Day (Intermediate)');
    console.log('\nAll workouts assigned to the client.');
    

    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedData();