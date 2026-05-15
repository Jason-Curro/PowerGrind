import React from 'react';
import { Navbar, Nav, Container, NavDropdown, Badge } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'react-toastify';

const CustomNavbar = () => {
  const { user, isAuthenticated, logout, isTrainer, isClient } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const isActiveRoute = (path) => {
    return location.pathname === path;
  };

  return (
    <Navbar expand="lg" className="navbar-custom" fixed="top">
      <Container>
        <Navbar.Brand as={Link} to="/" className="navbar-brand-custom">
          💪 PowerGrind
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        
        <Navbar.Collapse id="basic-navbar-nav">
          {isAuthenticated ? (
            <>
              <Nav className="me-auto">
                <Nav.Link 
                  as={Link} 
                  to="/dashboard" 
                  className={`nav-link-custom ${isActiveRoute('/dashboard') ? 'active' : ''}`}
                >
                  Dashboard
                </Nav.Link>

                {isClient() && (
                  <>
                    <Nav.Link 
                      as={Link} 
                      to="/progress" 
                      className={`nav-link-custom ${isActiveRoute('/progress') ? 'active' : ''}`}
                    >
                      Progress
                    </Nav.Link>
                    <Nav.Link 
                      as={Link} 
                      to="/analytics" 
                      className={`nav-link-custom ${isActiveRoute('/analytics') ? 'active' : ''}`}
                    >
                      Analytics
                    </Nav.Link>
                  </>
                )}

                {isTrainer() && (
                  <>
                    <Nav.Link 
                      as={Link} 
                      to="/create-workout" 
                      className={`nav-link-custom ${isActiveRoute('/create-workout') ? 'active' : ''}`}
                    >
                      Create Workout
                    </Nav.Link>
                    <Nav.Link 
                      as={Link} 
                      to="/clients" 
                      className={`nav-link-custom ${isActiveRoute('/clients') ? 'active' : ''}`}
                    >
                      Clients
                    </Nav.Link>
                  </>
                )}
              </Nav>

              <Nav>
                <NavDropdown 
                  title={
                    <span>
                      👤 {user?.name} {' '}
                      <Badge bg={isTrainer() ? 'primary' : 'success'} className="ms-1">
                        {user?.role}
                      </Badge>
                    </span>
                  } 
                  id="user-dropdown"
                  align="end"
                >
                  <NavDropdown.Item as={Link} to="/profile">
                    Profile
                  </NavDropdown.Item>
                  
                  <NavDropdown.Divider />
                  
                  <NavDropdown.Item onClick={handleLogout}>
                    Logout
                  </NavDropdown.Item>
                </NavDropdown>
              </Nav>
            </>
          ) : (
            <Nav className="ms-auto">
              <Nav.Link 
                as={Link} 
                to="/login" 
                className={`nav-link-custom ${isActiveRoute('/login') ? 'active' : ''}`}
              >
                Login
              </Nav.Link>
              <Nav.Link 
                as={Link} 
                to="/register" 
                className={`nav-link-custom ${isActiveRoute('/register') ? 'active' : ''}`}
              >
                Register
              </Nav.Link>
            </Nav>
          )}
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default CustomNavbar;