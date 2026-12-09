import { Link } from 'react-router-dom';
import { usePageView } from '../analytics/runtime';

export function AboutPage() {
  usePageView('About this project');
  return (
    <div className="container prose-page">
      <h1 className="page-title">About this project</h1>
      <div className="callout" role="note">
        <strong>AeroPulse Air is fictional.</strong> This is an independent educational portfolio project. It is not
        affiliated with, endorsed by or modelled on any real airline. All flights, schedules, prices and bookings are
        simulated, and no reservation or payment can be made.
      </div>

      <h2>Business objective</h2>
      <p>
        Airlines depend on their booking websites for revenue, so they need to know where customers drop out, whether
        their tracking is trustworthy, and whether design changes actually improve conversion. This project rebuilds that
        environment end to end: a realistic booking journey, instrumented with industry-standard tools, analysed with SQL
        and statistics.
      </p>

      <h2>Digital analytics use cases</h2>
      <ul>
        <li>Booking funnel and customer journey analysis</li>
        <li>Conversion performance by device, route and acquisition channel</li>
        <li>Technical event tracking and validation</li>
        <li>Detection of missing, duplicate and inconsistent events</li>
        <li>A/B testing of a booking interface improvement</li>
        <li>Marketing and simulated commercial reporting</li>
      </ul>

      <h2>Technology</h2>
      <ul>
        <li>
          <strong>Booking application:</strong> React, TypeScript and Vite, hosted as a static site on
          Cloudflare Pages
        </li>
        <li>
          <strong>Testing:</strong> Vitest unit tests and Playwright end-to-end tests
        </li>
        <li>
          <strong>Tracking:</strong> a typed JavaScript data layer, validated against a tracking plan, with consent
          handling. See the Analytics page
        </li>
        <li>
          <strong>Planned analytics stack:</strong> Google Tag Manager, Google Analytics 4, BigQuery, SQL, Looker Studio
          and Python. GitHub Actions already runs the tests
        </li>
      </ul>

      <h2>How the simulation works</h2>
      <ul>
        <li>Flight schedules and prices are generated in your browser. The same search always returns the same results.</li>
        <li>Prices are in euros and are fictional. They follow simple, documented rules for fares, taxes and baggage.</li>
        <li>No names, contact details, passport or payment information are requested.</li>
        <li>
          Later analyses keep two kinds of data strictly separate: real interactions with this demo, and clearly labelled
          synthetic data used for volume.
        </li>
      </ul>

      <p>
        <Link to="/" className="button button--primary">
          Try a demo booking
        </Link>
      </p>
    </div>
  );
}

export function NotFoundPage() {
  usePageView('Page not found');
  return (
    <div className="container prose-page">
      <h1 className="page-title">Page not found</h1>
      <p>This page does not exist.</p>
      <p>
        <Link to="/">Go to flight search</Link>
      </p>
    </div>
  );
}
