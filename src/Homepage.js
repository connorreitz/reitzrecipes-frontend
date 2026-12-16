import './Homepage.css'

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from './api';

function Homepage() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Fetch recipes on component mount
  useEffect(() => {
    const fetchRecipes = async () => {
      try {
        const data = await apiRequest('/recipes');
        setRecipes(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Error fetching recipes:', error);
        setError(error.message || 'An error occurred while fetching recipes');
      } finally {
        setLoading(false);
      }
    };

    fetchRecipes();
  }, []);

  return (
    <div className="homepage-container">
      <div className="homepage-wrapper">
        <h2>Recipes</h2>

        {error && <div className="error-message">{error}</div>}

        {loading ? (
          <div className="loading">Loading recipes...</div>
        ) : error ? null : recipes.length === 0 ? (
          <p>No recipes found</p>
        ) : (
          <ul className="recipe-list">
            {recipes.map((recipe) => (
              <li key={recipe.id}>
                <Link to={`/recipe/${encodeURIComponent(recipe.id)}`} className="recipe-link">
                  {recipe.title || recipe.id}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default Homepage;
