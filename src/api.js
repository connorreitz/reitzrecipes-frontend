// Shared helpers for talking to the reitzrecipes backend.

export const API_HOST = (process.env.REACT_APP_HOST || '').replace(/\/$/, '');

if (!API_HOST) {
  console.error('REACT_APP_HOST is not set; API requests will fail. See .env.production / .env.local.');
}

// Recipe ids are URL slugs, e.g. "chocolate-cake" (must match the backend's RECIPE_ID_SCHEMA)
export const RECIPE_ID_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';

export function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/, '');
}

export const IMAGE_BASE_URL = 'https://reitz-recipes-templates.s3.us-east-2.amazonaws.com/images';

export function saveToken(token) {
  localStorage.setItem('token', token);
}

export function clearToken() {
  localStorage.removeItem('token');
}

// Returns the stored login token, or null if there isn't one or it has expired.
export function getToken() {
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      clearToken();
      return null;
    }
    return token;
  } catch {
    clearToken();
    return null;
  }
}

/**
 * The logged-in user from the stored token, or null. This only decides what the UI shows;
 * the backend checks permissions on every change.
 * Role and nickname come from the token, so changes to them show up at the next login.
 */
export function getCurrentUser() {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof payload.userId !== 'string') return null;
    return {
      username: payload.userId,
      role: payload.role === 'admin' ? 'admin' : 'user',
      nickname: payload.nickname || payload.userId,
      canPost: payload.canPost === true,
    };
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/**
 * Calls the API and returns the parsed JSON response.
 * Throws ApiError with the backend's { message } on any non-2xx response.
 * auth: true always sends the login token (the route requires it);
 * 'optional' sends it only when logged in (public routes that show more to logged-in users).
 */
export async function apiRequest(path, { method = 'GET', body, auth = false } = {}) {
  const headers = {};
  const token = auth ? getToken() : null;
  if (auth === true || (auth === 'optional' && token)) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (body !== undefined) {
    // Unauthenticated requests use text/plain so the browser can skip the CORS preflight
    headers['Content-Type'] = headers['Authorization'] ? 'application/json' : 'text/plain';
  }

  let response;
  try {
    response = await fetch(`${API_HOST}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(data?.message || `Request failed (${response.status})`, response.status);
  }
  return data;
}

const MAX_IMAGE_DIMENSION = 1600;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/**
 * Converts any browser-readable image to a resized JPEG data URL (the backend only accepts JPEG, max 4 MB).
 */
export async function toJpegDataUrl(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Couldn't read "${file.name}". Try a JPEG or PNG.`));
      image.src = url;
    });

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.85, 0.7, 0.5]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      // base64 is 4/3 the size of the bytes it encodes
      if (dataUrl.length * 0.75 <= MAX_IMAGE_BYTES) {
        return dataUrl;
      }
    }
    throw new Error(`"${file.name}" is too large to upload.`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
