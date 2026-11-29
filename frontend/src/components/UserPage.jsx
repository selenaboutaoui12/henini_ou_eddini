
import { useState, useRef } from "react";
import API_URL from "../api";

function UserPage({ trips, setTrips, onAccept }) {
  const [departure, setDeparture] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);

  const [reservationError, setReservationError] = useState("");
  const [reservationLoading, setReservationLoading] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState("");

  const touchStart = useRef(0);
  const isAnimating = useRef(false);

  // Filtrer les trajets disponibles
  const filteredTrips = trips.filter((trip) => {
    const relays = trip.relays || [];

    const matchDeparture =
      departure === "" ||
      trip.departure.toLowerCase().includes(departure.toLowerCase()) ||
      relays.some((relay) =>
        relay.toLowerCase().includes(departure.toLowerCase())
      );

    const matchDestination =
      destination === "" ||
      trip.destination.toLowerCase().includes(destination.toLowerCase());

    const matchDate = date === "" || trip.date === date;

    return matchDeparture && matchDestination && matchDate && trip.places > 0;
  });

  const currentTrip = filteredTrips[currentIndex];

  // Animation puis passage au trajet suivant
  function animateCard(direction, callback) {
    if (isAnimating.current) return;

    isAnimating.current = true;
    setSwipeDirection(direction);

    setTimeout(() => {
      setSwipeDirection("");
      setCurrentIndex((previous) => previous + 1);
      isAnimating.current = false;

      if (callback) {
        callback();
      }
    }, 450);
  }

  // Refuser le trajet
  function refuseTrip() {
    if (!currentTrip || isAnimating.current || reservationLoading) return;

    setReservationError("");

    animateCard("left");
  }

  // Accepter et réserver le trajet
  async function acceptTrip() {
    if (!currentTrip || reservationLoading || isAnimating.current) return;

    setReservationError("");
    setReservationLoading(true);

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/trips/${currentTrip.id}/reserve`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setReservationError(
          data.message || "La réservation a échoué."
        );
        return;
      }

      // Mettre à jour les places dans la liste des trajets
      setTrips((previousTrips) =>
        previousTrips.map((trip) =>
          trip.id === currentTrip.id
            ? { ...trip, places: data.trip.places }
            : trip
        )
      );

      // Animation vers la droite puis ouverture du chat
      animateCard("right", () => {
        onAccept({
          ...currentTrip,
          places: data.trip.places
        });
      });

    } catch (error) {
      console.error(error);

      setReservationError(
        "Impossible de contacter le serveur. Vérifie ta connexion."
      );
    } finally {
      setReservationLoading(false);
    }
  }

  // Recherche
  function search(e) {
    e.preventDefault();
    setReservationError("");
    setCurrentIndex(0);
    setSwipeDirection("");
    isAnimating.current = false;
  }

  // Swipe manuel
  function handleTouchStart(e) {
    touchStart.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e) {
    if (isAnimating.current || reservationLoading) return;

    const touchEnd = e.changedTouches[0].clientX;
    const difference = touchEnd - touchStart.current;

    if (difference > 80) {
      acceptTrip();
    } else if (difference < -80) {
      refuseTrip();
    }
  }

  return (
    <div className="user-page">

      {/* En-tête */}
      <div className="user-welcome">
        <div>
          <span className="section-label">HENINI OU EDDINI</span>

          <h1>Rechercher un trajet</h1>

          <p>
            Trouve quelqu'un qui va dans la même direction.
          </p>
        </div>

        <div className="welcome-decoration">
          <span>⌖</span>
        </div>
      </div>

      {/* Formulaire de recherche */}
      <div className="user-search-card">

        <h2>Où veux-tu aller ?</h2>

        <form onSubmit={search} className="ride-search-form">

          <div className="search-field">
            <label>Départ</label>

            <input
              type="text"
              placeholder="Ville ou lieu de départ"
              value={departure}
              onChange={(e) => {
                setDeparture(e.target.value);
                setCurrentIndex(0);
                setReservationError("");
              }}
            />
          </div>

          <div className="search-field">
            <label>Destination</label>

            <input
              type="text"
              placeholder="Où souhaites-tu aller ?"
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value);
                setCurrentIndex(0);
                setReservationError("");
              }}
            />
          </div>

          <div className="search-field date-field">
            <label>Date du trajet</label>

            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setCurrentIndex(0);
                setReservationError("");
              }}
            />
          </div>

          <button type="submit" className="search-submit">
            Rechercher les trajets
          </button>

        </form>
      </div>

      {/* Résultats */}
      <div className="results-heading">
        <div>
          <h2>Trajets disponibles</h2>

          <p>
            Découvre les personnes qui proposent un trajet.
          </p>
        </div>

        <span className="results-count">
          {filteredTrips.length} trajet(s)
        </span>
      </div>

      {/* Message d'erreur */}
      {reservationError && (
        <div className="reservation-error">
          {reservationError}
        </div>
      )}

      {/* Carte du trajet */}
      {currentTrip ? (

        <div className="ride-card-container">

          <div
            className={`ride-discovery-card ${
              swipeDirection ? `swipe-${swipeDirection}` : ""
            }`}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >

            {/* Profil conducteur */}
            <div className="ride-driver-header">

              <div className="driver-avatar">
                {currentTrip.driver.charAt(0).toUpperCase()}
              </div>

              <div className="driver-name">
                <h3>{currentTrip.driver}</h3>

                <span>Conducteur</span>
              </div>

              <span className="free-tag">
                Gratuit
              </span>

            </div>

            {/* Itinéraire */}
            <div className="ride-route">

              <div className="route-point">
                <span className="route-dot start-dot"></span>

                <div>
                  <small>Départ</small>
                  <h3>{currentTrip.departure}</h3>
                </div>
              </div>

              <div className="route-line"></div>

              <div className="route-point">
                <span className="route-dot end-dot"></span>

                <div>
                  <small>Destination</small>
                  <h3>{currentTrip.destination}</h3>
                </div>
              </div>

            </div>

            {/* Informations */}
            <div className="ride-information">

              <div className="information-item">
                <span className="information-icon">◷</span>

                <div>
                  <small>Date</small>
                  <p>{currentTrip.date}</p>
                </div>
              </div>

              <div className="information-item">
                <span className="information-icon">◴</span>

                <div>
                  <small>Heure</small>
                  <p>{currentTrip.time}</p>
                </div>
              </div>

              <div className="information-item">
                <span className="information-icon">⌑</span>

                <div>
                  <small>Voiture</small>
                  <p>{currentTrip.car || "Non précisée"}</p>
                </div>
              </div>

              <div className="information-item">
                <span className="information-icon">♧</span>

                <div>
                  <small>Places disponibles</small>
                  <p>{currentTrip.places} place(s)</p>
                </div>
              </div>

            </div>

            {/* Points relais */}
            <div className="ride-relays">

              <h4>Points relais</h4>

              {currentTrip.relays && currentTrip.relays.length > 0 ? (

                <div className="relay-list">
                  {currentTrip.relays.map((relay, index) => (
                    <span className="relay-chip" key={index}>
                      {relay}
                    </span>
                  ))}
                </div>

              ) : (

                <p className="no-relays">
                  Aucun point relais proposé.
                </p>

              )}

            </div>

            {/* Boutons */}
            <div className="ride-actions">

              <button
                className="reject-ride"
                onClick={refuseTrip}
                type="button"
                disabled={reservationLoading || !!swipeDirection}
              >
                <span>×</span>
                Refuser
              </button>

              <button
                className="accept-ride"
                onClick={acceptTrip}
                type="button"
                disabled={reservationLoading || !!swipeDirection}
              >
                <span>♥</span>

                {reservationLoading
                  ? "Réservation..."
                  : "Accepter"}
              </button>

            </div>

            <p className="swipe-help">
              Tu peux aussi glisser la carte vers la gauche ou la droite.
            </p>

          </div>

          <div className="card-progress">
            Trajet {currentIndex + 1} sur {filteredTrips.length}
          </div>

        </div>

      ) : (

        <div className="no-rides-card">

          <div className="no-rides-icon">⌕</div>

          <h2>Oups ! Aucun trajet trouvé</h2>

          <p>
            Il n'y a pas de trajet correspondant à ta recherche.
            Essaie une autre destination ou une autre date.
          </p>

          <button
            className="reset-search"
            onClick={() => {
              setDeparture("");
              setDestination("");
              setDate("");
              setCurrentIndex(0);
              setReservationError("");
            }}
          >
            Réinitialiser la recherche
          </button>

        </div>

      )}

    </div>
  );
}

export default UserPage;
