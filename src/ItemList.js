import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import './ItemList.css';
import { apiRequest, clearToken, IMAGE_BASE_URL } from './api';
import { BackLink, SearchIcon, SiteLayout } from './Layout';

const IMAGE_POSITIONS = ['left', 'right'];

// Rounds scaled amounts to at most 2 decimals, e.g. 0.3333 -> 0.33, 2.000 -> 2
function formatAmount(amount) {
  return Math.round(amount * 100) / 100;
}

// Steps are stored as one block of text; each non-empty line is shown as its own step
function splitSteps(steps) {
  return (steps || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

function ItemList() {
  const [recipe, setRecipe] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | notFound | error
  const [error, setError] = useState('');
  const [servings, setServings] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [failedImages, setFailedImages] = useState([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState('');

  const { id } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setFailedImages([]);
    setConfirmingDelete(false);
    setActionError('');

    // Sends the login token when there is one, so the response says whether this user can edit
    apiRequest(`/recipe/${encodeURIComponent(id)}`, { auth: 'optional' })
      .then((data) => {
        if (cancelled) return;
        setRecipe({
          ...data,
          ingredients: Array.isArray(data?.ingredients) ? data.ingredients : [],
        });
        setServings(data?.servings ?? '');
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404) {
          setStatus('notFound');
        } else {
          console.error('Error loading recipe:', err);
          setError(err.message);
          setStatus('error');
        }
      });

    return () => { cancelled = true; };
  }, [id]);

  function getServingsText(count) {
    return Number(count) === 1 ? 'serving' : 'servings'
  }

  const baseServings = Number(recipe?.servings);
  const requestedServings = Number(servings);
  // Fall back to the original amounts while the servings box is empty or invalid
  const scale = baseServings > 0 && requestedServings > 0 ? requestedServings / baseServings : 1;

  const handleDelete = async () => {
    setDeleting(true);
    setActionError('');
    try {
      await apiRequest(`/recipe/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true });
      navigate('/', { state: { message: `Deleted “${recipe.title}”.` } });
    } catch (err) {
      setDeleting(false);
      if (err.status === 401) {
        clearToken();
        navigate('/login', { state: { from: `/recipe/${id}`, message: 'Your login has expired. Please log in again.' } });
      } else {
        setActionError(err.message || 'Could not delete this recipe');
      }
    }
  };

  const headerRight = (
    <div className="search recipe-filter">
      <SearchIcon size={15} />
      <input
        type="text"
        aria-label="Filter ingredients"
        placeholder="Filter ingredients"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
    </div>
  );

  if (status !== 'ready') {
    return (
      <SiteLayout headerRight={headerRight}>
        <BackLink />
        {status === 'loading' && <p className="status-text">Loading recipe...</p>}
        {status === 'notFound' && <p className="status-text">Recipe not found.</p>}
        {status === 'error' && <div className="notice notice-error recipe-load-error">Couldn't load this recipe: {error}</div>}
      </SiteLayout>
    );
  }

  const visibleImages = IMAGE_POSITIONS.filter((position) => !failedImages.includes(position));
  const steps = splitSteps(recipe.steps);
  const ingredients = recipe.ingredients
    .filter((ingredient) => (ingredient.name || '').toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <SiteLayout headerRight={headerRight}>
      <div className="recipe-topbar">
        <BackLink />
        {recipe.canEdit === true && (
          <div className="recipe-actions">
            {confirmingDelete ? (
              <div className="delete-confirm" role="group" aria-label="Confirm delete">
                <span>Delete this recipe and its photos? This can't be undone.</span>
                <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setConfirmingDelete(false)} disabled={deleting}>
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <Link to={`/recipe/${encodeURIComponent(id)}/edit`} className="btn btn-secondary">Edit</Link>
                <button type="button" className="btn btn-ghost btn-ghost-danger" onClick={() => setConfirmingDelete(true)}>
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <h1 className="recipe-title">{recipe.title}</h1>
      {recipe.description && <p className="recipe-description">{recipe.description}</p>}

      <div className="recipe-meta">
        {recipe.servings && <span><span className="recipe-meta-label">Serves</span> {recipe.servings}</span>}
        {recipe.source && <span><span className="recipe-meta-label">Source</span> {recipe.source}</span>}
      </div>

      {actionError && <div className="notice notice-error recipe-action-error" role="alert">{actionError}</div>}

      {visibleImages.length > 0 && (
        <div className={`recipe-images recipe-images-${visibleImages.length}`}>
          {visibleImages.map((position) => (
            <img
              key={position}
              src={`${IMAGE_BASE_URL}/${id}/image_${position}.jpeg`}
              alt=""
              className="recipe-image"
              onError={() => setFailedImages((prev) => [...prev, position])}
            />
          ))}
        </div>
      )}

      <div className="recipe-body">
        <section className="recipe-ingredients">
          <div className="recipe-section-head">
            <h2 className="recipe-section-title">Ingredients</h2>
            <label className="servings-control">
              Makes
              <input
                type="number"
                min="1"
                placeholder={recipe.servings}
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="servings-input"
                style={{ width: `${Math.max(2, String(servings).length) + 3}ch` }}
              />
              {getServingsText(servings)}
            </label>
          </div>

          {ingredients.length === 0 ? (
            <p className="status-text">No ingredients match “{searchTerm}”.</p>
          ) : (
            <ul className="ingredients-list">
              {ingredients.map((ingredient, index) => (
                <li key={index} className="ingredient-item">
                  <span className="ingredient-amount">
                    {ingredient.amount ? `${formatAmount(scale * ingredient.amount)} ` : ''}
                    {ingredient.unit}
                  </span>
                  {' '}
                  <span className="ingredient-name">{(ingredient.name || '').toLowerCase()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="recipe-steps">
          <div className="recipe-section-head">
            <h2 className="recipe-section-title">Steps</h2>
          </div>
          {steps.length > 1 ? (
            <ol className="steps-list">
              {steps.map((step, index) => (
                <li key={index} className="step-item">
                  <span className="step-number" aria-hidden="true">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="steps-text">{recipe.steps}</p>
          )}
        </section>
      </div>
    </SiteLayout>
  );
}

export default ItemList;
