import './Homepage.css'

import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, clearToken, getCurrentUser } from './api';
import { ArrowIcon, SearchIcon, SiteLayout } from './Layout';

function Homepage() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [user, setUser] = useState(() => getCurrentUser());
  const location = useLocation();
  const navigate = useNavigate();
  // e.g. "Deleted “Apple Crisp”." after deleting a recipe
  const [flash] = useState(() => location.state?.message || '');

  // Clear the message from history so it doesn't come back on refresh
  useEffect(() => {
    if (location.state?.message) {
      navigate('.', { replace: true, state: null });
    }
  }, [location.state, navigate]);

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
    setUser(null);
  };

  const term = query.trim().toLowerCase();
  // Each recipe that matches the search, plus the ingredients that matched when the title and
  // description don't, so the row can say why it's there ("Contains: flour")
  const visibleRecipes = [...recipes]
    .sort((a, b) => (a.title || a.id).localeCompare(b.title || b.id))
    .map((recipe) => {
      if (!term) return { recipe, matchedIngredients: [] };
      const inText = (recipe.title || recipe.id || '').toLowerCase().includes(term)
        || (recipe.description || '').toLowerCase().includes(term);
      const matchedIngredients = (Array.isArray(recipe.ingredients) ? recipe.ingredients : [])
        .filter((name) => typeof name === 'string' && name.toLowerCase().includes(term));
      if (inText) return { recipe, matchedIngredients: [] };
      return matchedIngredients.length > 0 ? { recipe, matchedIngredients } : null;
    })
    .filter(Boolean);

  const headerRight = (
    <nav className="site-nav" aria-label="Account">
      {user ? (
        <>
          <span className="signed-in-as">Signed in as <strong>{user.nickname}</strong></span>
          <button type="button" className="btn btn-ghost" onClick={signOut}>Sign out</button>
        </>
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
              placeholder="Title, description or ingredient"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      {flash && <div className="notice home-error" role="status">{flash}</div>}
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
              {visibleRecipes.map(({ recipe, matchedIngredients }, index) => (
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
                    {matchedIngredients.length > 0 && (
                      <p className="recipe-row-match">
                        Contains: {matchedIngredients.map((name) => name.toLowerCase()).join(', ')}
                      </p>
                    )}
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
