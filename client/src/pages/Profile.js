import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Badge, Modal, Tabs, Tab } from 'react-bootstrap';
import { useAuth } from '../contexts/AuthContext';
import { userAPI } from '../services/api';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import LoadingSpinner from '../components/Layout/LoadingSpinner';

const Profile = () => {
  const { user, updateProfile, changePassword, isTrainer, isClient } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [userStats, setUserStats] = useState(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const [profileData, setProfileData] = useState({
    name: '',
    bio: '',
    goals: '',
    weight: '',
    height: '',
    age: ''
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || '',
        bio: user.bio || '',
        goals: user.goals || '',
        weight: user.weight || '',
        height: user.height || '',
        age: user.age || ''
      });
      loadUserStats();
    }
  }, [user]);

  const loadUserStats = async () => {
    try {
      const response = await userAPI.getUserStats(user._id);
      setUserStats(response.data.data);
    } catch (error) {
      console.error('Failed to load user stats:', error);
    }
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileData(prev => ({
      ...prev,
      [name]: value
    }));
    
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const validateProfileForm = () => {
    const newErrors = {};

    if (!profileData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (profileData.weight && (isNaN(profileData.weight) || profileData.weight < 0)) {
      newErrors.weight = 'Please enter a valid weight';
    }

    if (profileData.height && (isNaN(profileData.height) || profileData.height < 0)) {
      newErrors.height = 'Please enter a valid height';
    }

    if (profileData.age && (isNaN(profileData.age) || profileData.age < 0 || profileData.age > 120)) {
      newErrors.age = 'Please enter a valid age (0-120)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validatePasswordForm = () => {
    const newErrors = {};

    if (!passwordData.currentPassword) {
      newErrors.currentPassword = 'Current password is required';
    }

    if (!passwordData.newPassword) {
      newErrors.newPassword = 'New password is required';
    } else if (passwordData.newPassword.length < 6) {
      newErrors.newPassword = 'Password must be at least 6 characters';
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateProfileForm()) return;

    setLoading(true);
    try {
      const result = await updateProfile(profileData);
      
      if (result.success) {
        toast.success('Profile updated successfully!');
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error('Profile update error:', error);
      toast.error('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    
    if (!validatePasswordForm()) return;

    setLoading(true);
    try {
      const result = await changePassword(passwordData.currentPassword, passwordData.newPassword);
      
      if (result.success) {
        toast.success('Password changed successfully!');
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        });
        setShowPasswordModal(false);
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error('Password change error:', error);
      toast.error('Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const calculateBMI = () => {
    if (profileData.weight && profileData.height) {
      const heightInMeters = profileData.height / 100;
      const bmi = profileData.weight / (heightInMeters * heightInMeters);
      return bmi.toFixed(1);
    }
    return null;
  };

  const getBMICategory = (bmi) => {
    if (bmi < 18.5) return { category: 'Underweight', color: 'info' };
    if (bmi < 25) return { category: 'Normal', color: 'success' };
    if (bmi < 30) return { category: 'Overweight', color: 'warning' };
    return { category: 'Obese', color: 'danger' };
  };

  if (!user) {
    return <LoadingSpinner text="Loading profile..." />;
  }

  const bmi = calculateBMI();
  const bmiInfo = bmi ? getBMICategory(parseFloat(bmi)) : null;

  // Funzione helper per formattare le date in sicurezza
  const safeFormatDate = (dateString, dateFormat) => {
    if (!dateString) return '';
    const dateObj = new Date(dateString);
    if (isNaN(dateObj)) return '';
    return format(dateObj, dateFormat);
  };

  return (
    <Container className="mt-4">
      <Row>
        <Col lg={4}>
          <Card className="custom-card">
            <Card.Body className="text-center">
              <div className="mb-3">
                <div 
                  className="rounded-circle bg-primary d-inline-flex align-items-center justify-content-center"
                  style={{ width: '80px', height: '80px', fontSize: '2rem' }}
                >
                  {user.avatar ? (
                    <img 
                      src={user.avatar} 
                      alt="Profile" 
                      className="rounded-circle"
                      style={{ width: '80px', height: '80px', objectFit: 'cover' }}
                    />
                  ) : (
                    <span className="text-white">👤</span>
                  )}
                </div>
              </div>
              
              <h4 className="mb-1">{user.name}</h4>
              <p className="text-muted mb-2">{user.email}</p>
              
              <Badge 
                bg={isTrainer() ? 'primary' : 'success'} 
                className="badge-custom mb-3"
              >
                {isTrainer() ? '🏃‍♂️ Trainer' : '💪 Client'}
              </Badge>

              {user.bio && (
                <p className="text-muted mb-3" style={{ fontSize: '0.9rem' }}>
                  {user.bio}
                </p>
              )}

              <div className="border-top pt-3">
                <small className="text-muted">
                  Joined {safeFormatDate(user.createdAt, 'MMMM yyyy')}
                </small>
              </div>
            </Card.Body>
          </Card>

          {userStats && (
            <Card className="custom-card mt-3">
              <Card.Header className="card-header-custom">
                <h6 className="mb-0">Your Stats</h6>
              </Card.Header>
              <Card.Body>
                <div className="d-flex justify-content-between mb-2">
                  <span>Total Workouts:</span>
                  <Badge bg="primary">{userStats.workouts?.total || 0}</Badge>
                </div>
                <div className="d-flex justify-content-between mb-2">
                  <span>Completion Rate:</span>
                  <Badge bg="success">{userStats.workouts?.completionRate || 0}%</Badge>
                </div>
                <div className="d-flex justify-content-between mb-2">
                  <span>Progress Entries:</span>
                  <Badge bg="info">{userStats.progress?.totalEntries || 0}</Badge>
                </div>
                {userStats.progress?.favoriteExercise && (
                  <div className="border-top pt-2 mt-2">
                    <small className="text-muted">
                      <strong>Favorite Exercise:</strong><br />
                      {userStats.progress.favoriteExercise}
                    </small>
                  </div>
                )}
              </Card.Body>
            </Card>
          )}

          {(profileData.weight || profileData.height || profileData.age) && (
            <Card className="custom-card mt-3">
              <Card.Header className="card-header-custom">
                <h6 className="mb-0">Physical Stats</h6>
              </Card.Header>
              <Card.Body>
                {profileData.age && (
                  <div className="d-flex justify-content-between mb-2">
                    <span>Age:</span>
                    <span>{profileData.age} years</span>
                  </div>
                )}
                {profileData.height && (
                  <div className="d-flex justify-content-between mb-2">
                    <span>Height:</span>
                    <span>{profileData.height} cm</span>
                  </div>
                )}
                {profileData.weight && (
                  <div className="d-flex justify-content-between mb-2">
                    <span>Weight:</span>
                    <span>{profileData.weight} kg</span>
                  </div>
                )}
                {bmi && (
                  <div className="border-top pt-2 mt-2">
                    <div className="d-flex justify-content-between align-items-center">
                      <span>BMI:</span>
                      <div>
                        <span className="me-2">{bmi}</span>
                        <Badge bg={bmiInfo.color}>{bmiInfo.category}</Badge>
                      </div>
                    </div>
                  </div>
                )}
              </Card.Body>
            </Card>
          )}
        </Col>

        <Col lg={8}>
          <Card className="custom-card">
            <Card.Header className="card-header-custom">
              <h5 className="mb-0">Profile Settings</h5>
            </Card.Header>
            <Card.Body>
              <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-4">
                <Tab eventKey="profile" title="Profile">
                  <Form onSubmit={handleProfileSubmit}>
                    <Row>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label className="form-label-custom">Full Name</Form.Label>
                          <Form.Control
                            type="text"
                            name="name"
                            value={profileData.name}
                            onChange={handleProfileChange}
                            className="form-control-custom"
                            isInvalid={!!errors.name}
                          />
                          <Form.Control.Feedback type="invalid">
                            {errors.name}
                          </Form.Control.Feedback>
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label className="form-label-custom">Age</Form.Label>
                          <Form.Control
                            type="number"
                            name="age"
                            value={profileData.age}
                            onChange={handleProfileChange}
                            className="form-control-custom"
                            placeholder="Your age"
                            min="0"
                            max="120"
                            isInvalid={!!errors.age}
                          />
                          <Form.Control.Feedback type="invalid">
                            {errors.age}
                          </Form.Control.Feedback>
                        </Form.Group>
                      </Col>
                    </Row>

                    <Form.Group className="mb-3">
                      <Form.Label className="form-label-custom">Bio</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={3}
                        name="bio"
                        value={profileData.bio}
                        onChange={handleProfileChange}
                        className="form-control-custom"
                        placeholder="Tell us about yourself..."
                        maxLength={200}
                      />
                      <Form.Text className="text-muted">
                        {profileData.bio.length}/200 characters
                      </Form.Text>
                    </Form.Group>

                    {isClient() && (
                      <Form.Group className="mb-3">
                        <Form.Label className="form-label-custom">Fitness Goals</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          name="goals"
                          value={profileData.goals}
                          onChange={handleProfileChange}
                          className="form-control-custom"
                          placeholder="What are your fitness goals?"
                          maxLength={500}
                        />
                        <Form.Text className="text-muted">
                          {profileData.goals.length}/500 characters
                        </Form.Text>
                      </Form.Group>
                    )}

                    <Row>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label className="form-label-custom">Weight (kg)</Form.Label>
                          <Form.Control
                            type="number"
                            name="weight"
                            value={profileData.weight}
                            onChange={handleProfileChange}
                            className="form-control-custom"
                            placeholder="Your weight"
                            min="0"
                            step="0.1"
                            isInvalid={!!errors.weight}
                          />
                          <Form.Control.Feedback type="invalid">
                            {errors.weight}
                          </Form.Control.Feedback>
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label className="form-label-custom">Height (cm)</Form.Label>
                          <Form.Control
                            type="number"
                            name="height"
                            value={profileData.height}
                            onChange={handleProfileChange}
                            className="form-control-custom"
                            placeholder="Your height"
                            min="0"
                            step="1"
                            isInvalid={!!errors.height}
                          />
                          <Form.Control.Feedback type="invalid">
                            {errors.height}
                          </Form.Control.Feedback>
                        </Form.Group>
                      </Col>
                    </Row>

                    <div className="d-flex gap-2">
                      <Button
                        type="submit"
                        className="btn-custom btn-primary-custom"
                        disabled={loading}
                      >
                        {loading ? 'Updating...' : 'Update Profile'}
                      </Button>
                    </div>
                  </Form>
                </Tab>

                <Tab eventKey="security" title="Security">
                  <div className="mb-4">
                    <h6>Account Security</h6>
                    <p className="text-muted">
                      Keep your account secure by using a strong password and updating it regularly.
                    </p>
                  </div>

                  <div className="border rounded p-3 mb-3">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <h6 className="mb-1">Password</h6>
                        <small className="text-muted">Last changed: {safeFormatDate(user.updatedAt, 'MMM d, yyyy')}</small>
                      </div>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => setShowPasswordModal(true)}
                      >
                        Change Password
                      </Button>
                    </div>
                  </div>

                  <div className="border rounded p-3">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <h6 className="mb-1">Account Status</h6>
                        <small className="text-muted">Your account is currently active</small>
                      </div>
                      <Badge bg="success">Active</Badge>
                    </div>
                  </div>
                </Tab>
              </Tabs>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Modal show={showPasswordModal} onHide={() => setShowPasswordModal(false)} className="modal-custom">
        <Modal.Header closeButton>
          <Modal.Title>Change Password</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handlePasswordSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label className="form-label-custom">Current Password</Form.Label>
              <Form.Control
                type="password"
                name="currentPassword"
                value={passwordData.currentPassword}
                onChange={handlePasswordChange}
                className="form-control-custom"
                isInvalid={!!errors.currentPassword}
              />
              <Form.Control.Feedback type="invalid">
                {errors.currentPassword}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label className="form-label-custom">New Password</Form.Label>
              <Form.Control
                type="password"
                name="newPassword"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                className="form-control-custom"
                isInvalid={!!errors.newPassword}
              />
              <Form.Control.Feedback type="invalid">
                {errors.newPassword}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label className="form-label-custom">Confirm New Password</Form.Label>
              <Form.Control
                type="password"
                name="confirmPassword"
                value={passwordData.confirmPassword}
                onChange={handlePasswordChange}
                className="form-control-custom"
                isInvalid={!!errors.confirmPassword}
              />
              <Form.Control.Feedback type="invalid">
                {errors.confirmPassword}
              </Form.Control.Feedback>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowPasswordModal(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              className="btn-custom btn-primary-custom"
              disabled={loading}
            >
              {loading ? 'Changing...' : 'Change Password'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default Profile;
