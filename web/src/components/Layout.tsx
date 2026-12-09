import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ConsentBanner } from './ConsentBanner';
import { Logo } from './Logo';

export function Layout() {
  const { pathname } = useLocation();
  // "Book a flight" stays highlighted on the search page and on every booking step.
  const bookingActive = pathname === '/' || pathname.startsWith('/book/');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <div className="demo-notice" role="note">
        <strong>Educational portfolio project.</strong> AeroPulse Air is a fictional airline. All flights, prices and
        bookings are simulated. Not affiliated with any real airline.
      </div>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link to="/" className="site-header__brand">
            <Logo />
          </Link>
          <nav aria-label="Main">
            <ul className="main-nav">
              <li>
                <NavLink to="/" className={bookingActive ? 'active' : undefined} aria-current={bookingActive ? 'page' : undefined}>
                  Book a flight
                </NavLink>
              </li>
              <li>
                <NavLink to="/analytics">Analytics</NavLink>
              </li>
              <li>
                <NavLink to="/about">About this project</NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <ConsentBanner reopened={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">
          <p>
            AeroPulse Air is fictional. This independent educational project simulates an airline booking journey for
            digital analytics practice. No real flights, reservations or payments.
          </p>
          <p className="site-footer__links">
            <Link to="/about">About this project</Link>
            <button type="button" className="link-button" onClick={() => setPrivacyOpen(true)}>
              Privacy settings
            </button>
          </p>
        </div>
      </footer>
    </>
  );
}
