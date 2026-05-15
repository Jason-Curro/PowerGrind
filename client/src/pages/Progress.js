import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Table, Badge, Form, Alert, Modal } from 'react-bootstrap';
import { useAuth } from '../contexts/AuthContext';
import { progressAPI, workoutAPI } from '../services/api';
import { toast } from 'react-toastify';
import { format, subDays } from 'date-fns';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import LoadingSpinner from '../components/Layout/LoadingSpinner';

const Progress = () => {
  const { user, isClient } = useAuth();

  const [progressEntries, setProgressEntries] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [filters, setFilters] = useState({
    exercise: '',
    startDate: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd'),
    workoutId: ''
  });

  // Quick Log Modal
  const [showQuickLogModal, setShowQuickLogModal] = useState(false);
  const [quickLogData, setQuickLogData] = useState({
    workout: '',
    exercise: '',
    sets: [{ reps: '', weight: '', completed: true }],
    difficulty: 5,
    notes: ''
  });

  // Load data
  useEffect(() => {
    if (isClient()) {
      loadProgressData();
      loadWorkouts();
    }
  }, [isClient, filters]);

  const loadProgressData = async () => {
    try {
      setLoading(true);

      const params = {
        startDate: filters.startDate,
        endDate: filters.endDate,
        limit: 50
      };

      if (filters.exercise) params.exercise = filters.exercise;
      if (filters.workoutId) params.workout = filters.workoutId;

      const response = await progressAPI.getProgress(params);
      const entries = response.data.data || [];

      setProgressEntries(entries);
      generateChartData(entries);
    } catch (error) {
      console.error('Failed to load progress:', error);
      setError('Failed to load progress data');
    } finally {
      setLoading(false);
    }
  };

  const loadWorkouts = async () => {
    try {
      const response = await workoutAPI.getWorkouts();
      setWorkouts(response.data.data || []);
    } catch (error) {
      console.error('Failed to load workouts:', error);
    }
  };

  const generateChartData = (entries) => {
    const dailyData = {};

    entries.forEach(entry => {
      const date = format(new Date(entry.date), 'MMM dd');

      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          totalVolume: 0,
          totalSets: 0,
          avgDifficulty: 0,
          sessions: 0,
          exercises: new Set()
        };
      }

      dailyData[date].totalVolume += entry.totalVolume || 0;
      dailyData[date].totalSets += entry.completedSets || 0;
      dailyData[date].avgDifficulty += entry.difficulty || 5;
      dailyData[date].sessions += 1;
      dailyData[date].exercises.add(entry.exercise);
    });

    const chartData = Object.values(dailyData)
      .map(day => ({
        ...day,
        avgDifficulty: Math.round(day.avgDifficulty / day.sessions),
        uniqueExercises: day.exercises.size
      }))
      .sort((a, b) => new Date(a.date + ', 2024') - new Date(b.date + ', 2024'));

    setChartData(chartData);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleQuickLogChange = (field, value) => {
    setQuickLogData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSetChange = (index, field, value) => {
    setQuickLogData(prev => ({
      ...prev,
      sets: prev.sets.map((set, i) =>
        i === index ? { ...set, [field]: value } : set
      )
    }));
  };

  const addSet = () => {
    setQuickLogData(prev => ({
      ...prev,
      sets: [...prev.sets, { reps: '', weight: '', completed: true }]
    }));
  };

  const removeSet = (index) => {
    if (quickLogData.sets.length > 1) {
      setQuickLogData(prev => ({
        ...prev,
        sets: prev.sets.filter((_, i) => i !== index)
      }));
    }
  };

  const handleQuickLogSubmit = async (e) => {
    e.preventDefault();

    try {
      await progressAPI.createProgress(quickLogData);

      toast.success('Progress logged successfully!');
      setShowQuickLogModal(false);
      setQuickLogData({
        workout: '',
        exercise: '',
        sets: [{ reps: '', weight: '', completed: true }],
        difficulty: 5,
        notes: ''
      });

      loadProgressData();
    } catch (error) {
      console.error('Failed to log progress:', error);
      toast.error('Failed to log progress');
    }
  };

  const getCompletionColor = (rate) => {
    if (rate >= 90) return 'success';
    if (rate >= 70) return 'warning';
    return 'danger';
  };

  const getDifficultyColor = (difficulty) => {
    if (difficulty <= 3) return 'success';
    if (difficulty <= 6) return 'warning';
    return 'danger';
  };

  if (!isClient()) {
    return (
      <Container className="mt-4">
        <Alert variant="warning" className="alert-custom">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          Progress tracking is only available for clients.
        </Alert>
      </Container>
    );
  }

  if (loading && progressEntries.length === 0) {
    return <LoadingSpinner text="Loading progress data..." />;
  }

  return (
    <Container fluid className="mt-4">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="mb-1">Progress Tracking</h2>
          <p className="text-muted mb-0">Monitor your fitness journey and improvements</p>
        </div>
        <Button
          className="btn-custom btn-primary-custom"
          onClick={() => setShowQuickLogModal(true)}
        >
          <i className="bi bi-plus-lg me-2"></i>Quick Log
        </Button>
      </div>

      {error && (
        <Alert variant="danger" className="alert-custom mb-4">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Card className="custom-card mb-4">
        <Card.Body>
          <Row className="align-items-end">
            <Col md={3}>
              <Form.Group>
                <Form.Label className="form-label-custom">Exercise</Form.Label>
                <Form.Control
                  type="text"
                  value={filters.exercise}
                  onChange={(e) => handleFilterChange('exercise', e.target.value)}
                  placeholder="Search exercise..."
                  className="form-control-custom"
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="form-label-custom">Workout</Form.Label>
                <Form.Select
                  value={filters.workoutId}
                  onChange={(e) => handleFilterChange('workoutId', e.target.value)}
                  className="form-control-custom"
                >
                  <option value="">All workouts</option>
                  {workouts.map(workout => (
                    <option key={workout._id} value={workout._id}>
                      {workout.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="form-label-custom">Start Date</Form.Label>
                <Form.Control
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange('startDate', e.target.value)}
                  className="form-control-custom"
                />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="form-label-custom">End Date</Form.Label>
                <Form.Control
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange('endDate', e.target.value)}
                  className="form-control-custom"
                />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Button
                variant="outline-secondary"
                onClick={() => {
                  setFilters({
                    exercise: '',
                    startDate: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
                    endDate: format(new Date(), 'yyyy-MM-dd'),
                    workoutId: ''
                  });
                }}
                className="w-100"
              >
                Clear
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Row>
        <Col lg={8}>
          {/* Charts */}
          {chartData.length > 0 && (
            <Card className="custom-card mb-4">
              <Card.Header className="card-header-custom">
                <h5 className="mb-0">
                  <i className="bi bi-graph-up me-2"></i>Progress Overview
                </h5>
              </Card.Header>
              <Card.Body>
                <div style={{ height: '300px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis yAxisId="left" />
                      <YAxis yAxisId="right" orientation="right" />
                      <Tooltip />
                      <Legend />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="totalVolume"
                        stroke="#007bff"
                        strokeWidth={2}
                        name="Volume (kg)"
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="totalSets"
                        stroke="#28a745"
                        strokeWidth={2}
                        name="Sets"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card.Body>
            </Card>
          )}

          {/* Table */}
          <Card className="custom-card">
            <Card.Header className="card-header-custom d-flex justify-content-between align-items-center">
              <h5 className="mb-0">
                <i className="bi bi-table me-2"></i>Progress Entries
              </h5>
              <Badge bg="secondary">{progressEntries.length} entries</Badge>
            </Card.Header>
            <Card.Body>
              {progressEntries.length === 0 ? (
                <div className="text-center py-5">
                  <i className="bi bi-clipboard-data fs-1 text-muted"></i>
                  <h5 className="text-muted mt-3">No progress entries found</h5>
                  <p className="text-muted">
                    {filters.exercise || filters.workoutId
                      ? 'Try adjusting your filters'
                      : 'Start logging your workouts to see progress here'}
                  </p>
                  <Button
                    className="btn-custom btn-primary-custom"
                    onClick={() => setShowQuickLogModal(true)}
                  >
                    Log Your First Entry
                  </Button>
                </div>
              ) : (
                <div className="table-responsive">
                  <Table className="table-custom">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Exercise</th>
                        <th>Sets</th>
                        <th>Volume</th>
                        <th>Completion</th>
                        <th>Difficulty</th>
                        <th>Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {progressEntries.map((entry) => (
                        <tr key={entry._id}>
                          <td>
                            <div>
                              <div>{format(new Date(entry.date), 'MMM dd')}</div>
                              <small className="text-muted">
                                {format(new Date(entry.date), 'yyyy')}
                              </small>
                            </div>
                          </td>
                          <td>
                            <div>
                              <strong>{entry.exercise}</strong>
                              {entry.workout?.name && (
                                <div>
                                  <small className="text-muted">{entry.workout.name}</small>
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <Badge bg="light" text="dark">
                              {entry.completedSets}/{entry.totalSets}
                            </Badge>
                          </td>
                          <td>
                            <strong>{Math.round(entry.totalVolume || 0)} kg</strong>
                          </td>
                          <td>
                            <Badge bg={getCompletionColor(entry.completionRate || 0)}>
                              {Math.round(entry.completionRate || 0)}%
                            </Badge>
                          </td>
                          <td>
                            <Badge bg={getDifficultyColor(entry.difficulty || 5)}>
                              {entry.difficulty || 5}/10
                            </Badge>
                          </td>
                          <td>
                            {entry.notes ? (
                              <span title={entry.notes} style={{ cursor: 'help' }}>
                                {entry.notes.substring(0, 30)}
                                {entry.notes.length > 30 ? '...' : ''}
                              </span>
                            ) : (
                              <span className="text-muted">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        {/* Right Column */}
        <Col lg={4}>
          {/* Quick Stats */}
          <Card className="custom-card mb-3">
            <Card.Header className="card-header-custom">
              <h6 className="mb-0">
                <i className="bi bi-speedometer2 me-2"></i>Quick Stats
              </h6>
            </Card.Header>
            <Card.Body>
              {progressEntries.length > 0 ? (
                <>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Total Entries:</span>
                    <Badge bg="primary">{progressEntries.length}</Badge>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Total Volume:</span>
                    <Badge bg="success">
                      {Math.round(progressEntries.reduce((sum, entry) => sum + (entry.totalVolume || 0), 0))} kg
                    </Badge>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Avg Completion:</span>
                    <Badge bg="info">
                      {Math.round(progressEntries.reduce((sum, entry) => sum + (entry.completionRate || 0), 0) / progressEntries.length)}%
                    </Badge>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Unique Exercises:</span>
                    <Badge bg="warning">
                      {new Set(progressEntries.map(entry => entry.exercise)).size}
                    </Badge>
                  </div>
                </>
              ) : (
                <p className="text-muted mb-0">No data available</p>
              )}
            </Card.Body>
          </Card>

          {/* Recent Activity */}
          <Card className="custom-card">
            <Card.Header className="card-header-custom">
              <h6 className="mb-0">
                <i className="bi bi-clock-history me-2"></i>Recent Activity
              </h6>
            </Card.Header>
            <Card.Body>
              {progressEntries.slice(0, 5).map((entry, index) => (
                <div
                  key={entry._id}
                  className={`d-flex justify-content-between py-2 ${index < 4 ? 'border-bottom' : ''}`}
                >
                  <div>
                    <div style={{ fontSize: '0.9rem' }}>
                      <strong>{entry.exercise}</strong>
                    </div>
                    <small className="text-muted">
                      {format(new Date(entry.date), 'MMM dd, yyyy')}
                    </small>
                  </div>
                  <div className="text-end">
                    <div style={{ fontSize: '0.9rem' }}>
                      {Math.round(entry.totalVolume || 0)} kg
                    </div>
                    <Badge
                      bg={getCompletionColor(entry.completionRate || 0)}
                      style={{ fontSize: '0.7rem' }}
                    >
                      {Math.round(entry.completionRate || 0)}%
                    </Badge>
                  </div>
                </div>
              ))}

              {progressEntries.length === 0 && (
                <p className="text-muted text-center mb-0">No recent activity</p>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Quick Log Modal */}
      <Modal
        show={showQuickLogModal}
        onHide={() => setShowQuickLogModal(false)}
        size="lg"
        className="modal-custom"
      >
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="bi bi-plus-lg me-2"></i>Quick Log Progress
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleQuickLogSubmit}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Workout</Form.Label>
                  <Form.Select
                    value={quickLogData.workout}
                    onChange={(e) => handleQuickLogChange('workout', e.target.value)}
                    required
                  >
                    <option value="">Select workout...</option>
                    {workouts.map((workout) => (
  <option key={workout._id} value={workout._id}>
    {workout.name}
  </option>
))}

                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Exercise Name</Form.Label>
                  <Form.Control
                    type="text"
                    value={quickLogData.exercise}
                    onChange={(e) => handleQuickLogChange('exercise', e.target.value)}
                    placeholder="Enter exercise name"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <hr />

            <h6 className="mb-3">Sets</h6>
            {quickLogData.sets.map((set, index) => (
              <Row key={index} className="align-items-end mb-3">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label>Reps</Form.Label>
                    <Form.Control
                      type="number"
                      min="1"
                      value={set.reps}
                      onChange={(e) => handleSetChange(index, 'reps', e.target.value)}
                      required
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group>
                    <Form.Label>Weight (kg)</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      value={set.weight}
                      onChange={(e) => handleSetChange(index, 'weight', e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Completed</Form.Label>
                    <Form.Check
                      type="checkbox"
                      checked={set.completed}
                      onChange={(e) => handleSetChange(index, 'completed', e.target.checked)}
                      label="Yes"
                    />
                  </Form.Group>
                </Col>

                <Col md={1} className="text-end">
                  {quickLogData.sets.length > 1 && (
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => removeSet(index)}
                    >
                      <i className="bi bi-x-lg"></i>
                    </Button>
                  )}
                </Col>
              </Row>
            ))}

            <div className="text-end mb-3">
              <Button
                variant="outline-primary"
                size="sm"
                onClick={addSet}
              >
                <i className="bi bi-plus-lg me-1"></i> Add Set
              </Button>
            </div>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Difficulty (1–10)</Form.Label>
                  <Form.Range
                    min="1"
                    max="10"
                    value={quickLogData.difficulty}
                    onChange={(e) => handleQuickLogChange('difficulty', e.target.value)}
                  />
                  <div className="text-muted small">
                    Current: <strong>{quickLogData.difficulty}</strong>
                  </div>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Notes</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={quickLogData.notes}
                    onChange={(e) => handleQuickLogChange('notes', e.target.value)}
                    placeholder="Optional notes about your session..."
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>

          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowQuickLogModal(false)}>
              Cancel
            </Button>
            <Button type="submit" className="btn-primary-custom">
              <i className="bi bi-save me-2"></i>Save Entry
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default Progress;
