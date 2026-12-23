import React, { useEffect, useState } from 'react';
import './RecipeForm.css'
import { useNavigate } from 'react-router-dom';
import { apiRequest, clearToken, getToken, RECIPE_ID_PATTERN, slugify, toJpegDataUrl } from './api';
import { BackLink, SiteLayout } from './Layout';

const EMPTY_RECIPE = {
  description: '',
  ingredients: [{ name: '', amount: '', unit: '' }],
  servings: '',
  source: '',
  steps: '',
  title: '',
  uri: ''
};

// The first image is shown on the left of the recipe page, the second on the right
const IMAGE_POSITIONS = ['left', 'right'];

const RecipeForm = () => {
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState(EMPTY_RECIPE);
  const [images, setImages] = useState([]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const sendToLogin = (message) => {
    navigate('/login', { state: { from: '/recipe/create', message } });
  };

  // Posting recipes requires being logged in
  useEffect(() => {
    if (!getToken()) {
      navigate('/login', { replace: true, state: { from: '/recipe/create', message: 'Please log in to create a recipe.' } });
    }
  }, [navigate]);

  // Defaults to a slug of the title unless the user typed their own URI
  const recipeId = recipe.uri.trim() || slugify(recipe.title);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setRecipe(prev => ({
      ...prev,
      [name]: name === 'servings' ? (value === '' ? '' : parseInt(value) || '') : value
    }));
  };

  const handleIngredientChange = (index, field, value) => {
    const newIngredients = [...recipe.ingredients];
    newIngredients[index] = {
      ...newIngredients[index],
      [field]: field === 'amount' ? (value === '' ? '' : parseFloat(value) || '') : value
    };
    setRecipe(prev => ({ ...prev, ingredients: newIngredients }));
  };

  const addIngredient = () => {
    setRecipe(prev => ({
      ...prev,
      ingredients: [...prev.ingredients, { name: '', amount: '', unit: '' }]
    }));
  };

  const removeIngredient = (index) => {
    setRecipe(prev => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== index)
    }));
  };

  const handleImageChange = (e) => {
    if (e.target.files) {
      const newImages = Array.from(e.target.files).slice(0, 2 - images.length);
      setImages(prev => [...prev, ...newImages].slice(0, 2));
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!getToken()) {
      sendToLogin('Your login has expired. Please log in again.');
      return;
    }
    if (!new RegExp(RECIPE_ID_PATTERN).test(recipeId)) {
      setError('URI must use lowercase letters, numbers and single hyphens, e.g. chocolate-cake.');
      return;
    }

    const submissionRecipe = {
      title: recipe.title,
      description: recipe.description,
      source: recipe.source,
      steps: recipe.steps,
      servings: recipe.servings === '' ? 1 : recipe.servings,
      ingredients: recipe.ingredients.map(ing => ({
        ...ing,
        amount: ing.amount === '' ? 0 : ing.amount
      })),
    };

    setSubmitting(true);
    try {
      await apiRequest(`/recipe/${recipeId}`, { method: 'POST', body: submissionRecipe, auth: true });
    } catch (err) {
      setSubmitting(false);
      if (err.status === 401 || err.status === 403) {
        clearToken();
        sendToLogin('Your login has expired. Please log in again.');
      } else {
        setError(err.message || 'Failed to submit recipe');
      }
      return;
    }

    // The recipe is saved; images are uploaded afterwards, and a failure here doesn't undo it
    const imageErrors = [];
    for (const [index, image] of images.entries()) {
      try {
        const imageData = await toJpegDataUrl(image);
        await apiRequest('/upload-image', {
          method: 'POST',
          auth: true,
          body: { recipeId, position: IMAGE_POSITIONS[index], imageData },
        });
      } catch (err) {
        console.error('Error uploading image:', err);
        imageErrors.push(`${image.name}: ${err.message}`);
      }
    }
    setSubmitting(false);

    if (imageErrors.length > 0) {
      setError(`Recipe saved, but some images failed to upload. ${imageErrors.join(' ')}`);
      setTimeout(() => navigate(`/recipe/${recipeId}`), 5000);
      return;
    }

    setRecipe(EMPTY_RECIPE);
    setImages([]);
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
      navigate(`/recipe/${recipeId}`);
    }, 3000);
  };

  return (
    <SiteLayout>
      <div className="recipe-form">
        <BackLink />
        <form onSubmit={handleSubmit}>
          <h1 className="recipe-form-title">New recipe</h1>

          {showSuccess && (
            <div className="notice" role="status">
              Recipe created! Taking you there in a second...
            </div>
          )}

          {error && <div className="notice notice-error" role="alert">{error}</div>}

          <div className="field">
            <label htmlFor="rf-title" className="field-label">Title</label>
            <input
              id="rf-title"
              className="input"
              type="text"
              name="title"
              value={recipe.title}
              onChange={handleInputChange}
              maxLength={200}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="rf-description" className="field-label">Description</label>
            <textarea
              id="rf-description"
              className="input"
              name="description"
              value={recipe.description}
              onChange={handleInputChange}
              maxLength={5000}
              required
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="rf-servings" className="field-label">Servings</label>
              <input
                id="rf-servings"
                className="input"
                type="number"
                name="servings"
                value={recipe.servings}
                onChange={handleInputChange}
                placeholder="e.g. 4"
                min="1"
                max="1000"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="rf-source" className="field-label">Source <span className="optional">(optional)</span></label>
              <input
                id="rf-source"
                className="input"
                type="text"
                name="source"
                value={recipe.source}
                onChange={handleInputChange}
                placeholder="e.g. Grandma Reitz"
                maxLength={500}
              />
            </div>
          </div>

          <fieldset className="field recipe-form-fieldset">
            <legend className="field-label">Ingredients</legend>
            <div className="ingredient-rows">
              {recipe.ingredients.map((ingredient, index) => (
                <div key={index} className="ingredient-row">
                  <input
                    className="input"
                    type="number"
                    aria-label={`Ingredient ${index + 1} amount`}
                    value={ingredient.amount}
                    onChange={(e) => handleIngredientChange(index, 'amount', e.target.value)}
                    placeholder="Amount"
                    min="0"
                    step="any"
                  />
                  <input
                    className="input"
                    type="text"
                    aria-label={`Ingredient ${index + 1} unit`}
                    value={ingredient.unit}
                    onChange={(e) => handleIngredientChange(index, 'unit', e.target.value)}
                    placeholder="Unit (e.g. cup)"
                    maxLength={50}
                  />
                  <input
                    className="input"
                    type="text"
                    aria-label={`Ingredient ${index + 1} name`}
                    value={ingredient.name}
                    onChange={(e) => handleIngredientChange(index, 'name', e.target.value)}
                    placeholder="Ingredient (e.g. flour)"
                    maxLength={200}
                    required
                  />
                  {recipe.ingredients.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost icon-button"
                      aria-label={`Remove ingredient ${index + 1}`}
                      onClick={() => removeIngredient(index)}
                    >
                      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
            {recipe.ingredients.length < 100 && (
              <button type="button" className="btn btn-secondary" onClick={addIngredient}>
                Add ingredient
              </button>
            )}
          </fieldset>

          <div className="field">
            <label htmlFor="rf-steps" className="field-label">Steps</label>
            <textarea
              id="rf-steps"
              className="input steps-textarea"
              name="steps"
              value={recipe.steps}
              onChange={handleInputChange}
              maxLength={20000}
              required
            />
            <small className="field-hint">Put each step on its own line and they'll be numbered on the recipe page.</small>
          </div>

          <div className="field">
            <label htmlFor="rf-images" className="field-label">Images <span className="optional">(up to 2; the first shows on the left)</span></label>
            <input
              id="rf-images"
              className="file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImageChange}
              disabled={images.length >= 2}
            />
            {images.length > 0 && (
              <ul className="image-list">
                {images.map((image, index) => (
                  <li key={index}>
                    <span className="image-position">{IMAGE_POSITIONS[index]}</span>
                    <span className="image-name">{image.name}</span>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setImages(prev => prev.filter((_, i) => i !== index))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="field">
            <label htmlFor="rf-uri" className="field-label">URL <span className="optional">(optional)</span></label>
            <input
              id="rf-uri"
              className="input"
              type="text"
              name="uri"
              value={recipe.uri}
              onChange={handleInputChange}
              placeholder={slugify(recipe.title) || 'e.g. chocolate-cake'}
              pattern={RECIPE_ID_PATTERN}
              title="Lowercase letters, numbers and single hyphens, e.g. chocolate-cake"
              maxLength={100}
            />
            {recipeId && <small className="field-hint">Will be saved at /recipe/{recipeId}</small>}
          </div>

          <div className="recipe-form-actions">
            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save recipe'}
            </button>
          </div>
        </form>
      </div>
    </SiteLayout>
  );
};

export default RecipeForm;
