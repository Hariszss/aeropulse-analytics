import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logo } from './Logo';

export function Layout() {
  const { pathname } = useLocation();
  // "Book a flight" stays highlighted on the search page and on every booking step.
  const bookingActive = pathname === '/' || pathname.startsWith('/book/');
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
          <Link to="/" className="site-header__brand" aria-label="AeroPulse Air home">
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
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">
          <p>
            AeroPulse Air is fictional. This independent educational project simulates an airline booking journey for
            digital analytics practice. No real flights, reservations or payments.
          </p>
          <p>
            <Link to="/about">About this project</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
