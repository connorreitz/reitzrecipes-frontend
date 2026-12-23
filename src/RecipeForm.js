import React, { useEffect, useState } from 'react';
import './RecipeForm.css'
import { useNavigate, useParams } from 'react-router-dom';
import {
  apiRequest, clearToken, getCurrentUser, IMAGE_BASE_URL, RECIPE_ID_PATTERN, slugify, toJpegDataUrl,
} from './api';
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

// Images are stored per position: "left" shows first on the recipe page, "right" second
const IMAGE_POSITIONS = ['left', 'right'];
const NO_IMAGES = { left: null, right: null };

// Turns a recipe from the API into form state (amounts of 0 show as empty, like when they were entered)
function toFormState(data) {
  const ingredients = Array.isArray(data?.ingredients) && data.ingredients.length > 0
    ? data.ingredients.map((ing) => ({ name: ing.name || '', unit: ing.unit || '', amount: ing.amount ? ing.amount : '' }))
    : EMPTY_RECIPE.ingredients;
  return {
    description: data?.description || '',
    ingredients,
    servings: data?.servings ?? '',
    source: data?.source || '',
    steps: data?.steps || '',
    title: data?.title || '',
    uri: '',
  };
}

const RecipeForm = () => {
  const navigate = useNavigate();
  // Present when editing (/recipe/:id/edit); the id can't be changed by an edit
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const formPath = isEdit ? `/recipe/${editId}/edit` : '/recipe/create';

  const [recipe, setRecipe] = useState(EMPTY_RECIPE);
  const [images, setImages] = useState(NO_IMAGES);
  const [existingImages, setExistingImages] = useState({ left: isEdit, right: isEdit });
  const [loadStatus, setLoadStatus] = useState(isEdit ? 'loading' : 'ready'); // loading | ready | forbidden | notFound | error
  const [showSuccess, setShowSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const sendToLogin = (message, replace = false) => {
    navigate('/login', { replace, state: { from: formPath, message } });
  };

  // Creating and editing both require being logged in; editing also requires owning the recipe (or being an admin)
  useEffect(() => {
    const user = getCurrentUser();
    if (!user) {
      navigate('/login', {
        replace: true,
        state: { from: formPath, message: `Please log in to ${isEdit ? 'edit this' : 'create a'} recipe.` },
      });
      return;
    }
    if (!isEdit) return;

    let cancelled = false;
    setLoadStatus('loading');
    apiRequest(`/recipe/${encodeURIComponent(editId)}`, { auth: true })
      .then((data) => {
        if (cancelled) return;
        // Only hides the form; saving is checked again by the server
        if (data?.canEdit !== true) {
          setLoadStatus('forbidden');
          return;
        }
        setRecipe(toFormState(data));
        setLoadStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404) {
          setLoadStatus('notFound');
        } else {
          setError(err.message);
          setLoadStatus('error');
        }
      });
    return () => { cancelled = true; };
  }, [navigate, isEdit, editId, formPath]);

  // New recipes default to a slug of the title unless the user typed their own URI
  const recipeId = isEdit ? editId : (recipe.uri.trim() || slugify(recipe.title));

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

  const handleImageChange = (position, e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImages(prev => ({ ...prev, [position]: file }));
    }
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!getCurrentUser()) {
      sendToLogin('Your login has expired. Please log in again.');
      return;
    }
    if (!new RegExp(RECIPE_ID_PATTERN).test(recipeId)) {
      setError('URL must use lowercase letters, numbers and single hyphens, e.g. chocolate-cake.');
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
      await apiRequest(`/recipe/${recipeId}`, { method: isEdit ? 'PUT' : 'POST', body: submissionRecipe, auth: true });
    } catch (err) {
      setSubmitting(false);
      if (err.status === 401) {
        clearToken();
        sendToLogin('Your login has expired. Please log in again.');
      } else {
        setError(err.message || 'Failed to save recipe');
      }
      return;
    }

    // The recipe is saved; images are uploaded afterwards, and a failure here doesn't undo it
    const imageErrors = [];
    for (const position of IMAGE_POSITIONS) {
      const image = images[position];
      if (!image) continue;
      try {
        const imageData = await toJpegDataUrl(image);
        await apiRequest('/upload-image', {
          method: 'POST',
          auth: true,
          body: { recipeId, position, imageData },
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

    if (isEdit) {
      navigate(`/recipe/${recipeId}`);
      return;
    }
    setRecipe(EMPTY_RECIPE);
    setImages(NO_IMAGES);
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
      navigate(`/recipe/${recipeId}`);
    }, 3000);
  };

  const backLink = isEdit ? <BackLink to={`/recipe/${editId}`}>Back to recipe</BackLink> : <BackLink />;

  if (loadStatus !== 'ready') {
    return (
      <SiteLayout>
        <div className="recipe-form">
          {backLink}
          <h1 className="recipe-form-title">Edit recipe</h1>
          {loadStatus === 'loading' && <p className="status-text">Loading recipe...</p>}
          {loadStatus === 'notFound' && <p className="status-text">Recipe not found.</p>}
          {loadStatus === 'forbidden' && (
            <div className="notice notice-error">You can only edit recipes you created.</div>
          )}
          {loadStatus === 'error' && <div className="notice notice-error">Couldn't load this recipe: {error}</div>}
        </div>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <div className="recipe-form">
        {backLink}
        <form onSubmit={handleSubmit}>
          <h1 className="recipe-form-title">{isEdit ? 'Edit recipe' : 'New recipe'}</h1>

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

          <fieldset className="field recipe-form-fieldset">
            <legend className="field-label">
              Images <span className="optional">({isEdit ? 'choose one to replace the current image' : 'optional'})</span>
            </legend>
            <div className="image-pickers">
              {IMAGE_POSITIONS.map((position) => (
                <div key={position} className="image-picker">
                  <span className="image-picker-label">{position === 'left' ? 'Left image' : 'Right image'}</span>
                  {images[position] ? (
                    <div className="image-picker-chosen">
                      <span className="image-name">{images[position].name}</span>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setImages(prev => ({ ...prev, [position]: null }))}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      {isEdit && existingImages[position] && (
                        <img
                          className="image-picker-current"
                          src={`${IMAGE_BASE_URL}/${editId}/image_${position}.jpeg`}
                          alt=""
                          onError={() => setExistingImages(prev => ({ ...prev, [position]: false }))}
                        />
                      )}
                      <input
                        className="file-input"
                        type="file"
                        aria-label={`${position === 'left' ? 'Left' : 'Right'} image`}
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleImageChange(position, e)}
                      />
                    </>
                  )}
                </div>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="rf-uri" className="field-label">URL {!isEdit && <span className="optional">(optional)</span>}</label>
            {isEdit ? (
              <>
                <input id="rf-uri" className="input" type="text" value={editId} readOnly disabled />
                <small className="field-hint">A recipe's URL can't be changed. It stays at /recipe/{editId}</small>
              </>
            ) : (
              <>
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
              </>
            )}
          </div>

          <div className="recipe-form-actions">
            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Save recipe'}
            </button>
          </div>
        </form>
      </div>
    </SiteLayout>
  );
};

export default RecipeForm;
