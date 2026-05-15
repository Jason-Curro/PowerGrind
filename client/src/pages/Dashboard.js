import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Badge, Alert } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { workoutAPI, progressAPI, userAPI } from '../services/api';
import { toast } from 'react-toastify';
import { format, isToday, isThisWeek } from 'date-fns';
import LoadingSpinner from '../components/Layout/LoadingSpinner';

const Dashboard = () => {
  const { user, isTrainer, isClient } = useAuth();
  const [workouts, setWorkouts] = useState([]);
  const [recentProgress, setRecentProgress] = useState([]);
  const [stats, setStats] = useState({});
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboardData();
  }, [user]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError('');

      if (isTrainer()) {
        await loadTrainerDashboard();
      } else {
        await loadClientDashboard();
      }
    } catch (error) {
      console.error('Dashboard load error:', error);
      setError('Failed to load dashboard data');
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const loadClientDashboard = async () => {
    const [workoutsRes, progressRes, weeklyRes] = await Promise.all([
      workoutAPI.getWorkouts(),
      progressAPI.getProgress({ limit: 5 }),
      progressAPI.getWeeklySummary()
    ]);

    setWorkouts(workoutsRes.data.data || []);
    setRecentProgress(progressRes.data.data || []);
    setStats(weeklyRes.data.data || {});
  };

  const loadTrainerDashboard = async () => {
    const [workoutsRes, clientsRes] = await Promise.all([
      workoutAPI.getWorkouts(),
      userAPI.getClients({ limit: 10 })
    ]);

    setWorkouts(workoutsRes.data.data || []);
    setClients(clientsRes.data.data || []);

    const totalWorkouts = workoutsRes.data.data.length;
    const totalClients = clientsRes.data.data.length;
    const activeWorkouts = workoutsRes.data.data.filter(w => w.isActive).length;

    setStats({
      totalWorkouts,
      totalClients,
      activeWorkouts,
      recentWorkouts: workoutsRes.data.data.filter(w => 
        isThisWeek(new Date(w.createdAt))
      ).length
    });
  };

  const handleCompleteWorkout = async (workoutId) => {
    try {
      await workoutAPI.completeWorkout(workoutId);
      toast.success('Workout completed!');
      loadDashboardData();
    } catch (error) {
      console.error('Complete workout error:', error);
      toast.error('Failed to complete workout');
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
    return <LoadingSpinner text="Loading dashboard..." />;
  }

  return (
    <Container fluid className="dashboard-container">
      <div className="dashboard-header mb-4">
        <Row className="align-items-center">
          <Col md={8}>
            <h1 className="mb-2">
              Welcome back, {user?.name}! 👋
            </h1>
            <p className="mb-0 opacity-75">
              {isTrainer() 
                ? 'Manage your clients and create amazing workouts'
                : 'Let\'s crush your fitness goals today!'
              }
            </p>
          </Col>
          <Col md={4} className="text-end">
            <Badge 
              bg="light" 
              text="dark" 
              className="fs-6 p-2"
            >
              {isTrainer() ? '🏃‍♂️ Trainer' : '💪 Client'} Dashboard
            </Badge>
          </Col>
        </Row>
      </div>

      {error && (
        <Alert variant="danger" className="alert-custom mb-4">
          {error}
        </Alert>
      )}

      <div className="dashboard-stats">
        {isClient() ? (
          <>
            <div className="stat-card">
              <div className="stat-number">{workouts.length}</div>
              <div className="stat-label">Active Workouts</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{stats.totalWorkouts || 0}</div>
              <div className="stat-label">This Week</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{recentProgress.length}</div>
              <div className="stat-label">Recent Logs</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{Math.round(stats.averageDifficulty || 0)}</div>
              <div className="stat-label">Avg Difficulty</div>
            </div>
          </>
        ) : (
          <>
            <div className="stat-card">
              <div className="stat-number">{stats.totalClients || 0}</div>
              <div className="stat-label">Total Clients</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{stats.totalWorkouts || 0}</div>
              <div className="stat-label">Workouts Created</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{stats.activeWorkouts || 0}</div>
              <div className="stat-label">Active Workouts</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{stats.recentWorkouts || 0}</div>
              <div className="stat-label">This Week</div>
            </div>
          </>
        )}
      </div>

      <Row>
        <Col lg={8}>
          <Card className="custom-card">
            <Card.Header className="card-header-custom d-flex justify-content-between align-items-center">
              <h5 className="mb-0">
                {isTrainer() ? 'Recently Created Workouts' : 'Your Workouts'}
              </h5>
              {isTrainer() && (
                <Button as={Link} to="/create-workout" size="sm" className="btn-custom btn-primary-custom">
                  Create New
                </Button>
              )}
            </Card.Header>
            <Card.Body>
              {workouts.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-muted mt-2">
                    {isTrainer() 
                      ? 'No workouts created yet. Create your first workout!'
                      : 'No workouts assigned yet. Contact your trainer!'
                    }
                  </p>
                  {isTrainer() && (
                    <Button as={Link} to="/create-workout" className="btn-custom btn-primary-custom">
                      Create First Workout
                    </Button>
                  )}
                </div>
              ) : (
                <div className="workout-list">
                  {workouts.slice(0, 5).map((workout) => (
                    <div key={workout._id} className="workout-card">
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <h6 className="workout-title mb-0">
                          {getCategoryIcon(workout.category)} {workout.name}
                        </h6>
                        <Badge bg={getDifficultyColor(workout.difficulty)} className="badge-custom">
                          {workout.difficulty}
                        </Badge>
                      </div>
                      
                      <p className="text-muted mb-2" style={{ fontSize: '0.9rem' }}>
                        {workout.description || 'No description provided'}
                      </p>
                      
                      <div className="workout-meta">
                        <span className="workout-badge">
                          {workout.exercises?.length || 0} exercises
                        </span>
                        {workout.duration && (
                          <span className="workout-badge">
                            {workout.duration} min
                          </span>
                        )}
                        {workout.completedSessions > 0 && (
                          <span className="workout-badge">
                            {workout.completedSessions} completed
                          </span>
                        )}
                        {isTrainer() && (
                          <span className="workout-badge">
                            {workout.assignedTo?.name}
                          </span>
                        )}
                      </div>

                      <div className="d-flex gap-2 mt-3">
                        <Button
                          as={Link}
                          to={`/workouts/${workout._id}`}
                          size="sm"
                          className="btn-custom btn-outline-custom"
                        >
                          View Details
                        </Button>
                        
                        {isClient() && (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => handleCompleteWorkout(workout._id)}
                          >
                            Complete
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          {isClient() ? (
            <Card className="custom-card">
              <Card.Header className="card-header-custom d-flex justify-content-between align-items-center">
                <h6 className="mb-0">Recent Progress</h6>
                <Button as={Link} to="/progress" size="sm" variant="outline-primary">
                  View All
                </Button>
              </Card.Header>
              <Card.Body>
                {recentProgress.length === 0 ? (
                  <div className="text-center py-3">
                    <p className="text-muted mt-2 mb-0">No progress logged yet</p>
                  </div>
                ) : (
                  <div className="progress-list">
                    {recentProgress.map((progress) => (
                      <div key={progress._id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                        <div>
                          <div className="fw-medium" style={{ fontSize: '0.9rem' }}>
                            {progress.exercise}
                          </div>
                          <small className="text-muted">
                            {format(new Date(progress.date), 'MMM d')} • {progress.totalVolume || 0} kg
                          </small>
                        </div>
                        <div className="text-end">
                          <Badge 
                            bg={progress.completionRate >= 80 ? 'success' : 'warning'} 
                            className="badge-custom"
                          >
                            {Math.round(progress.completionRate || 0)}%
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card.Body>
            </Card>
          ) : (
            <Card className="custom-card">
              <Card.Header className="card-header-custom d-flex justify-content-between align-items-center">
                <h6 className="mb-0">Your Clients</h6>
                <Button as={Link} to="/clients" size="sm" variant="outline-primary">
                  Manage
                </Button>
              </Card.Header>
              <Card.Body>
                {clients.length === 0 ? (
                  <div className="text-center py-3">
                    <p className="text-muted mt-2 mb-0">No clients yet</p>
                  </div>
                ) : (
                  <div className="client-list">
                    {clients.slice(0, 5).map((client) => (
                      <div key={client._id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                        <div>
                          <div className="fw-medium" style={{ fontSize: '0.9rem' }}>
                            {client.name}
                          </div>
                          <small className="text-muted">
                            Joined {format(new Date(client.createdAt), 'MMM yyyy')}
                          </small>
                        </div>
                        <div>
                          <Badge 
                            bg={client.lastLogin && isToday(new Date(client.lastLogin)) ? 'success' : 'secondary'} 
                            className="badge-custom"
                          >
                            {client.lastLogin && isToday(new Date(client.lastLogin)) ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card.Body>
            </Card>
          )}

          <Card className="custom-card mt-3">
            <Card.Header className="card-header-custom">
              <h6 className="mb-0">Quick Actions</h6>
            </Card.Header>
            <Card.Body>
              <div className="d-grid gap-2">
                {isClient() ? (
                  <>
                    <Button as={Link} to="/progress" className="btn-custom btn-outline-custom">
                      Log Progress
                    </Button>
                    <Button as={Link} to="/analytics" className="btn-custom btn-outline-custom">
                      View Analytics
                    </Button>
                    <Button as={Link} to="/profile" className="btn-custom btn-outline-custom">
                      Update Profile
                    </Button>
                  </>
                ) : (
                  <>
                    <Button as={Link} to="/create-workout" className="btn-custom btn-primary-custom">
                      Create Workout
                    </Button>
                    <Button as={Link} to="/clients" className="btn-custom btn-outline-custom">
                      Manage Clients
                    </Button>
                  </>
                )}
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default Dashboard;