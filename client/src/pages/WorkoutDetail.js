import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Badge, Alert, Modal, Form, Table } from 'react-bootstrap';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { workoutAPI, progressAPI } from '../services/api';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import LoadingSpinner from '../components/Layout/LoadingSpinner';

const WorkoutDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isTrainer, isClient } = useAuth();
  
  const [workout, setWorkout] = useState(null);
  const [workoutStats, setWorkoutStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Log progress modal
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [progressData, setProgressData] = useState({
    sets: [{ reps: '', weight: '', completed: true }],
    duration: '',
    notes: '',
    difficulty: 5,
    mood: 'average',
    bodyWeight: ''
  });

  useEffect(() => {
    loadWorkoutDetail();
  }, [id]);

  const loadWorkoutDetail = async () => {
    try {
      setLoading(true);
      const [workoutRes, statsRes] = await Promise.all([
        workoutAPI.getWorkout(id),
        progressAPI.getWorkoutStats(id).catch(() => ({ data: { data: null } }))
      ]);

      setWorkout(workoutRes.data.data);
      setWorkoutStats(statsRes.data.data);
    } catch (error) {
      console.error('Failed to load workout:', error);
      setError('Failed to load workout details');
      toast.error('Failed to load workout details');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteWorkout = async () => {
    try {
      await workoutAPI.completeWorkout(id);
      toast.success('Workout completed successfully!');
      loadWorkoutDetail(); // Refresh data
    } catch (error) {
      console.error('Failed to complete workout:', error);
      toast.error('Failed to complete workout');
    }
  };

  const handleLogProgress = (exercise) => {
    setSelectedExercise(exercise);
    setProgressData({
      sets: Array.from({ length: exercise.sets }, () => ({
        reps: exercise.reps || '',
        weight: exercise.weight || '',
        completed: true
      })),
      duration: '',
      notes: '',
      difficulty: 5,
      mood: 'average',
      bodyWeight: ''
    });
    setShowLogModal(true);
  };

  const handleProgressChange = (field, value) => {
    setProgressData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSetChange = (index, field, value) => {
    setProgressData(prev => ({
      ...prev,
      sets: prev.sets.map((set, i) => 
        i === index ? { ...set, [field]: value } : set
      )
    }));
  };

  const addSet = () => {
    setProgressData(prev => ({
      ...prev,
      sets: [...prev.sets, { reps: '', weight: '', completed: true }]
    }));
  };

  const removeSet = (index) => {
    if (progressData.sets.length > 1) {
      setProgressData(prev => ({
        ...prev,
        sets: prev.sets.filter((_, i) => i !== index)
      }));
    }
  };

  const handleSubmitProgress = async (e) => {
    e.preventDefault();
    
    try {
      await progressAPI.createProgress({
        workout: workout._id,
        exercise: selectedExercise.name,
        ...progressData
      });
      
      toast.success('Progress logged successfully!');
      setShowLogModal(false);
      loadWorkoutDetail(); // Refresh stats
    } catch (error) {
      console.error('Failed to log progress:', error);
      toast.error('Failed to log progress');
    }
  };

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'beginner': return 'success';
      case 'intermediate': return 'warning';
      case 'advanced': return 'danger';
      default: return 'secondary';
    }
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'strength': return '💪';
      case 'cardio': return '🏃‍♂️';
      case 'flexibility': return '🧘‍♀️';
      case 'mixed': return '🔄';
      default: return '🏋️‍♂️';
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading workout details..." />;
  }

  if (error || !workout) {
    return (
      <Container className="mt-4">
        <Alert variant="danger" className="alert-custom">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          {error || 'Workout not found'}
        </Alert>
        <Button variant="outline-primary" onClick={() => navigate('/dashboard')}>
          <i className="bi bi-arrow-left me-2"></i>Back to Dashboard
        </Button>
      </Container>
    );
  }

  return (
    <Container className="mt-4">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <Button variant="outline-secondary" onClick={() => navigate(-1)}>
          <i className="bi bi-arrow-left me-2"></i>Back
        </Button>
        
        {isClient() && (
          <div className="d-flex gap-2">
            <Button
              variant="success"
              onClick={handleCompleteWorkout}
            >
              <i className="bi bi-check-lg me-2"></i>Complete Workout
            </Button>
          </div>
        )}
      </div>

      <Row>
        <Col lg={8}>
          {/* Workout Info */}
          <Card className="custom-card mb-4">
            <Card.Header className="card-header-custom">
              <div className="d-flex justify-content-between align-items-center">
                <h4 className="mb-0">
                  {getCategoryIcon(workout.category)} {workout.name}
                </h4>
                <Badge bg={getDifficultyColor(workout.difficulty)} className="badge-custom">
                  {workout.difficulty}
                </Badge>
              </div>
            </Card.Header>
            <Card.Body>
              {workout.description && (
                <p className="text-muted mb-3">{workout.description}</p>
              )}
              
              <div className="d-flex flex-wrap gap-3 mb-3">
                <div className="workout-badge">
                  <i className="bi bi-list-ol me-1"></i>
                  {workout.exercises?.length || 0} exercises
                </div>
                {workout.duration && (
                  <div className="workout-badge">
                    <i className="bi bi-clock me-1"></i>
                    {workout.duration} minutes
                  </div>
                )}
                <div className="workout-badge">
                  <i className="bi bi-tag me-1"></i>
                  {workout.category}
                </div>
                {workout.completedSessions > 0 && (
                  <div className="workout-badge">
                    <i className="bi bi-check-circle me-1"></i>
                    Completed {workout.completedSessions} times
                  </div>
                )}
              </div>

              {workout.tags && workout.tags.length > 0 && (
                <div className="mb-3">
                  <small className="text-muted me-2">Tags:</small>
                  {workout.tags.map((tag, index) => (
                    <Badge key={index} bg="light" text="dark" className="me-1">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="border-top pt-3">
                <Row className="text-muted">
                  <Col md={6}>
                    <small>
                      <i className="bi bi-person me-1"></i>
                      Created by: <strong>{workout.createdBy?.name}</strong>
                    </small>
                  </Col>
                  <Col md={6}>
                    <small>
                      <i className="bi bi-calendar3 me-1"></i>
                      Created: {format(new Date(workout.createdAt), 'MMM d, yyyy')}
                    </small>
                  </Col>
                </Row>
              </div>
            </Card.Body>
          </Card>

          {/* Exercises */}
          <Card className="custom-card">
            <Card.Header className="card-header-custom">
              <h5 className="mb-0">
                <i className="bi bi-list-check me-2"></i>
                Exercises ({workout.exercises?.length || 0})
              </h5>
            </Card.Header>
            <Card.Body>
              {workout.exercises && workout.exercises.length > 0 ? (
                <div className="exercises-list">
                  {workout.exercises
                    .sort((a, b) => (a.order || 0) - (b.order || 0))
                    .map((exercise, index) => (
                      <div key={index} className="exercise-item">
                        <div className="d-flex justify-content-between align-items-start">
                          <div className="flex-grow-1">
                            <h6 className="exercise-name">
                              {index + 1}. {exercise.name}
                            </h6>
                            <div className="exercise-details">
                              <span className="me-3">
                                <i className="bi bi-repeat me-1"></i>
                                {exercise.sets} sets
                              </span>
                              <span className="me-3">
                                <i className="bi bi-hash me-1"></i>
                                {exercise.reps} reps
                              </span>
                              {exercise.weight > 0 && (
                                <span className="me-3">
                                  <i className="bi bi-speedometer2 me-1"></i>
                                  {exercise.weight} kg
                                </span>
                              )}
                              {exercise.restTime && (
                                <span className="me-3">
                                  <i className="bi bi-clock me-1"></i>
                                  {exercise.restTime}s rest
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-muted mb-0">No exercises available.</p>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default WorkoutDetail;
