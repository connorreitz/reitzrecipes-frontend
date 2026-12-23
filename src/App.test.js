import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

afterEach(() => {
  jest.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

function mockFetch(status, body) {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  });
}

test('homepage lists recipes with links to their pages', async () => {
  mockFetch(200, [{ id: 'chocolate-cake', title: 'Chocolate Cake' }]);
  render(<App />);
  const link = await screen.findByRole('link', { name: 'Chocolate Cake' });
  expect(link).toHaveAttribute('href', '/recipe/chocolate-cake');
});

test('home search finds recipes by ingredient and says which one matched', async () => {
  mockFetch(200, [
    { id: 'cake', title: 'Chocolate Cake', description: 'Rich', ingredients: ['Flour', 'Cocoa'] },
    { id: 'oats', title: 'Overnight Oats', description: 'Easy breakfast', ingredients: ['Oats', 'Milk'] },
    { id: 'old', title: 'Old Recipe', description: '' }, // from a backend without ingredients
  ]);
  render(<App />);
  await screen.findByRole('link', { name: 'Chocolate Cake' });
  fireEvent.change(screen.getByLabelText('Search recipes'), { target: { value: 'cocoa' } });
  expect(screen.getByRole('link', { name: 'Chocolate Cake' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Overnight Oats' })).not.toBeInTheDocument();
  expect(screen.getByText('Contains: cocoa')).toBeInTheDocument();

  // A title match doesn't add a "Contains" line
  fireEvent.change(screen.getByLabelText('Search recipes'), { target: { value: 'oats' } });
  expect(screen.getByRole('link', { name: 'Overnight Oats' })).toBeInTheDocument();
  expect(screen.queryByText(/Contains:/)).not.toBeInTheDocument();
});

test('recipe page shows a not-found message instead of crashing', async () => {
  window.history.pushState({}, '', '/recipe/missing');
  mockFetch(404, { message: 'Recipe not found' });
  render(<App />);
  expect(await screen.findByText('Recipe not found.')).toBeInTheDocument();
});

test('recipe page scales and rounds ingredient amounts', async () => {
  window.history.pushState({}, '', '/recipe/cake');
  mockFetch(200, {
    title: 'Cake', servings: 3, steps: 'Bake', source: '',
    ingredients: [{ name: 'Flour', amount: 1, unit: 'cup' }],
  });
  render(<App />);
  const input = await screen.findByDisplayValue('3');
  fireEvent.change(input, { target: { value: '1' } });
  expect(screen.getByRole('listitem')).toHaveTextContent('0.33 cup flour');
});

test('create page sends logged-out users to login', async () => {
  window.history.pushState({}, '', '/recipe/create');
  jest.spyOn(global, 'fetch');
  render(<App />);
  expect(await screen.findByText('Please log in to create a recipe.')).toBeInTheDocument();
});

// A token the UI can read; the signature isn't checked in the browser
function logInAs(payload) {
  localStorage.setItem('token', `x.${btoa(JSON.stringify({ canPost: true, ...payload }))}.y`);
}

describe('recipe editing', () => {
  const recipe = {
    title: 'Cake', description: 'Nice', servings: 4, steps: 'Mix\nBake', source: '',
    ingredients: [{ name: 'Flour', amount: 2, unit: 'cup' }],
  };
  // The server says whether the caller can edit; the page follows it
  const editable = { ...recipe, canEdit: true };
  const notEditable = { ...recipe, canEdit: false };

  afterEach(() => localStorage.clear());

  test('logged-out visitors see no edit or delete buttons, and send no token', async () => {
    window.history.pushState({}, '', '/recipe/cake');
    mockFetch(200, notEditable);
    render(<App />);
    await screen.findByRole('heading', { name: 'Cake' });
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  test('logged-in users send their token so the server can say if they may edit', async () => {
    logInAs({ userId: 'bob', role: 'user' });
    window.history.pushState({}, '', '/recipe/cake');
    mockFetch(200, notEditable);
    render(<App />);
    await screen.findByRole('heading', { name: 'Cake' });
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toMatch(/^Bearer /);
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  test('edit and delete show when the server says the user can edit', async () => {
    logInAs({ userId: 'alice', role: 'user' });
    window.history.pushState({}, '', '/recipe/cake');
    mockFetch(200, editable);
    render(<App />);
    expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/recipe/cake/edit');
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  test('edit form loads the recipe and saves with PUT to the same URL', async () => {
    logInAs({ userId: 'alice', role: 'user' });
    window.history.pushState({}, '', '/recipe/cake/edit');
    mockFetch(200, editable);
    render(<App />);
    expect(await screen.findByDisplayValue('Cake')).toBeInTheDocument();
    expect(screen.getByLabelText(/URL/)).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Better Cake' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByRole('heading', { name: 'Cake' }); // navigates back to the recipe page
    const [url, options] = global.fetch.mock.calls.find(([, opts]) => opts?.method === 'PUT');
    expect(url).toMatch(/\/recipe\/cake$/);
    expect(JSON.parse(options.body)).toMatchObject({ title: 'Better Cake', servings: 4 });
  });

  test("edit form refuses recipes you don't own", async () => {
    logInAs({ userId: 'bob', role: 'user' });
    window.history.pushState({}, '', '/recipe/cake/edit');
    mockFetch(200, notEditable);
    render(<App />);
    expect(await screen.findByText('You can only edit recipes you created.')).toBeInTheDocument();
  });
});
