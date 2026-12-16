import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './ItemList.css';
import { apiRequest } from './api';

const IMAGE_BASE_URL = 'https://reitz-recipes-templates.s3.us-east-2.amazonaws.com/images';

// Rounds scaled amounts to at most 2 decimals, e.g. 0.3333 -> 0.33, 2.000 -> 2
function formatAmount(amount) {
  return Math.round(amount * 100) / 100;
}

function ItemList() {
  const [recipe, setRecipe] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | notFound | error
  const [error, setError] = useState('');
  const [servings, setServings] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const { id } = useParams();
  const navigate = useNavigate();
  const inputWidth = (servings.toString().length) * 9;

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');

    apiRequest(`/recipe/${encodeURIComponent(id)}`)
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

  const hideImage = (e) => { e.currentTarget.style.display = 'none'; };

  const toolbar = (
    <div className="toolbar">
      <button onClick={() => navigate('/')} className="home-button">Home</button>
      <h1 className="toolbar-title">Reitz Recipes</h1>
      <input
        type="text"
        placeholder="Search ingredients..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="search-input"
      />
    </div>
  );

  if (status !== 'ready') {
    return (
      <div className="container">
        {toolbar}
        <div className="content">
          {status === 'loading' && <p>Loading recipe...</p>}
          {status === 'notFound' && <p>Recipe not found.</p>}
          {status === 'error' && <p>Couldn't load this recipe: {error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      {toolbar}

      <div className="content">
        <div className="title-container">
          <h1>{recipe.title}</h1>
          <div className="images-container">
            <img src={`${IMAGE_BASE_URL}/${id}/image_left.jpeg`} alt="" className="image" onError={hideImage} />
            <img src={`${IMAGE_BASE_URL}/${id}/image_right.jpeg`} alt="" className="image" onError={hideImage} />
          </div>
          {recipe.source && <p className="source">Source: {recipe.source}</p>}
        </div>

        <div className="content-sections">
          <div className="list-container">
            <h1 className="section-title">Ingredients (makes <input
              type="number"
              min="1"
              placeholder={recipe.servings}
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              style={{
                padding: '8px',
                fontSize: '16px',
                width: `${inputWidth + 20}px`, // Dynamic width based on text length
                minWidth: '30px',
              }}
              className="search-input"
            /> {getServingsText(servings)})</h1>

            <ul className="ingredients-list">
              {recipe.ingredients
                .filter((ingredient) => (ingredient.name || '').toLowerCase().includes(searchTerm.toLowerCase()))
                .map((ingredient, index) => (
                  <li key={index} className="ingredient-item">
                    {ingredient.amount ? `${formatAmount(scale * ingredient.amount)} ` : ''}
                    {ingredient.unit} {(ingredient.name || '').toLowerCase()}
                  </li>
                ))}
            </ul>
          </div>

          <div className="description-container">
            <h1 className="section-title">Steps</h1>
            <p className="steps-text">{recipe.steps}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ItemList;
