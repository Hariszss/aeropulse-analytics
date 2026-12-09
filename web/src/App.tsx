import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { StepGuard } from './components/StepGuard';
import { CheckoutPage } from './pages/CheckoutPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { ExtrasPage } from './pages/ExtrasPage';
import { FarePage } from './pages/FarePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AboutPage, NotFoundPage } from './pages/InfoPages';
import { ResultsPage } from './pages/ResultsPage';
import { SearchPage } from './pages/SearchPage';
import { BookingProvider } from './state/BookingContext';

export function App() {
  return (
    <BookingProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<SearchPage />} />
            <Route
              path="book/flights/outbound"
              element={
                <StepGuard step="outbound">
                  <ResultsPage key="outbound" leg="outbound" />
                </StepGuard>
              }
            />
            <Route
              path="book/flights/return"
              element={
                <StepGuard step="inbound">
                  <ResultsPage key="inbound" leg="inbound" />
                </StepGuard>
              }
            />
            <Route
              path="book/fare"
              element={
                <StepGuard step="fare">
                  <FarePage />
                </StepGuard>
              }
            />
            <Route
              path="book/extras"
              element={
                <StepGuard step="extras">
                  <ExtrasPage />
                </StepGuard>
              }
            />
            <Route
              path="book/checkout"
              element={
                <StepGuard step="checkout">
                  <CheckoutPage />
                </StepGuard>
              }
            />
            <Route
              path="book/confirmation"
              element={
                <StepGuard step="confirmation">
                  <ConfirmationPage />
                </StepGuard>
              }
            />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </BookingProvider>
  );
}
