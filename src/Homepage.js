import './Homepage.css'

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, clearToken, getToken } from './api';
import { ArrowIcon, SearchIcon, SiteLayout } from './Layout';

function Homepage() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [loggedIn, setLoggedIn] = useState(() => Boolean(getToken()));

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

  const signOut = () => {
    clearToken();
    setLoggedIn(false);
  };

  const term = query.trim().toLowerCase();
  const visibleRecipes = [...recipes]
    .sort((a, b) => (a.title || a.id).localeCompare(b.title || b.id))
    .filter((recipe) => !term
      || (recipe.title || recipe.id || '').toLowerCase().includes(term)
      || (recipe.description || '').toLowerCase().includes(term));

  const headerRight = (
    <nav className="site-nav" aria-label="Account">
      {loggedIn ? (
        <button type="button" className="btn btn-ghost" onClick={signOut}>Sign out</button>
      ) : (
        <Link to="/login" className="btn btn-ghost">Sign in</Link>
      )}
      <Link to="/recipe/create" className="btn btn-primary">New recipe</Link>
    </nav>
  );

  const countText = term
    ? `${visibleRecipes.length} of ${recipes.length} recipes`
    : `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}`;

  return (
    <SiteLayout headerRight={headerRight}>
      <section className="home-hero">
        <div className="home-hero-text">
          <p className="eyebrow">The family collection</p>
          <h1 className="home-title">Recipes</h1>
          <p className="home-intro">
            Tried-and-true dishes from the Reitz kitchen, written down so they stay in the family.
          </p>
        </div>
        <div className="home-search">
          <label htmlFor="recipe-search" className="field-label home-search-label">Search recipes</label>
          <div className="search">
            <SearchIcon />
            <input
              id="recipe-search"
              type="search"
              placeholder="Title or description"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      {error && <div className="notice notice-error home-error">{error}</div>}

      {loading ? (
        <p className="status-text">Loading recipes...</p>
      ) : error ? null : recipes.length === 0 ? (
        <p className="status-text">No recipes yet.</p>
      ) : (
        <>
          <p className="recipe-count">{countText}</p>
          {visibleRecipes.length === 0 ? (
            <p className="status-text">No recipes match “{query.trim()}”.</p>
          ) : (
            <ol className="recipe-index">
              {visibleRecipes.map((recipe, index) => (
                <li key={recipe.id} className="recipe-row">
                  <span className="recipe-row-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="recipe-row-text">
                    {/* The link stretches over the whole row (see .recipe-row-link::after) */}
                    <Link to={`/recipe/${encodeURIComponent(recipe.id)}`} className="recipe-row-link">
                      {recipe.title || recipe.id}
                    </Link>
                    {recipe.description && <p className="recipe-row-description">{recipe.description}</p>}
                  </div>
                  <span className="recipe-row-arrow"><ArrowIcon size={20} /></span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </SiteLayout>
  );
}

export default Homepage;
