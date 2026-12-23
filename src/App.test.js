import { render, screen } from '@testing-library/react';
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
  const { fireEvent } = await import('@testing-library/react');
  fireEvent.change(input, { target: { value: '1' } });
  expect(screen.getByRole('listitem')).toHaveTextContent('0.33 cup flour');
});

test('create page sends logged-out users to login', async () => {
  window.history.pushState({}, '', '/recipe/create');
  jest.spyOn(global, 'fetch');
  render(<App />);
  expect(await screen.findByText('Please log in to create a recipe.')).toBeInTheDocument();
});
