import { useNavigate } from 'react-router-dom';
import { BookingPage } from '../components/BookingPage';
import { FareSelector, type FareOption } from '../components/FareSelector';
import { FlightSummary } from '../components/FlightInfo';
import { selectedFlights, STEP_PATHS } from '../domain/booking';
import { FARES, type FareFamily } from '../domain/fares';
import { farePerPassenger, TAXES_PER_PASSENGER_SEGMENT_CENTS } from '../domain/pricing';
import { useBooking } from '../state/BookingContext';

export function FarePage() {
  const { state, dispatch } = useBooking();
  const navigate = useNavigate();
  const flights = selectedFlights(state);

  const options: FareOption[] = FARES.map((fare) => ({
    fare,
    pricePerPassengerCents: farePerPassenger(flights, fare.id) + TAXES_PER_PASSENGER_SEGMENT_CENTS * flights.length,
  }));

  function choose(fare: FareFamily) {
    // Stage 3 interaction point: fare selected.
    dispatch({ type: 'fareSelected', fare });
    navigate(STEP_PATHS.extras);
  }

  return (
    <BookingPage
      step="fare"
      title="Choose your fare"
      intro={
        <p>
          Prices are per passenger and cover every flight in this booking, including taxes. The same fare applies to all
          flights.
        </p>
      }
    >
      <div className="selected-flights">
        {state.outbound && <FlightSummary flight={state.outbound} label="Outbound" />}
        {state.inbound && <FlightSummary flight={state.inbound} label="Return" />}
      </div>
      <FareSelector options={options} selected={state.fare} onSelect={choose} layout="cards" />
    </BookingPage>
  );
}
