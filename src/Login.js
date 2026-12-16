import React, { useState } from 'react';
import './Login.css'
import { useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, saveToken } from './api';


const LoginPage = () => {
  const [credentials, setCredentials] = useState({
    username: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  // Pages that require login send users here with state.from, so we can send them back
  const redirectTo = location.state?.from || '/';

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCredentials(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('')
    setLoading(true);

    try {
      const data = await apiRequest('/login', { method: 'POST', body: credentials });
      if (data?.token) {
        saveToken(data.token);
        setSuccess('Successfully logged in! Taking you there in a second...')
        setCredentials({
          username: '',
          password: ''
        });
        setTimeout(() => {
          navigate(redirectTo);
        }, 3000);
      } else {
        setError('No token received from server');
      }
    } catch (error) {
      console.error('Error during login:', error);
      setError(error.message || 'An error occurred during login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-wrapper">
        <form onSubmit={handleSubmit}>
          <h2>Login</h2>

          {location.state?.message && !error && !success && (
            <div className="error-message">{location.state.message}</div>
          )}
          {error && <div className="error-message">{error}</div>}
          {success && <div className="success-message">{success}</div>}

          <div className="form-group">
            <label>Username:</label>
            <input
              type="text"
              name="username"
              value={credentials.username}
              onChange={handleInputChange}
              placeholder="Enter username"
              autoComplete="username"
              maxLength={50}
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label>Password:</label>
            <input
              type="password"
              name="password"
              value={credentials.password}
              onChange={handleInputChange}
              placeholder="Enter password"
              autoComplete="current-password"
              maxLength={50}
              required
              disabled={loading}
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
