import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Table, Badge, Form, Modal, Alert, InputGroup } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { userAPI, workoutAPI, progressAPI } from '../services/api';
import { toast } from 'react-toastify';
import { format, isToday, isThisWeek } from 'date-fns';
import LoadingSpinner from '../components/Layout/LoadingSpinner';

const ClientManagement = () => {
  const navigate = useNavigate();
  const { user, isTrainer } = useAuth();

  // Redirect if not trainer
  useEffect(() => {
    if (!isTrainer()) {
      navigate('/dashboard');
    }
  }, [isTrainer, navigate]);

  const [clients, setClients] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [clientStats, setClientStats] = useState({});
  const [clientWorkouts, setClientWorkouts] = useState([]);
  const [clientProgress, setClientProgress] = useState([]);

  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState('');

  // Modals
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [clientSearch, setClientSearch] = useState('');

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    if (selectedClient) {
      loadClientDetails(selectedClient._id);
    }
  }, [selectedClient]);

  const loadClients = async () => {
    try {
      setLoading(true);

      const response = await userAPI.getClients({ limit: 50 });
      setClients(response.data.data || []);
    } catch (error) {
      console.error('Failed to load clients:', error);
      setError('Failed to load clients');
      toast.error('Failed to load clients');
    } finally {
      setLoading(false);
    }
  };

  const loadClientDetails = async (clientId) => {
    try {
      const [statsRes, workoutsRes, progressRes] = await Promise.all([
        userAPI.getUserStats(clientId),
        workoutAPI.getWorkouts().then((res) => ({
          data: { data: res.data.data.filter((w) => w.assignedTo._id === clientId) },
        })),
        progressAPI.getProgress({ userId: clientId, limit: 10 }),
      ]);

      setClientStats(statsRes.data.data || {});
      setClientWorkouts(workoutsRes.data.data || []);
      setClientProgress(progressRes.data.data || []);
    } catch (error) {
      console.error('Failed to load client details:', error);
      toast.error('Failed to load client details');
    }
  };

  const handleSearchClients = async () => {
    if (!searchQuery.trim()) {
      toast.error('Please enter a search term');
      return;
    }

    try {
      setSearchLoading(true);

      const response = await userAPI.searchUsers({
        q: searchQuery,
        role: 'client',
        limit: 10,
      });

      setSearchResults(response.data.data || []);
    } catch (error) {
      console.error('Search failed:', error);
      toast.error('Search failed');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleAssignClient = async (clientId) => {
    try {
      await userAPI.assignTrainer(clientId, user._id);
      toast.success('Client assigned successfully!');
      setShowSearchModal(false);
      setSearchQuery('');
      setSearchResults([]);
      loadClients(); // Refresh client list
    } catch (error) {
      console.error('Failed to assign client:', error);
      toast.error('Failed to assign client');
    }
  };

  const handleRemoveClient = async (clientId) => {
    if (!window.confirm('Are you sure you want to remove this client?')) {
      return;
    }

    try {
      await userAPI.removeTrainer(clientId);
      toast.success('Client removed successfully');
      setClients((prev) => prev.filter((client) => client._id !== clientId));
      if (selectedClient && selectedClient._id === clientId) {
        setSelectedClient(null);
      }
    } catch (error) {
      console.error('Failed to remove client:', error);
      toast.error('Failed to remove client');
    }
  };

  const getActivityStatus = (client) => {
    if (!client.lastLogin) return { status: 'Never', color: 'secondary' };

    if (isToday(new Date(client.lastLogin))) {
      return { status: 'Today', color: 'success' };
    } else if (isThisWeek(new Date(client.lastLogin))) {
      return { status: 'This Week', color: 'primary' };
    } else {
      return { status: format(new Date(client.lastLogin), 'MMM dd'), color: 'warning' };
    }
  };

  const filteredClients = clients.filter(
    (client) =>
      client.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
      client.email.toLowerCase().includes(clientSearch.toLowerCase())
  );

  if (loading) {
    return <LoadingSpinner text="Loading clients..." />;
  }

  return (
    <Container fluid className="mt-4">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="mb-1">Client Management</h2>
          <p className="text-muted mb-0">Manage your clients and track their progress</p>
        </div>
        <Button className="btn-custom btn-primary-custom" onClick={() => setShowSearchModal(true)}>
          <i className="bi bi-person-plus me-2"></i>Add Client
        </Button>
      </div>

      {error && (
        <Alert variant="danger" className="alert-custom mb-4">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          {error}
        </Alert>
      )}

      <Row>
        <Col lg={6}>
          {/* Clients List */}
          <Card className="custom-card">
            <Card.Header className="card-header-custom d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Gestione Clienti</h5>
            </Card.Header>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default ClientManagement;
