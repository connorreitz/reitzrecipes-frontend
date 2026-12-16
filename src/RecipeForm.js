import React, { useEffect, useState } from 'react';
import './RecipeForm.css'
import { useNavigate } from 'react-router-dom';
import { apiRequest, clearToken, getToken, RECIPE_ID_PATTERN, slugify, toJpegDataUrl } from './api';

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
    <div className="recipe-form-container">
      <form onSubmit={handleSubmit}>
        <h2>Create New Recipe</h2>

        {showSuccess && (
          <div className="success-popup">
            Recipe created! Taking you there in a second...
          </div>
        )}

        {error && <div className="form-error">{error}</div>}

        <div className="form-group">
          <label>Title:</label>
          <input
            type="text"
            name="title"
            value={recipe.title}
            onChange={handleInputChange}
            maxLength={200}
            required
          />
        </div>

        <div className="form-group">
          <label>Description:</label>
          <textarea
            name="description"
            value={recipe.description}
            onChange={handleInputChange}
            maxLength={5000}
            required
          />
        </div>

        <div className="form-group">
          <label>Ingredients:</label>
          {recipe.ingredients.map((ingredient, index) => (
            <div key={index} className="ingredient-row">
              <input
                type="number"
                value={ingredient.amount}
                onChange={(e) => handleIngredientChange(index, 'amount', e.target.value)}
                placeholder="Amount (e.g., 2)"
                min="0"
                step="any"
              />
              <input
                type="text"
                value={ingredient.unit}
                onChange={(e) => handleIngredientChange(index, 'unit', e.target.value)}
                placeholder="Unit (e.g., cup)"
                maxLength={50}
              />
              <input
                type="text"
                value={ingredient.name}
                onChange={(e) => handleIngredientChange(index, 'name', e.target.value)}
                placeholder="Ingredient (e.g., flour)"
                maxLength={200}
                required
              />
              {recipe.ingredients.length > 1 && (
                <button type="button" className='removeButton' onClick={() => removeIngredient(index)}>
                  Remove
                </button>
              )}
            </div>
          ))}
          {recipe.ingredients.length < 100 && (
            <button type="button" onClick={addIngredient}>
              Add Ingredient
            </button>
          )}
        </div>

        <div className="form-group">
          <label>Servings:</label>
          <input
            type="number"
            name="servings"
            value={recipe.servings}
            onChange={handleInputChange}
            placeholder="Servings (e.g., 4)"
            min="1"
            max="1000"
            required
          />
        </div>

        <div className="form-group">
          <label>Steps:</label>
          <textarea
            name="steps"
            value={recipe.steps}
            onChange={handleInputChange}
            maxLength={20000}
            required
          />
        </div>

        <div className="form-group">
          <label>Source:</label>
          <input
            type="text"
            name="source"
            value={recipe.source}
            onChange={handleInputChange}
            maxLength={500}
          />
        </div>

        <div className="form-group">
          <label>Images (max 2, first shows on the left):</label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleImageChange}
            disabled={images.length >= 2}
          />
          <div className="image-preview">
            {images.map((image, index) => (
              <div key={index}>
                {IMAGE_POSITIONS[index]}: {image.name}{' '}
                <button
                  type="button"
                  onClick={() => setImages(prev => prev.filter((_, i) => i !== index))}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>URI:</label>
          <input
            type="text"
            name="uri"
            value={recipe.uri}
            onChange={handleInputChange}
            placeholder={slugify(recipe.title) || 'Recipe URI (e.g., chocolate-cake)'}
            pattern={RECIPE_ID_PATTERN}
            title="Lowercase letters, numbers and single hyphens, e.g. chocolate-cake"
            maxLength={100}
          />
          {recipeId && <small>Will be saved at /recipe/{recipeId}</small>}
        </div>

        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : 'Submit Recipe'}
        </button>
      </form>
    </div>
  );
};

export default RecipeForm;
