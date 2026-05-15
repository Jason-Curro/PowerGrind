import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000',
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (email, password) => api.post('/api/auth/login', { email, password }),
  register: (userData) => api.post('/api/auth/register', userData),
  getMe: () => api.get('/api/auth/me'),
  updateProfile: (userData) => api.put('/api/auth/profile', userData),
  changePassword: (passwords) => api.put('/api/auth/change-password', passwords)
};

export const workoutAPI = {
  getWorkouts: () => api.get('/api/workouts'),
  getWorkout: (id) => api.get(`/api/workouts/${id}`),
  createWorkout: (workoutData) => api.post('/api/workouts', workoutData),
  updateWorkout: (id, workoutData) => api.put(`/api/workouts/${id}`, workoutData),
  deleteWorkout: (id) => api.delete(`/api/workouts/${id}`),
  completeWorkout: (id) => api.post(`/api/workouts/${id}/complete`),
  getTemplates: () => api.get('/api/workouts/templates'),
  useTemplate: (id, data) => api.post(`/api/workouts/templates/${id}/use`, data)
};

export const progressAPI = {
  getProgress: (params = {}) => api.get('/api/progress', { params }),
  getProgressEntry: (id) => api.get(`/api/progress/${id}`),
  createProgress: (progressData) => api.post('/api/progress', progressData),
  updateProgress: (id, progressData) => api.put(`/api/progress/${id}`, progressData),
  deleteProgress: (id) => api.delete(`/api/progress/${id}`),
  getExerciseProgress: (exerciseName, params = {}) => 
    api.get(`/api/progress/exercise/${encodeURIComponent(exerciseName)}`, { params }),
  getWorkoutStats: (workoutId) => api.get(`/api/progress/workout/${workoutId}/stats`),
  getWeeklySummary: (params = {}) => api.get('/api/progress/summary/weekly', { params }),
  getAnalytics: (params = {}) => api.get('/api/progress/analytics', { params })
};

export const userAPI = {
  getClients: (params = {}) => api.get('/api/users/clients', { params }),
  getTrainers: (params = {}) => api.get('/api/users/trainers', { params }),
  getUser: (id) => api.get(`/api/users/${id}`),
  updateUser: (id, userData) => api.put(`/api/users/${id}`, userData),
  assignTrainer: (id, trainerId) => 
    api.put(`/api/users/${id}/assign-trainer`, { trainerId }),
  removeTrainer: (id) => api.delete(`/api/users/${id}/trainer`),
  deactivateUser: (id) => api.put(`/api/users/${id}/deactivate`),
  reactivateUser: (id) => api.put(`/api/users/${id}/reactivate`),
  getUserStats: (id) => api.get(`/api/users/${id}/stats`),
  searchUsers: (params) => api.get('/api/users/search', { params })
};

export const handleAPIError = (error) => {
  if (error.response) {
    return error.response.data.message || 'An error occurred';
  } else if (error.request) {
    return 'Network error - please check your connection';
  } else {
    return 'An unexpected error occurred';
  }
};

export const formatErrorMessage = (error) => {
  if (error.response?.data?.errors) {
    return error.response.data.errors.map(err => err.msg).join(', ');
  }
  return handleAPIError(error);
};

export const isNetworkError = (error) => {
  return !error.response && error.request;
};

export const isAuthError = (error) => {
  return error.response?.status === 401 || error.response?.status === 403;
};

export default api;