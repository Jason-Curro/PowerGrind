import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Table, Alert, Badge, Modal } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { workoutAPI, userAPI } from '../services/api';
import { toast } from 'react-toastify';
import LoadingSpinner from '../components/Layout/LoadingSpinner';

const CreateWorkout = () => {
  const navigate = useNavigate();
  const { isTrainer } = useAuth();
  
  // Redirect if not trainer
  useEffect(() => {
    if (!isTrainer()) {
      navigate('/dashboard');
    }
  }, [isTrainer, navigate]);

  // Form state
  const [workoutData, setWorkoutData] = useState({
    name: '',
    description: '',
    category: 'strength',
    difficulty: 'beginner',
    assignedTo: '',
    duration: '',
    tags: ''
  });

  const [exercises, setExercises] = useState([
    {
      name: '',
      sets: 3,
      reps: 10,
      weight: 0,
      restTime: 60,
      notes: '',
      order: 0
    }
  ]);

  const [clients, setClients] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Load clients and templates
  useEffect(() => {
    loadClientsAndTemplates();
  }, []);

  const loadClientsAndTemplates = async () => {
    try {
      const [clientsRes, templatesRes] = await Promise.all([
        userAPI.getClients(),
        workoutAPI.getTemplates().catch(() => ({ data: { data: [] } }))
      ]);
      
      setClients(clientsRes.data.data || []);
      setTemplates(templatesRes.data.data || []);
    } catch (error) {
      console.error('Failed to load data:', error);
      toast.error('Failed to load clients');
    }
  };

  const handleWorkoutChange = (field, value) => {
    setWorkoutData(prev => ({
      ...prev,
      [field]: value
    }));

    // Clear field error
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleExerciseChange = (index, field, value) => {
    setExercises(prev => 
      prev.map((exercise, i) => 
        i === index ? { ...exercise, [field]: value } : exercise
      )
    );
  };

  const addExercise = () => {
    setExercises(prev => [
      ...prev,
      {
        name: '',
        sets: 3,
        reps: 10,
        weight: 0,
        restTime: 60,
        notes: '',
        order: prev.length
      }
    ]);
  };

  const removeExercise = (index) => {
    if (exercises.length > 1) {
      setExercises(prev => prev.filter((_, i) => i !== index));
    }
  };

  const moveExercise = (index, direction) => {
    const newExercises = [...exercises];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (newIndex >= 0 && newIndex < exercises.length) {
      [newExercises[index], newExercises[newIndex]] = [newExercises[newIndex], newExercises[index]];
      
      // Update order values
      newExercises.forEach((exercise, i) => {
        exercise.order = i;
      });
      
      setExercises(newExercises);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Workout validation
    if (!workoutData.name.trim()) {
      newErrors.name = 'Workout name is required';
    }

    if (!workoutData.assignedTo) {
      newErrors.assignedTo = 'Please assign this workout to a client';
    }

    // Exercises validation
    exercises.forEach((exercise, index) => {
      if (!exercise.name.trim()) {
        newErrors[`exercise_${index}_name`] = 'Exercise name is required';
      }
      if (exercise.sets < 1) {
        newErrors[`exercise_${index}_sets`] = 'Sets must be at least 1';
      }
      if (exercise.reps < 1) {
        newErrors[`exercise_${index}_reps`] = 'Reps must be at least 1';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error('Please fix the form errors');
      return;
    }

    setLoading(true);
    try {
      // Process tags
      const tags = workoutData.tags
        ? workoutData.tags.split(',').map(tag => tag.trim()).filter(tag => tag)
        : [];

      const workoutPayload = {
        ...workoutData,
        exercises,
        tags,
        duration: workoutData.duration ? parseInt(workoutData.duration) : undefined
      };

      const response = await workoutAPI.createWorkout(workoutPayload);
      
      toast.success('Workout created successfully!');
      navigate(`/workouts/${response.data.data._id}`);
    } catch (error) {
      console.error('Failed to create workout:', error);
      toast.error(error.response?.data?.message || 'Failed to create workout');
    } finally {
      setLoading(false);
    }
  };

  const handleUseTemplate = async (template) => {
    try {
      const response = await workoutAPI.useTemplate(template._id, {
        assignedTo: workoutData.assignedTo,
        name: `${template.name} - Copy`
      });
      
      toast.success('Workout created from template!');
      navigate(`/workouts/${response.data.data._id}`);
    } catch (error) {
      console.error('Failed to use template:', error);
      toast.error('Failed to create workout from template');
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

  return (
    <Container className="mt-4">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="mb-1">Create New Workout</h2>
          <p className="text-muted mb-0">Design a custom workout for your clients</p>
        </div>
        <div className="d-flex gap-2">
          <Button
            variant="outline-secondary"
            onClick={() => setShowTemplateModal(true)}
            disabled={templates.length === 0}
          >
            <i className="bi bi-files me-2"></i>Use Template
          </Button>
          <Button variant="outline-secondary" onClick={() => navigate('/dashboard')}>
            <i className="bi bi-x-lg me-2"></i>Cancel
          </Button>
        </div>
      </div>

      <Form onSubmit={handleSubmit}>
        <Row>
          <Col lg={8}>
            {/* Workout Details */}
            <Card className="custom-card mb-4">
              <Card.Header className="card-header-custom">
                <h5 className="mb-0">
                  <i className="bi bi-info-circle me-2"></i>Workout Details
                </h5>
              </Card.Header>
              <Card.Body>
                <Row>
                  <Col md={8}>
                    <Form.Group className="mb-3">
                      <Form.Label className="form-label-custom">Workout Name *</Form.Label>
                      <Form.Control
                        type="text"
                        value={workoutData.name}
                        onChange={(e) => handleWorkoutChange('name', e.target.value)}
                        className="form-control-custom"
                        placeholder="e.g., Upper Body Strength"
                        isInvalid={!!errors.name}
                      />
                      <Form.Control.Feedback type="invalid">
                        {errors.name}
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label className="form-label-custom">Duration (minutes)</Form.Label>
                      <Form.Control
                        type="number"
                        value={workoutData.duration}
                        onChange={(e) => handleWorkoutChange('duration', e.target.value)}
                        className="form-control-custom"
                        placeholder="45"
                        min="1"
                      />
                    </Form.Group>
                  </Col>
                </Row>

                <Form.Group className="mb-3">
                  <Form.Label className="form-label-custom">Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    value={workoutData.description}
                    onChange={(e) => handleWorkoutChange('description', e.target.value)}
                    className="form-control-custom"
                    placeholder="Describe the workout goals and focus..."
                    maxLength={500}
                  />
                  <Form.Text className="text-muted">
                    {workoutData.description.length}/500 characters
                  </Form.Text>
                </Form.Group>

                <Row>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label className="form-label-custom">Category</Form.Label>
                      <Form.Select
                        value={workoutData.category}
                        onChange={(e) => handleWorkoutChange('category', e.target.value)}
                        className="form-control-custom"
                      >
                        <option value="strength">💪 Strength</option>
                        <option value="cardio">🏃‍♂️ Cardio</option>
                        <option value="flexibility">🧘‍♀️ Flexibility</option>
                        <option value="mixed">🔄 Mixed</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label className="form-label-custom">Difficulty</Form.Label>
                      <Form.Select
                        value={workoutData.difficulty}
                        onChange={(e) => handleWorkoutChange('difficulty', e.target.value)}
                        className="form-control-custom"
                      >
                        <option value="beginner">Beginner</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label className="form-label-custom">Assign to Client *</Form.Label>
                      <Form.Select
                        value={workoutData.assignedTo}
                        onChange={(e) => handleWorkoutChange('assignedTo', e.target.value)}
                        className="form-control-custom"
                        isInvalid={!!errors.assignedTo}
                      >
                        <option value="">Select a client...</option>
                        {clients.map(client => (
                          <option key={client._id} value={client._id}>
                            {client.name}
                          </option>
                        ))}
                      </Form.Select>
                      <Form.Control.Feedback type="invalid">
                        {errors.assignedTo}
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>
                </Row>

                <Form.Group className="mb-0">
                  <Form.Label className="form-label-custom">Tags (optional)</Form.Label>
                  <Form.Control
                    type="text"
                    value={workoutData.tags}
                    onChange={(e) => handleWorkoutChange('tags', e.target.value)}
                    className="form-control-custom"
                    placeholder="chest, shoulders, push (comma separated)"
                  />
                  <Form.Text className="text-muted">
                    Add tags to help organize your workouts
                  </Form.Text>
                </Form.Group>
              </Card.Body>
            </Card>

            {/* Exercises */}
            <Card className="custom-card">
              <Card.Header className="card-header-custom d-flex justify-content-between align-items-center">
                <h5 className="mb-0">
                  <i className="bi bi-list-check me-2"></i>Exercises ({exercises.length})
                </h5>
                <Button
                  type="button"
                  size="sm"
                  className="btn-custom btn-primary-custom"
                  onClick={addExercise}
                >
                  <i className="bi bi-plus me-1"></i>Add Exercise
                </Button>
              </Card.Header>
              <Card.Body>
                {exercises.length === 0 ? (
                  <div className="text-center py-4">
                    <i className="bi bi-plus-circle fs-1 text-muted"></i>
                    <p className="text-muted mt-2">Add your first exercise to get started</p>
                  </div>
                ) : (
                  <div className="exercises-list">
                    {exercises.map((exercise, index) => (
                      <Card key={index} className="mb-3 border">
                        <Card.Header className="bg-light py-2">
                          <div className="d-flex justify-content-between align-items-center">
                            <strong>Exercise {index + 1}</strong>
                            <div className="d-flex gap-1">
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={() => moveExercise(index, 'up')}
                                disabled={index === 0}
                              >
                                <i className="bi bi-arrow-up"></i>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={() => moveExercise(index, 'down')}
                                disabled={index === exercises.length - 1}
                              >
                                <i className="bi bi-arrow-down"></i>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-danger"
                                onClick={() => removeExercise(index)}
                                disabled={exercises.length === 1}
                              >
                                <i className="bi bi-trash"></i>
                              </Button>
                            </div>
                          </div>
                        </Card.Header>
                        <Card.Body>
                          <Row>
                            <Col md={6}>
                              <Form.Group className="mb-3">
                                <Form.Label>Exercise Name *</Form.Label>
                                <Form.Control
                                  type="text"
                                  value={exercise.name}
                                  onChange={(e) => handleExerciseChange(index, 'name', e.target.value)}
                                  placeholder="e.g., Push-ups"
                                  isInvalid={!!errors[`exercise_${index}_name`]}
                                />
                                <Form.Control.Feedback type="invalid">
                                  {errors[`exercise_${index}_name`]}
                                </Form.Control.Feedback>
                              </Form.Group>
                            </Col>
                            <Col md={6}>
                              <Form.Group className="mb-3">
                                <Form.Label>Notes</Form.Label>
                                <Form.Control
                                  type="text"
                                  value={exercise.notes}
                                  onChange={(e) => handleExerciseChange(index, 'notes', e.target.value)}
                                  placeholder="Form cues, modifications..."
                                  maxLength={200}
                                />
                              </Form.Group>
                            </Col>
                          </Row>
                          
                          <Row>
                            <Col md={3}>
                              <Form.Group className="mb-3">
                                <Form.Label>Sets *</Form.Label>
                                <Form.Control
                                  type="number"
                                  value={exercise.sets}
                                  onChange={(e) => handleExerciseChange(index, 'sets', parseInt(e.target.value))}
                                  min="1"
                                  isInvalid={!!errors[`exercise_${index}_reps`]}
                                />
                                <Form.Control.Feedback type="invalid">
                                  {errors[`exercise_${index}_reps`]}
                                </Form.Control.Feedback>
                              </Form.Group>
                            </Col>
                            <Col md={3}>
                              <Form.Group className="mb-3">
                                <Form.Label>Weight (kg)</Form.Label>
                                <Form.Control
                                  type="number"
                                  value={exercise.weight}
                                  onChange={(e) => handleExerciseChange(index, 'weight', parseFloat(e.target.value))}
                                  min="0"
                                  step="0.5"
                                  placeholder="0"
                                />
                              </Form.Group>
                            </Col>
                            <Col md={3}>
                              <Form.Group className="mb-3">
                                <Form.Label>Rest (seconds)</Form.Label>
                                <Form.Control
                                  type="number"
                                  value={exercise.restTime}
                                  onChange={(e) => handleExerciseChange(index, 'restTime', parseInt(e.target.value))}
                                  min="0"
                                  step="15"
                                  placeholder="60"
                                />
                              </Form.Group>
                            </Col>
                          </Row>
                        </Card.Body>
                      </Card>
                    ))}
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>

          <Col lg={4}>
            {/* Preview Card */}
            <Card className="custom-card mb-3 position-sticky" style={{ top: '100px' }}>
              <Card.Header className="card-header-custom">
                <h6 className="mb-0">
                  <i className="bi bi-eye me-2"></i>Workout Preview
                </h6>
              </Card.Header>
              <Card.Body>
                <div className="mb-3">
                  <h6 className="mb-1">
                    {workoutData.name || 'Untitled Workout'}
                  </h6>
                  <div className="d-flex gap-2 mb-2">
                    <Badge bg={getDifficultyColor(workoutData.difficulty)}>
                      {workoutData.difficulty}
                    </Badge>
                    <Badge bg="secondary">{workoutData.category}</Badge>
                    {workoutData.duration && (
                      <Badge bg="info">{workoutData.duration} min</Badge>
                    )}
                  </div>
                  {workoutData.description && (
                    <p className="text-muted mb-2" style={{ fontSize: '0.85rem' }}>
                      {workoutData.description.substring(0, 100)}
                      {workoutData.description.length > 100 ? '...' : ''}
                    </p>
                  )}
                </div>

                <div className="border-top pt-3">
                  <h6 className="mb-2">Exercises ({exercises.length})</h6>
                  {exercises.length === 0 ? (
                    <small className="text-muted">No exercises added yet</small>
                  ) : (
                    <div className="exercise-preview">
                      {exercises.slice(0, 3).map((exercise, index) => (
                        <div key={index} className="d-flex justify-content-between py-1">
                          <small>
                            <strong>{index + 1}.</strong> {exercise.name || 'Unnamed Exercise'}
                          </small>
                          <small className="text-muted">
                            {exercise.sets}x{exercise.reps}
                            {exercise.weight > 0 && ` @ ${exercise.weight}kg`}
                          </small>
                        </div>
                      ))}
                      {exercises.length > 3 && (
                        <small className="text-muted">
                          +{exercises.length - 3} more exercises
                        </small>
                      )}
                    </div>
                  )}
                </div>

                {workoutData.assignedTo && (
                  <div className="border-top pt-3 mt-3">
                    <small className="text-muted">
                      <strong>Assigned to:</strong><br />
                      {clients.find(c => c._id === workoutData.assignedTo)?.name || 'Unknown'}
                    </small>
                  </div>
                )}
              </Card.Body>
            </Card>

            {/* Quick Tips */}
            <Card className="custom-card">
              <Card.Header className="card-header-custom">
                <h6 className="mb-0">
                  <i className="bi bi-lightbulb me-2"></i>Quick Tips
                </h6>
              </Card.Header>
              <Card.Body>
                <ul className="mb-0" style={{ fontSize: '0.85rem' }}>
                  <li className="mb-2">Use clear, descriptive exercise names</li>
                  <li className="mb-2">Add form cues in the notes section</li>
                  <li className="mb-2">Order exercises logically (warm-up → main → cool-down)</li>
                  <li className="mb-2">Consider rest periods between exercises</li>
                  <li className="mb-0">Save as template for reuse</li>
                </ul>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {/* Action Buttons */}
        <div className="d-flex gap-3 justify-content-center mt-4 mb-5">
          <Button
            type="button"
            variant="outline-secondary"
            onClick={() => navigate('/dashboard')}
          >
            <i className="bi bi-x-lg me-2"></i>Cancel
          </Button>
          <Button
            type="submit"
            className="btn-custom btn-primary-custom px-4"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2"></span>
                Creating...
              </>
            ) : (
              <>
                <i className="bi bi-check-lg me-2"></i>Create Workout
              </>
            )}
          </Button>
        </div>
      </Form>

      {/* Templates Modal */}
      <Modal show={showTemplateModal} onHide={() => setShowTemplateModal(false)} size="lg" className="modal-custom">
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="bi bi-files me-2"></i>Choose Template
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {templates.length === 0 ? (
            <div className="text-center py-4">
              <i className="bi bi-files fs-1 text-muted"></i>
              <p className="text-muted mt-2">No templates available yet</p>
              <p className="text-muted">Create workouts and save them as templates for future use</p>
            </div>
          ) : (
            <Row>
              {templates.map(template => (
                <Col md={6} key={template._id} className="mb-3">
                  <Card className="h-100">
                    <Card.Body>
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <h6 className="mb-0">{template.name}</h6>
                        <Badge bg={getDifficultyColor(template.difficulty)}>
                          {template.difficulty}
                        </Badge>
                      </div>
                      
                      {template.description && (
                        <p className="text-muted mb-2" style={{ fontSize: '0.85rem' }}>
                          {template.description.substring(0, 80)}
                          {template.description.length > 80 ? '...' : ''}
                        </p>
                      )}
                      
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <small className="text-muted">
                          {template.exercises?.length || 0} exercises
                          {template.duration && ` • ${template.duration} min`}
                        </small>
                        <small className="text-muted">
                          {template.category}
                        </small>
                      </div>
                      
                      <Button
                        size="sm"
                        className="btn-custom btn-primary-custom w-100"
                        onClick={() => handleUseTemplate(template)}
                        disabled={!workoutData.assignedTo}
                      >
                        <i className="bi bi-files me-1"></i>Use Template
                      </Button>
                      
                      {!workoutData.assignedTo && (
                        <small className="text-muted d-block text-center mt-1">
                          Select a client first
                        </small>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              ))}
            </Row>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowTemplateModal(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default CreateWorkout;