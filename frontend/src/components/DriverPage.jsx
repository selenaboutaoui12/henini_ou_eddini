
import { useState, useEffect } from "react";

function DriverPage({ trips, setTrips, userName, view = "default" }) {
  const [departure, setDeparture] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [places, setPlaces] = useState("");
  const [relays, setRelays] = useState("");
  const [car, setCar] = useState("");

  const [selectedTab, setSelectedTab] = useState("all");
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState("");

  // Réservations
  const [reservations, setReservations] = useState([]);
  const [reservationsLoading, setReservationsLoading] = useState(true);
  const [reservationsError, setReservationsError] = useState("");

  // ======================================
  // RECUPERER LES RESERVATIONS
  // ======================================

  useEffect(() => {
    if (view === "publish") {
      setReservationsLoading(false);
      return;
    }

    async function fetchReservations() {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          "http://localhost:5000/api/trips/driver-reservations",
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Impossible de récupérer les réservations."
          );
        }

        setReservations(data);
      } catch (error) {
        console.error(error);
        setReservationsError(error.message);
      } finally {
        setReservationsLoading(false);
      }
    }

    fetchReservations();
  }, [view]);

  // ======================================
  // STATUT DU TRAJET
  // ======================================

  function getTripStatus(trip) {
    if (trip.status) {
      return trip.status;
    }

    const today = new Date();

    const currentDate =
      today.getFullYear() +
      "-" +
      String(today.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(today.getDate()).padStart(2, "0");

    if (trip.date < currentDate) {
      return "finished";
    }

    if (trip.date > currentDate) {
      return "upcoming";
    }

    const currentTime =
      String(today.getHours()).padStart(2, "0") +
      ":" +
      String(today.getMinutes()).padStart(2, "0");

    if (trip.time <= currentTime) {
      return "ongoing";
    }

    return "upcoming";
  }

  function getStatusText(status) {
    if (status === "finished") return "Terminé";
    if (status === "ongoing") return "En cours";

    return "À venir";
  }

  // ======================================
  // CHANGER LE STATUT DU TRAJET
  // ======================================

  async function changeTripStatus(tripId, newStatus) {
    setErrorMessage("");
    setSuccessMessage("");
    setStatusLoading(tripId);

    const token = localStorage.getItem("token");

    try {
      const response = await fetch(
        `http://localhost:5000/api/trips/${tripId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            status: newStatus
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Erreur lors du changement de statut."
        );
      }

      setTrips((previousTrips) =>
        previousTrips.map((trip) =>
          (trip.id || trip._id) === tripId
            ? {
                ...trip,
                status: data.trip.status
              }
            : trip
        )
      );

      setSuccessMessage(data.message);
    } catch (error) {
      console.error(error);
      setErrorMessage(error.message);
    } finally {
      setStatusLoading("");
    }
  }

  // ======================================
  // PUBLIER UN TRAJET
  // ======================================

  async function publishTrip(e) {
    e.preventDefault();

    setSuccessMessage("");
    setErrorMessage("");
    setLoading(true);

    const token = localStorage.getItem("token");

    const newTrip = {
      departure,
      destination,
      date,
      time,
      places: Number(places),
      relays: relays
        .split(",")
        .map((relay) => relay.trim())
        .filter((relay) => relay !== ""),
      car
    };

    try {
      const response = await fetch(
        "http://localhost:5000/api/trips",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(newTrip)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de publier le trajet."
        );
      }

      const savedTrip = {
        ...data.trip,
        id: data.trip._id,
        status: data.trip.status || "upcoming"
      };

      setTrips((previousTrips) => [
        savedTrip,
        ...previousTrips
      ]);

      // Vider le formulaire
      setDeparture("");
      setDestination("");
      setDate("");
      setTime("");
      setPlaces("");
      setRelays("");
      setCar("");

      setSuccessMessage(
        "Ton trajet a été publié avec succès !"
      );
    } catch (error) {
      console.error(error);
      setErrorMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  // ======================================
  // TRAJETS DU CONDUCTEUR
  // ======================================

  const myTrips = trips.filter(
    (trip) => trip.driver === userName
  );

  // Trajets à venir
  const upcomingTrips = myTrips.filter(
    (trip) => getTripStatus(trip) === "upcoming"
  );

  // Sur la page par défaut : trajets à venir uniquement
  // Sur Mes trajets : filtrage de tous les trajets
  const filteredTrips =
    view === "trips"
      ? myTrips.filter((trip) => {
          const status = getTripStatus(trip);

          if (selectedTab === "upcoming") {
            return status === "upcoming";
          }

          if (selectedTab === "ongoing") {
            return status === "ongoing";
          }

          if (selectedTab === "finished") {
            return status === "finished";
          }

          return true;
        })
      : upcomingTrips;

  // Nombre affiché
  const displayedTripCount =
    view === "trips"
      ? filteredTrips.length
      : upcomingTrips.length;

  // Compteurs des filtres
  const upcomingCount = myTrips.filter(
    (trip) => getTripStatus(trip) === "upcoming"
  ).length;

  const ongoingCount = myTrips.filter(
    (trip) => getTripStatus(trip) === "ongoing"
  ).length;

  const finishedCount = myTrips.filter(
    (trip) => getTripStatus(trip) === "finished"
  ).length;

  // ======================================
  // RESERVATIONS D'UN TRAJET
  // ======================================

  function getTripReservations(trip) {
    const tripId = trip.id || trip._id;

    return reservations.filter(
      (reservation) =>
        reservation.tripId &&
        (reservation.tripId._id || reservation.tripId) === tripId
    );
  }

  // ======================================
  // NOMBRE DE RESERVATIONS CONFIRMEES
  // ======================================

  function getConfirmedReservations(tripReservations) {
    return tripReservations.filter(
      (reservation) => reservation.status === "confirmée"
    );
  }

  // ======================================
  // AFFICHAGE
  // ======================================

  return (
    <div className="driver-page">

      {/* EN-TETE */}

      <div className="driver-welcome">
        <div>
          <span className="section-label">
            ESPACE CONDUCTEUR
          </span>

          <h1>Bonjour {userName} !</h1>

          <p>
            {view === "publish"
              ? "Propose un nouveau trajet gratuitement."
              : view === "trips"
              ? "Retrouve tous tes trajets."
              : "Partage ton trajet et aide quelqu'un à rejoindre sa destination."}
          </p>
        </div>

        <div className="driver-decoration">
          <span>⌁</span>
        </div>
      </div>

      {/* MESSAGE DE SUCCES */}

      {successMessage && (
        <div className="success-message">
          <span>✓</span>

          <p>{successMessage}</p>

          <button onClick={() => setSuccessMessage("")}>
            ×
          </button>
        </div>
      )}

      {/* MESSAGE D'ERREUR */}

      {errorMessage && (
        <div className="error-message">
          <p>{errorMessage}</p>

          <button onClick={() => setErrorMessage("")}>
            ×
          </button>
        </div>
      )}

      <div className={`driver-layout ${view}`}>

        {/* ====================================== */}
        {/* FORMULAIRE */}
        {/* ====================================== */}

        {view !== "trips" && (
          <section className="publish-card">

            <div className="card-heading">
              <div className="heading-icon">
                ＋
              </div>

              <div>
                <h2>Proposer un trajet</h2>

                <p>
                  Remplis les informations de ton déplacement.
                </p>
              </div>
            </div>

            <form onSubmit={publishTrip} className="publish-form">

              {/* ITINERAIRE */}

              <div className="form-section">
                <h3>Itinéraire</h3>

                <div className="form-field">
                  <label>Lieu de départ</label>

                  <input
                    type="text"
                    placeholder="Ex : IFAG Alger"
                    value={departure}
                    onChange={(e) => setDeparture(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Destination</label>

                  <input
                    type="text"
                    placeholder="Ex : Alger Centre"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Points relais</label>

                  <input
                    type="text"
                    placeholder="Ben Aknoun, El Biar..."
                    value={relays}
                    onChange={(e) => setRelays(e.target.value)}
                  />

                  <small>
                    Tu peux ajouter plusieurs points séparés par des virgules.
                  </small>
                </div>
              </div>

              {/* DATE ET HEURE */}

              <div className="form-section">
                <h3>Date et heure</h3>

                <div className="driver-form-row">
                  <div className="form-field">
                    <label>Date du trajet</label>

                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      min={new Date().toLocaleDateString("en-CA")}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label>Heure de départ</label>

                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* VEHICULE */}

              <div className="form-section">
                <h3>Informations du véhicule</h3>

                <div className="form-field">
                  <label>Voiture</label>

                  <input
                    type="text"
                    placeholder="Ex : Renault Clio"
                    value={car}
                    onChange={(e) => setCar(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label>Places disponibles</label>

                  <input
                    type="number"
                    min="1"
                    max="8"
                    placeholder="Nombre de places"
                    value={places}
                    onChange={(e) => setPlaces(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* GRATUIT */}

              <div className="free-notice">
                <span className="free-notice-icon">
                  ♡
                </span>

                <div>
                  <strong>Un trajet gratuit</strong>

                  <p>
                    Aucun paiement n'est demandé aux passagers.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                className="publish-button"
                disabled={loading}
              >
                {loading
                  ? "Publication en cours..."
                  : "Publier mon trajet"}
              </button>

            </form>
          </section>
        )}

        {/* ====================================== */}
        {/* MES TRAJETS */}
        {/* ====================================== */}

        {view !== "publish" && (
          <section className="published-trips-section">

            <div className="published-heading">
              <h2>
                {view === "trips"
                  ? "Mes trajets"
                  : "Mes trajets à venir"}
              </h2>

              <span className="trip-number">
                {displayedTripCount}
              </span>
            </div>

            <p className="published-subtitle">
              {view === "trips"
                ? "Retrouve tous les trajets que tu as partagés."
                : "Retrouve les trajets que tu as prévus."}
            </p>

            {/* FILTRES UNIQUEMENT SUR MES TRAJETS */}

            {view === "trips" && (
              <div className="trip-tabs">

                <button
                  className={
                    selectedTab === "all"
                      ? "trip-tab active"
                      : "trip-tab"
                  }
                  onClick={() => setSelectedTab("all")}
                >
                  Tous ({myTrips.length})
                </button>

                <button
                  className={
                    selectedTab === "upcoming"
                      ? "trip-tab active"
                      : "trip-tab"
                  }
                  onClick={() => setSelectedTab("upcoming")}
                >
                  À venir ({upcomingCount})
                </button>

                <button
                  className={
                    selectedTab === "ongoing"
                      ? "trip-tab active"
                      : "trip-tab"
                  }
                  onClick={() => setSelectedTab("ongoing")}
                >
                  En cours ({ongoingCount})
                </button>

                <button
                  className={
                    selectedTab === "finished"
                      ? "trip-tab active"
                      : "trip-tab"
                  }
                  onClick={() => setSelectedTab("finished")}
                >
                  Terminés ({finishedCount})
                </button>

              </div>
            )}

            {/* AUCUN TRAJET */}

            {filteredTrips.length === 0 ? (

              <div className="driver-empty-card">
                <div className="empty-decoration">
                  ⌁
                </div>

                <h3>
                  {view !== "trips"
                    ? "Aucun trajet à venir"
                    : selectedTab === "finished"
                    ? "Aucun trajet terminé"
                    : selectedTab === "ongoing"
                    ? "Aucun trajet en cours"
                    : selectedTab === "upcoming"
                    ? "Aucun trajet à venir"
                    : "Aucun trajet publié"}
                </h3>

                <p>
                  {view !== "trips"
                    ? "Tes prochains trajets apparaîtront ici après leur publication."
                    : selectedTab === "all"
                    ? "Tes trajets apparaîtront ici après leur publication."
                    : "Tu retrouveras tes trajets ici lorsqu'ils correspondront à cette catégorie."}
                </p>
              </div>

            ) : (

              filteredTrips.map((trip) => {
                const tripId = trip.id || trip._id;
                const status = getTripStatus(trip);

                const tripReservations = getTripReservations(trip);
                const confirmedReservations =
                  getConfirmedReservations(tripReservations);

                const confirmedCount = confirmedReservations.length;
                const remainingPlaces = Number(trip.places) || 0;
                const totalPlaces = confirmedCount + remainingPlaces;

                const percentage =
                  totalPlaces > 0
                    ? (confirmedCount / totalPlaces) * 100
                    : 0;

                return (
                  <div
                    className="published-trip-card"
                    key={tripId}
                  >

                    {/* EN-TETE */}

                    <div className="published-trip-top">

                      <span className="published-free-badge">
                        Trajet gratuit
                      </span>

                      <span className={`trip-status ${status}`}>
                        {getStatusText(status)}
                      </span>

                    </div>

                    {/* BOUTONS DE STATUT */}

                    {status === "upcoming" && (
                      <button
                        className="start-trip-button"
                        disabled={statusLoading === tripId}
                        onClick={() =>
                          changeTripStatus(tripId, "ongoing")
                        }
                      >
                        {statusLoading === tripId
                          ? "Démarrage..."
                          : "Démarrer le trajet"}
                      </button>
                    )}

                    {status === "ongoing" && (
                      <button
                        className="finish-trip-button"
                        disabled={statusLoading === tripId}
                        onClick={() =>
                          changeTripStatus(tripId, "finished")
                        }
                      >
                        {statusLoading === tripId
                          ? "Terminaison..."
                          : "Terminer le trajet"}
                      </button>
                    )}

                    {/* ITINERAIRE */}

                    <div className="published-route">

                      <div className="published-route-point">
                        <span className="published-dot"></span>

                        <div>
                          <small>Départ</small>
                          <strong>{trip.departure}</strong>
                        </div>
                      </div>

                      <div className="published-route-point">
                        <span className="published-dot destination-dot"></span>

                        <div>
                          <small>Destination</small>
                          <strong>{trip.destination}</strong>
                        </div>
                      </div>

                    </div>

                    {/* DETAILS */}

                    <div className="published-trip-details">
                      <span>◷ {trip.date}</span>
                      <span>◴ {trip.time}</span>
                    </div>

                    <div className="published-car">
                      Voiture : {trip.car || "Non précisée"}
                    </div>

                    {/* POINTS RELAIS */}

                    {trip.relays && trip.relays.length > 0 && (
                      <div className="published-relays">
                        <small>Points relais</small>

                        <div>
                          {trip.relays.map((relay, index) => (
                            <span
                              className="relay-chip"
                              key={index}
                            >
                              {relay}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* RESERVATIONS */}

                    <div className="trip-reservations">

                      <div className="trip-reservations-heading">
                        <h3>Passagers réservés</h3>

                        <span className="reservation-count">
                          {confirmedCount} / {totalPlaces}
                        </span>
                      </div>

                      {/* BARRE DE PROGRESSION */}

                      <div className="reservation-progress-container">

                        <div className="reservation-progress-bar">
                          <div
                            className="reservation-progress-fill"
                            style={{
                              width: `${percentage}%`
                            }}
                          ></div>
                        </div>

                        <p>
                          {confirmedCount} passager
                          {confirmedCount > 1 ? "s" : ""} réservé
                          {confirmedCount > 1 ? "s" : ""}
                          {" · "}
                          {remainingPlaces} place
                          {remainingPlaces > 1 ? "s" : ""} restante
                          {remainingPlaces > 1 ? "s" : ""}
                        </p>

                      </div>

                      {/* LISTE DES PASSAGERS */}

                      {reservationsLoading ? (

                        <p className="reservations-info">
                          Chargement des réservations...
                        </p>

                      ) : reservationsError ? (

                        <p className="reservations-info">
                          {reservationsError}
                        </p>

                      ) : confirmedCount === 0 ? (

                        <p className="reservations-info">
                          Aucun passager n'a encore réservé ce trajet.
                        </p>

                      ) : (

                        <div className="passenger-list">

                          {confirmedReservations.map((reservation) => (

                            <div
                              className="passenger-reservation"
                              key={reservation._id}
                            >

                              <div className="passenger-details">
                                <strong>
                                  {reservation.passengerName}
                                </strong>

                                <span>
                                  Réservation confirmée
                                </span>
                              </div>

                            </div>

                          ))}

                        </div>

                      )}

                    </div>

                  </div>
                );
              })

            )}

          </section>
        )}

      </div>

    </div>
  );
}

export default DriverPage;
