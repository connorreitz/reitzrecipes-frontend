import React, { useState } from 'react';
import './Login.css'
import { useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, saveToken } from './api';
import { BackLink, SiteLayout } from './Layout';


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
    <SiteLayout>
      <div className="login">
        <form onSubmit={handleSubmit} className="login-form">
          <h1 className="login-title">Sign in</h1>
          <p className="login-intro">Sign in to add and edit family recipes.</p>

          <div className="login-messages">
            {location.state?.message && !error && !success && (
              <div className="notice">{location.state.message}</div>
            )}
            {error && <div className="notice notice-error" role="alert">{error}</div>}
            {success && <div className="notice" role="status">{success}</div>}
          </div>

          <div className="field">
            <label htmlFor="login-username" className="field-label">Username</label>
            <input
              id="login-username"
              className="input"
              type="text"
              name="username"
              value={credentials.username}
              onChange={handleInputChange}
              autoComplete="username"
              maxLength={50}
              required
              disabled={loading}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password" className="field-label">Password</label>
            <input
              id="login-password"
              className="input"
              type="password"
              name="password"
              value={credentials.password}
              onChange={handleInputChange}
              autoComplete="current-password"
              maxLength={50}
              required
              disabled={loading}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block login-submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <BackLink>Back to recipes</BackLink>
        </form>
      </div>
    </SiteLayout>
  );
};

export default LoginPage;
