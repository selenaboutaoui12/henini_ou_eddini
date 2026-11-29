
import { useState, useEffect } from "react";

// Importation des pages
import Login from "./components/Login";
import Navbar from "./components/Navbar";
import DriverPage from "./components/DriverPage";
import UserPage from "./components/UserPage";
import ChatPage from "./components/ChatPage";
import ProfilePage from "./components/ProfilePage";

function App() {
  // ==========================================
  // UTILISATEUR CONNECTE
  // ==========================================

  const [role, setRole] = useState(() => {
    const savedUser = localStorage.getItem("user");

    if (!savedUser) return "";

    const user = JSON.parse(savedUser);

    return user.role === "conducteur" ? "driver" : "user";
  });

  const [page, setPage] = useState("home");

  const [userName, setUserName] = useState(() => {
    const savedUser = localStorage.getItem("user");

    if (savedUser) {
      const user = JSON.parse(savedUser);
      return `${user.firstName} ${user.lastName}`;
    }

    return "";
  });

  // ==========================================
  // TRAJETS
  // ==========================================

  const [trips, setTrips] = useState([]);

  const [acceptedTrip, setAcceptedTrip] = useState(null);

  // ==========================================
  // HISTORIQUE ET RESERVATIONS
  // ==========================================

  const [history, setHistory] = useState([]);

  const [reservations, setReservations] = useState([]);

  // ==========================================
  // MESSAGES
  // ==========================================

  const [conversations, setConversations] = useState([]);

  const [activeOtherUserId, setActiveOtherUserId] = useState("");

  const [activeOtherUserName, setActiveOtherUserName] = useState("");

  const [loadingConversations, setLoadingConversations] = useState(false);

  // Nombre de messages non lus
  const [unreadMessages, setUnreadMessages] = useState(0);

  // ==========================================
  // RECUPERER LES TRAJETS
  // ==========================================

  async function fetchTrips() {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        "http://localhost:5000/api/trips",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (response.ok) {
        setTrips(
          data.map((trip) => ({
            ...trip,
            id: trip._id,
          }))
        );
      }
    } catch (error) {
      console.error("Erreur récupération trajets :", error);
    }
  }

  useEffect(() => {
    if (role !== "") {
      fetchTrips();
    }
  }, [role]);

  // ==========================================
  // RECUPERER MES RESERVATIONS
  // ==========================================

  async function fetchReservations() {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        "http://localhost:5000/api/trips/my-reservations",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (response.ok) {
        setReservations(data);
      }
    } catch (error) {
      console.error("Erreur récupération réservations :", error);
    }
  }

  // ==========================================
  // RECUPERER LES CONVERSATIONS
  // + CALCULER LES MESSAGES NON LUS
  // ==========================================

  async function fetchConversations(silent = false) {
    if (!silent) {
      setLoadingConversations(true);
    }

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        "http://localhost:5000/api/messages/conversations",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error(data.message);
        setConversations([]);
        setUnreadMessages(0);
        return;
      }

      setConversations(data);

      const totalUnread = data.reduce((total, conversation) => {
        return total + Number(conversation.unreadCount || 0);
      }, 0);

      setUnreadMessages(totalUnread);

    } catch (error) {
      console.error("Erreur récupération conversations :", error);
    } finally {
      if (!silent) {
        setLoadingConversations(false);
      }
    }
  }

  // ==========================================
  // ACTUALISER LES NOTIFICATIONS AUTOMATIQUEMENT
  // ==========================================

  useEffect(() => {
    if (role === "") {
      return;
    }

    const interval = setInterval(() => {
      fetchConversations(true);
    }, 2000);

    return () => clearInterval(interval);
  }, [role]);

  // ==========================================
  // OUVRIR UNE CONVERSATION
  // ==========================================

  function openConversation(conversation) {
    const trip = conversation.trip;

    if (!trip) {
      alert("Trajet introuvable.");
      return;
    }

    setAcceptedTrip({
      ...trip,
      id: trip._id,
    });

    setActiveOtherUserId(
      String(conversation.otherUserId)
    );

    setActiveOtherUserName(
      conversation.otherUserName || "Utilisateur"
    );

    setPage("chat");
  }

  // ==========================================
  // CONNEXION
  // ==========================================

  function login(type, name) {
    setRole(type);
    setUserName(name);
    setPage("home");
  }

  // ==========================================
  // DECONNEXION
  // ==========================================

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setRole("");
    setUserName("");
    setPage("home");

    setAcceptedTrip(null);
    setTrips([]);
    setReservations([]);
    setHistory([]);

    setConversations([]);
    setUnreadMessages(0);

    setActiveOtherUserId("");
    setActiveOtherUserName("");
  }

  // ==========================================
  // ACCEPTER / OUVRIR UN TRAJET
  // ==========================================

  function acceptTrip(trip) {
    setAcceptedTrip(trip);

    setHistory((previousHistory) => [
      ...previousHistory,
      trip,
    ]);

    const driverId =
      typeof trip.driverId === "object"
        ? trip.driverId?._id
        : trip.driverId;

    setActiveOtherUserId(
      driverId ? String(driverId) : ""
    );

    setActiveOtherUserName(
      trip.driver || "Conducteur"
    );

    setPage("chat");
  }

  // ==========================================
  // ANNULER UNE RESERVATION
  // ==========================================

  async function cancelReservation(tripId) {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `http://localhost:5000/api/trips/${tripId}/cancel`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Erreur lors de l'annulation.");
        return;
      }

      await fetchReservations();
      await fetchTrips();
      await fetchConversations();

    } catch (error) {
      console.error(error);
      alert("Erreur de connexion au serveur.");
    }
  }

  // ==========================================
  // SI AUCUN COMPTE N'EST CONNECTE
  // ==========================================

  if (role === "") {
    return <Login onLogin={login} />;
  }

  // ==========================================
  // AFFICHER LE CHAT
  // ==========================================

  if (page === "chat" && acceptedTrip) {
    return (
      <ChatPage
        trip={acceptedTrip}
        otherUserId={activeOtherUserId}
        otherUserName={activeOtherUserName}
        goBack={() => {
          setPage("messages");
          fetchConversations();
        }}
      />
    );
  }

  return (
    <div className="app">

      {/* NAVBAR */}

      <Navbar
        role={role}

        // Pour que Publier reste actif dans la navbar
        page={page === "publish" ? "home" : page}

        setPage={(newPage) => {
          // Le bouton Publier ouvre uniquement le formulaire
          if (role === "driver" && newPage === "home") {
            setPage("publish");
          } else {
            setPage(newPage);
          }

          if (newPage === "reservations") {
            fetchReservations();
          }

          if (newPage === "messages") {
            fetchConversations();
          }
        }}

        logout={logout}
        unreadMessages={unreadMessages}
      />

      {/* ====================================== */}
      {/* CONDUCTEUR : PAGE PAR DEFAUT */}
      {/* ====================================== */}

      {role === "driver" && page === "home" && (
        <DriverPage
          trips={trips}
          setTrips={setTrips}
          userName={userName}
          view="default"
        />
      )}

      {/* ====================================== */}
      {/* CONDUCTEUR : PUBLIER */}
      {/* ====================================== */}

      {role === "driver" && page === "publish" && (
        <DriverPage
          trips={trips}
          setTrips={setTrips}
          userName={userName}
          view="publish"
        />
      )}

      {/* ====================================== */}
      {/* CONDUCTEUR : MES TRAJETS */}
      {/* ====================================== */}

      {role === "driver" && page === "trips" && (
        <DriverPage
          trips={trips}
          setTrips={setTrips}
          userName={userName}
          view="trips"
        />
      )}

      {/* ====================================== */}
      {/* PAGE PASSAGER */}
      {/* ====================================== */}

      {role === "user" && page === "home" && (
        <UserPage
          trips={trips}
          setTrips={setTrips}
          onAccept={acceptTrip}
        />
      )}

      {/* ====================================== */}
      {/* PROFIL */}
      {/* ====================================== */}

      {page === "profile" && (
        <ProfilePage
          role={role}
          userName={userName}
          trips={trips}
        />
      )}

      {/* ====================================== */}
      {/* HISTORIQUE PASSAGER */}
      {/* ====================================== */}

      {page === "history" && role === "user" && (
        <div className="page-container">

          <h1>Historique de mes trajets</h1>

          {history.length === 0 ? (
            <p className="empty-message">
              Tu n'as pas encore accepté de trajet.
            </p>
          ) : (
            history.map((trip, index) => (
              <div className="trip-item" key={index}>

                <h3>
                  {trip.departure} → {trip.destination}
                </h3>

                <p>Conducteur : {trip.driver}</p>

                <p>Date : {trip.date}</p>

                <p>Heure : {trip.time}</p>

                <span className="free-badge">
                  Gratuit
                </span>

              </div>
            ))
          )}

        </div>
      )}

      {/* ====================================== */}
      {/* MES RESERVATIONS */}
      {/* ====================================== */}

      {page === "reservations" && role === "user" && (
        <div className="page-container">

          <h1>Mes réservations</h1>

          {reservations.length === 0 ? (
            <p className="empty-message">
              Tu n'as aucune réservation pour le moment.
            </p>
          ) : (
            reservations.map((reservation) => (

              <div
                className="trip-item"
                key={reservation._id}
              >

                {reservation.tripId ? (
                  <>
                    <h3>
                      {reservation.tripId.departure}
                      {" → "}
                      {reservation.tripId.destination}
                    </h3>

                    <p>
                      Conducteur : {reservation.tripId.driver}
                    </p>

                    <p>
                      Date : {reservation.tripId.date}
                    </p>

                    <p>
                      Heure : {reservation.tripId.time}
                    </p>

                    <p>
                      Places disponibles : {reservation.tripId.places}
                    </p>
                  </>
                ) : (
                  <p>Trajet supprimé</p>
                )}

                <p>
                  Réservation effectuée le :{" "}
                  {new Date(
                    reservation.createdAt
                  ).toLocaleDateString("fr-FR")}
                </p>

                {reservation.status === "confirmée" ? (
                  <span className="free-badge">
                    Confirmée
                  </span>
                ) : (
                  <span className="cancelled-badge">
                    Annulée
                  </span>
                )}

                {reservation.status === "confirmée" &&
                  reservation.tripId && (
                    <button
                      className="cancel-reservation-button"
                      onClick={() =>
                        cancelReservation(
                          reservation.tripId._id
                        )
                      }
                    >
                      Annuler ma réservation
                    </button>
                  )}

              </div>
            ))
          )}

        </div>
      )}

      {/* ====================================== */}
      {/* MES MESSAGES */}
      {/* ====================================== */}

      {page === "messages" && (
        <div className="page-container">

          <h1>Mes messages</h1>

          {loadingConversations ? (
            <p className="empty-message">
              Chargement des conversations...
            </p>
          ) : conversations.length === 0 ? (
            <p className="empty-message">
              Aucune conversation pour le moment.
            </p>
          ) : (

            conversations.map((conversation, index) => {

              const trip = conversation.trip;

              if (!trip) return null;

              return (
                <div
                  className="trip-item"
                  key={`${trip._id}-${conversation.otherUserId}-${index}`}
                >

                  <h3>
                    {conversation.otherUserName}

                    {conversation.unreadCount > 0 && (
                      <span className="notification-badge">
                        {conversation.unreadCount}
                      </span>
                    )}
                  </h3>

                  <p>
                    {trip.departure} → {trip.destination}
                  </p>

                  <p>
                    Date : {trip.date}
                  </p>

                  <p>
                    Heure : {trip.time}
                  </p>

                  {conversation.lastMessage ? (
                    <p className="conversation-last-message">
                      Dernier message :{" "}
                      {conversation.lastMessage.content}
                    </p>
                  ) : (
                    <p className="conversation-last-message">
                      Aucun message envoyé.
                    </p>
                  )}

                  <button
                    className="primary-button"
                    onClick={() =>
                      openConversation(conversation)
                    }
                  >
                    Ouvrir la conversation
                  </button>

                </div>
              );
            })

          )}

        </div>
      )}

    </div>
  );
}

export default App;
