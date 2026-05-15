import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Alert, Badge, ButtonGroup, Button } from 'react-bootstrap';
import { useAuth } from '../contexts/AuthContext';
import { progressAPI } from '../services/api';
import { toast } from 'react-toastify';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { format, subDays, subMonths, subYears } from 'date-fns';
import LoadingSpinner from '../components/Layout/LoadingSpinner';

const Analytics = () => {
  const { user, isClient } = useAuth();
  
  const [analytics, setAnalytics] = useState({});
  const [weeklyData, setWeeklyData] = useState({});
  const [exerciseProgress, setExerciseProgress] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters
  const [selectedPeriod, setSelectedPeriod] = useState('month');
  const [selectedExercise, setSelectedExercise] = useState('');
  const [availableExercises, setAvailableExercises] = useState([]);

  const periods = [
    { key: 'week', label: '7 Days', days: 7 },
    { key: 'month', label: '30 Days', days: 30 },
    { key: '3months', label: '3 Months', days: 90 },
    { key: '6months', label: '6 Months', days: 180 },
    { key: 'year', label: '1 Year', days: 365 }
  ];

  useEffect(() => {
    if (isClient()) {
      loadAnalyticsData();
      loadWeeklyData();
    }
  }, [isClient, selectedPeriod]);

  useEffect(() => {
    if (selectedExercise && isClient()) {
      loadExerciseProgress();
    }
  }, [selectedExercise, isClient]);

  const loadAnalyticsData = async () => {
    try {
      setLoading(true);
      
      const [analyticsRes, progressRes] = await Promise.all([
        progressAPI.getAnalytics({ period: selectedPeriod }),
        progressAPI.getProgress({ limit: 100 })
      ]);
      
      setAnalytics(analyticsRes.data.data || {});
      
      // Extract unique exercises for dropdown
      const exercises = [...new Set(
        (progressRes.data.data || []).map(entry => entry.exercise)
      )];
      setAvailableExercises(exercises);
      
      if (!selectedExercise && exercises.length > 0) {
        setSelectedExercise(exercises[0]);
      }
      
    } catch (error) {
      console.error('Failed to load analytics:', error);
      setError('Failed to load analytics data');
      toast.error('Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const loadWeeklyData = async () => {
    try {
      const response = await progressAPI.getWeeklySummary();
      setWeeklyData(response.data.data || {});
    } catch (error) {
      console.error('Failed to load weekly data:', error);
    }
  };

  const loadExerciseProgress = async () => {
    try {
      const response = await progressAPI.getExerciseProgress(selectedExercise, { limit: 20 });
      const progressData = response.data.data || [];
      
      // Transform data for charts
      const chartData = progressData
        .reverse() // Show oldest to newest
        .map(entry => ({
          date: format(new Date(entry.date), 'MMM dd'),
          maxWeight: Math.max(...entry.sets.map(set => set.weight)),
          totalVolume: entry.totalVolume || 0,
          totalReps: entry.totalReps || 0,
          difficulty: entry.difficulty || 5
        }));
      
      setExerciseProgress({
        data: chartData,
        totalSessions: progressData.length,
        bestWeight: Math.max(...progressData.flatMap(entry => 
          entry.sets.map(set => set.weight)
        ), 0),
        totalVolume: progressData.reduce((sum, entry) => 
          sum + (entry.totalVolume || 0), 0
        )
      });
    } catch (error) {
      console.error('Failed to load exercise progress:', error);
    }
  };

  const formatChartData = (data) => {
    if (!data || typeof data !== 'object') return [];
    
    return Object.entries(data).map(([date, values]) => ({
      date,
      ...values
    }));
  };

  const COLORS = ['#007bff', '#28a745', '#ffc107', '#dc3545', '#17a2b8', '#6f42c1'];

  if (!isClient()) {
    return (
      <Container className="mt-4">
        <Alert variant="warning" className="alert-custom">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          Analytics are only available for clients.
        </Alert>
      </Container>
    );
  }

  if (loading && Object.keys(analytics).length === 0) {
    return <LoadingSpinner text="Loading analytics..." />;
  }

  return (
    <Container fluid className="mt-4">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="mb-1">Fitness Analytics</h2>
          <p className="text-muted mb-0">Detailed insights into your progress and performance</p>
        </div>
        
        {/* Period Selector */}
        <ButtonGroup>
          {periods.map(period => (
            <Button
              key={period.key}
              variant={selectedPeriod === period.key ? 'primary' : 'outline-primary'}
              size="sm"
              onClick={() => setSelectedPeriod(period.key)}
            >
              {period.label}
            </Button>
          ))}
        </ButtonGroup>
      </div>

      {error && (
        <Alert variant="danger" className="alert-custom mb-4">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          {error}
        </Alert>
      )}

      {/* Summary Cards */}
      <div className="dashboard-stats mb-4">
        <div className="stat-card">
          <div className="stat-number">{analytics.totalSessions || 0}</div>
          <div className="stat-label">Total Sessions</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{Math.round(analytics.totalVolume || 0)} kg</div>
          <div className="stat-label">Total Volume</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{analytics.uniqueExercises || 0}</div>
          <div className="stat-label">Unique Exercises</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{Math.round(analytics.averageDifficulty || 0)}/10</div>
          <div className="stat-label">Avg Difficulty</div>
        </div>
      </div>

      <Row>
        <Col lg={8}>
          {/* Progress Over Time Chart */}
          <Card className="custom-card mb-4">
            <Card.Header className="card-header-custom">
              <h5 className="mb-0">
                <i className="bi bi-graph-up me-2"></i>Progress Over Time
              </h5>
            </Card.Header>
            <Card.Body>
              {analytics.progressByDay && Object.keys(analytics.progressByDay).length > 0 ? (
                <div style={{ height: '300px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={formatChartData(analytics.progressByDay)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis yAxisId="left" />
                      <YAxis yAxisId="right" orientation="right" />
                      <Tooltip />
                      <Legend />
                      <Area
                        yAxisId="left"
                        type="monotone"
                        dataKey="volume"
                        stroke="#007bff"
                        fill="#007bff"
                        fillOpacity={0.3}
                        name="Volume (kg)"
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="sessions"
                        stroke="#28a745"
                        strokeWidth={2}
                        name="Sessions"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="text-center py-5">
                  <i className="bi bi-graph-up fs-1 text-muted"></i>
                  <p className="text-muted mt-3">No data available for the selected period</p>
                  <p className="text-muted">Start logging workouts to see your progress!</p>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* Exercise-Specific Progress */}
          <Card className="custom-card mb-4">
            <Card.Header className="card-header-custom d-flex justify-content-between align-items-center">
              <h5 className="mb-0">
                <i className="bi bi-target me-2"></i>Exercise Progress
              </h5>
              <Form.Select
                style={{ width: '200px' }}
                value={selectedExercise}
                onChange={(e) => setSelectedExercise(e.target.value)}
              >
                <option value="">Select exercise...</option>
                {availableExercises.map(exercise => (
                  <option key={exercise} value={exercise}>
                    {exercise}
                  </option>
                ))}
              </Form.Select>
            </Card.Header>
            <Card.Body>
              {selectedExercise && exerciseProgress.data && exerciseProgress.data.length > 0 ? (
                <>
                  <div className="row mb-3">
                    <div className="col-md-3 text-center">
                      <div className="stat-number text-primary">{exerciseProgress.totalSessions}</div>
                      <div className="stat-label">Sessions</div>
                    </div>
                    <div className="col-md-3 text-center">
                      <div className="stat-number text-success">{exerciseProgress.bestWeight} kg</div>
                      <div className="stat-label">Best Weight</div>
                    </div>
                    <div className="col-md-3 text-center">
                      <div className="stat-number text-info">{Math.round(exerciseProgress.totalVolume)} kg</div>
                      <div className="stat-label">Total Volume</div>
                    </div>
                    <div className="col-md-3 text-center">
                      <div className="stat-number text-warning">
                        {exerciseProgress.totalSessions > 0 
                          ? Math.round(exerciseProgress.totalVolume / exerciseProgress.totalSessions)
                          : 0
                        } kg
                      </div>
                      <div className="stat-label">Avg Volume</div>
                    </div>
                  </div>
                  
                  <div style={{ height: '300px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={exerciseProgress.data}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis yAxisId="left" />
                        <YAxis yAxisId="right" orientation="right" />
                        <Tooltip />
                        <Legend />
                        <Line
                          yAxisId="left"
                          type="monotone"
                          dataKey="maxWeight"
                          stroke="#007bff"
                          strokeWidth={2}
                          name="Max Weight (kg)"
                        />
                        <Line
                          yAxisId="left"
                          type="monotone"
                          dataKey="totalVolume"
                          stroke="#28a745"
                          strokeWidth={2}
                          name="Volume (kg)"
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="difficulty"
                          stroke="#ffc107"
                          strokeWidth={2}
                          name="Difficulty"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <div className="text-center py-4">
                  <i className="bi bi-bullseye fs-1 text-muted"></i>
                  <p className="text-muted mt-2">
                    {selectedExercise 
                      ? `No data available for ${selectedExercise}`
                      : 'Select an exercise to view detailed progress'
                    }
                  </p>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          {/* Weekly Summary */}
          <Card className="custom-card mb-3">
            <Card.Header className="card-header-custom">
              <h6 className="mb-0">
                <i className="bi bi-calendar-week me-2"></i>This Week's Summary
              </h6>
            </Card.Header>
            <Card.Body>
              {weeklyData && Object.keys(weeklyData).length > 0 ? (
                <>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Workouts:</span>
                    <Badge bg="primary">{weeklyData.totalWorkouts || 0}</Badge>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Total Volume:</span>
                    <Badge bg="success">{Math.round(weeklyData.totalVolume || 0)} kg</Badge>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Duration:</span>
                    <Badge bg="info">{Math.round((weeklyData.totalDuration || 0) / 60)} hrs</Badge>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span>Exercises:</span>
                    <Badge bg="warning">{weeklyData.uniqueExercises || 0}</Badge>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span>Avg Difficulty:</span>
                    <Badge bg="danger">{Math.round(weeklyData.averageDifficulty || 0)}/10</Badge>
                  </div>
                </>
              ) : (
                <p className="text-muted text-center mb-0">No activity this week</p>
              )}
            </Card.Body>
          </Card>

          {/* Exercise Distribution */}
          <Card className="custom-card mb-3">
            <Card.Header className="card-header-custom">
              <h6 className="mb-0">
                <i className="bi bi-pie-chart me-2"></i>Exercise Distribution
              </h6>
            </Card.Header>
            <Card.Body>
              {analytics.exerciseFrequency && Object.keys(analytics.exerciseFrequency).length > 0 ? (
                <div style={{ height: '250px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={Object.entries(analytics.exerciseFrequency)
                          .map(([name, value]) => ({ name, value }))
                          .sort((a, b) => b.value - a.value)
                          .slice(0, 6)
                        }
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      >
                        {Object.entries(analytics.exerciseFrequency)
                          .slice(0, 6)
                          .map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="text-center py-4">
                  <i className="bi bi-pie-chart fs-3 text-muted"></i>
                  <p className="text-muted mt-2 mb-0">No exercise data available</p>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* Performance Insights */}
          <Card className="custom-card">
            <Card.Header className="card-header-custom">
              <h6 className="mb-0">
                <i className="bi bi-lightbulb me-2"></i>Performance Insights
              </h6>
            </Card.Header>
            <Card.Body>
              <div className="insights-list">
                {analytics.totalSessions > 0 ? (
                  <>
                    <div className="insight-item mb-3 p-2 bg-light rounded">
                      <small>
                        <i className="bi bi-trophy me-2 text-warning"></i>
                        <strong>Consistency:</strong> {analytics.totalSessions} sessions in {selectedPeriod}
                      </small>
                    </div>
                    
                    {analytics.averageDifficulty > 7 && (
                      <div className="insight-item mb-3 p-2 bg-light rounded">
                        <small>
                          <i className="bi bi-fire me-2 text-danger"></i>
                          <strong>High Intensity:</strong> You're pushing hard with avg difficulty {Math.round(analytics.averageDifficulty)}/10
                        </small>
                      </div>
                    )}
                    
                    {analytics.uniqueExercises > 10 && (
                      <div className="insight-item mb-3 p-2 bg-light rounded">
                        <small>
                          <i className="bi bi-star me-2 text-success"></i>
                          <strong>Great Variety:</strong> {analytics.uniqueExercises} different exercises
                        </small>
                      </div>
                    )}
                    
                    <div className="insight-item mb-0 p-2 bg-light rounded">
                      <small>
                        <i className="bi bi-graph-up-arrow me-2 text-info"></i>
                        <strong>Total Volume:</strong> {Math.round(analytics.totalVolume || 0)} kg moved
                      </small>
                    </div>
                  </>
                ) : (
                  <p className="text-muted text-center mb-0">
                    Start logging workouts to see personalized insights!
                  </p>
                )}
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default Analytics;