import React, { createContext, useContext, useReducer, useEffect } from 'react';
import axios from 'axios';

const initialState = {
  user: null,
  token: localStorage.getItem('token'),
  isAuthenticated: false,
  loading: true,
  error: null
};

const AUTH_SUCCESS = 'AUTH_SUCCESS';
const AUTH_FAIL = 'AUTH_FAIL';
const LOGOUT = 'LOGOUT';
const CLEAR_ERROR = 'CLEAR_ERROR';
const SET_LOADING = 'SET_LOADING';
const UPDATE_USER = 'UPDATE_USER';

const authReducer = (state, action) => {
  switch (action.type) {
    case AUTH_SUCCESS:
      localStorage.setItem('token', action.payload.token);
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        loading: false,
        error: null
      };
    case AUTH_FAIL:
      localStorage.removeItem('token');
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        loading: false,
        error: action.payload
      };
    case LOGOUT:
      localStorage.removeItem('token');
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        loading: false,
        error: null
      };
    case CLEAR_ERROR:
      return { ...state, error: null };
    case SET_LOADING:
      return { ...state, loading: action.payload };
    case UPDATE_USER:
      return { ...state, user: { ...state.user, ...action.payload } };
    default:
      return state;
  }
};

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  useEffect(() => {
    if (state.token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [state.token]);

  useEffect(() => {
    const loadUser = async () => {
      if (state.token) {
        try {
          const res = await axios.get('/api/auth/me');
          dispatch({
            type: AUTH_SUCCESS,
            payload: { user: res.data.user, token: state.token }
          });
        } catch (error) {
          console.error('Load user error:', error);
          dispatch({
            type: AUTH_FAIL,
            payload: error.response?.data?.message || 'Failed to authenticate'
          });
        }
      } else {
        dispatch({ type: SET_LOADING, payload: false });
      }
    };
    loadUser();
  }, []);

  const login = async (email, password) => {
    try {
      dispatch({ type: SET_LOADING, payload: true });
      const res = await axios.post('/api/auth/login', { email, password });
      dispatch({
        type: AUTH_SUCCESS,
        payload: { user: res.data.user, token: res.data.token }
      });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed';
      dispatch({ type: AUTH_FAIL, payload: message });
      return { success: false, message };
    }
  };

  const register = async (userData) => {
    try {
      dispatch({ type: SET_LOADING, payload: true });
      const res = await axios.post('/api/auth/register', userData);
      dispatch({
        type: AUTH_SUCCESS,
        payload: { user: res.data.user, token: res.data.token }
      });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed';
      dispatch({ type: AUTH_FAIL, payload: message });
      return { success: false, message };
    }
  };

  const logout = () => {
    dispatch({ type: LOGOUT });
  };

  const updateProfile = async (userData) => {
    try {
      const res = await axios.put('/api/auth/profile', userData);
      dispatch({ type: UPDATE_USER, payload: res.data.user });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || 'Profile update failed';
      return { success: false, message };
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      const res = await axios.put('/api/auth/change-password', {
        currentPassword,
        newPassword
      });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || 'Password change failed';
      return { success: false, message };
    }
  };

  const clearError = () => {
    dispatch({ type: CLEAR_ERROR });
  };

  const isTrainer = () => {
    return state.user?.role === 'trainer';
  };

  const isClient = () => {
    return state.user?.role === 'client';
  };

  const value = {
    user: state.user,
    token: state.token,
    isAuthenticated: state.isAuthenticated,
    loading: state.loading,
    error: state.error,
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    clearError,
    isTrainer,
    isClient
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;