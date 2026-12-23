import React from 'react';
import { Link } from 'react-router-dom';

// Shared page chrome: header with the wordmark (plus optional right-side content) and footer.
export function SiteLayout({ headerRight, children }) {
  return (
    <div className="site">
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="wordmark">Reitz Recipes</Link>
          {headerRight}
        </div>
      </header>
      <main className="page">{children}</main>
      <footer className="site-footer">
        <div className="site-footer-inner">Reitz Recipes</div>
      </footer>
    </div>
  );
}

export function SearchIcon({ size = 16 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

export function ArrowIcon({ direction = 'right', size = 16 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {direction === 'left' ? <path d="M19 12H5M11 6l-6 6 6 6" /> : <path d="M5 12h14M13 6l6 6-6 6" />}
    </svg>
  );
}

export function BackLink({ to = '/', children = 'All recipes' }) {
  return (
    <Link to={to} className="back-link">
      <ArrowIcon direction="left" />
      {children}
    </Link>
  );
}
