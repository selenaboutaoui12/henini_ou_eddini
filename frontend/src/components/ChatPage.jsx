import { useState, useEffect, useRef } from "react";
import API_URL from "../api";

function ChatPage({ trip, goBack, otherUserId, otherUserName }) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const conversationRef = useRef(null);

  // Récupérer l'utilisateur connecté
  const token = localStorage.getItem("token");

  const storedUser = JSON.parse(
    localStorage.getItem("user") || "{}"
  );

  const currentUserId = storedUser._id || storedUser.id;

  const role = storedUser.role;

  // Récupérer l'ID du conducteur
  const driverId =
    typeof trip?.driverId === "object"
      ? trip?.driverId?._id
      : trip?.driverId;

  // Déterminer le destinataire
  const receiverId =
    role === "conducteur"
      ? otherUserId
      : driverId;

  // Déterminer le nom de l'autre utilisateur
  const chatName =
    otherUserName ||
    trip?.driver ||
    "Conversation";

  // ==========================================
  // RECUPERER LES MESSAGES
  // ==========================================

  async function fetchMessages() {
    if (!trip?._id || !receiverId || !token) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/api/messages/${trip._id}?otherUserId=${receiverId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Impossible de récupérer les messages.");
      }

      const data = await response.json();

      setMessages(data);
      setError("");

    } catch (error) {
      console.error(error);
      setError("Erreur lors du chargement des messages.");
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // CHARGEMENT + ACTUALISATION AUTOMATIQUE
  // ==========================================

  useEffect(() => {
    fetchMessages();

    const interval = setInterval(() => {
      fetchMessages();
    }, 2000);

    return () => clearInterval(interval);
  }, [trip?._id, receiverId, token]);

  // ==========================================
  // SCROLL AUTOMATIQUE
  // ==========================================

  useEffect(() => {
    if (conversationRef.current) {
      conversationRef.current.scrollTop =
        conversationRef.current.scrollHeight;
    }
  }, [messages]);

  // ==========================================
  // ENVOYER UN MESSAGE
  // ==========================================

  async function sendMessage(e) {
    e.preventDefault();

    if (!message.trim() || sending) {
      return;
    }

    if (!receiverId) {
      setError("Impossible de trouver le destinataire.");
      return;
    }

    const messageContent = message.trim();

    setSending(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/messages/${trip._id}`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            content: messageContent,
            receiverId,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Erreur lors de l'envoi."
        );
      }

      // Ajouter le message envoyé à l'affichage
      setMessages((previousMessages) => [
        ...previousMessages,
        data.newMessage,
      ]);

      setMessage("");

    } catch (error) {
      console.error(error);
      setError(error.message || "Message non envoyé.");
    } finally {
      setSending(false);
    }
  }

  // ==========================================
  // VERIFIER SI LE MESSAGE EST LE MIEN
  // ==========================================

  function isMyMessage(msg) {
    return String(msg.senderId) === String(currentUserId);
  }

  // ==========================================
  // FORMATTER L'HEURE
  // ==========================================

  function formatTime(date) {
    return new Date(date).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  // ==========================================
  // AFFICHAGE
  // ==========================================

  if (!trip) {
    return (
      <div className="chat-page">
        <p>Aucun trajet sélectionné.</p>

        <button onClick={goBack} type="button">
          Retour
        </button>
      </div>
    );
  }

  return (
    <div className="chat-page">

      {/* EN-TETE */}

      <div className="chat-header">

        <button
          className="chat-back-button"
          onClick={goBack}
          type="button"
        >
          ←
        </button>

        <div className="chat-avatar">
          {chatName.charAt(0).toUpperCase()}
        </div>

        <div className="chat-header-info">
          <h2>{chatName}</h2>

          <span>
            {role === "conducteur"
              ? "Conversation avec ton passager"
              : "Conversation avec ton conducteur"}
          </span>
        </div>

      </div>

      {/* RESUME DU TRAJET */}

      <div className="chat-trip-card">

        <div className="chat-trip-title">
          <span>Informations du trajet</span>

          <span className="chat-free-badge">
            Gratuit
          </span>
        </div>

        <div className="chat-route-summary">

          <div>
            <small>Départ</small>
            <strong>{trip.departure}</strong>
          </div>

          <span className="chat-route-arrow">
            →
          </span>

          <div>
            <small>Destination</small>
            <strong>{trip.destination}</strong>
          </div>

        </div>

        <div className="chat-trip-details">
          <span>◷ {trip.date}</span>
          <span>◴ {trip.time}</span>
        </div>

      </div>

      {/* CONVERSATION */}

      <div
        className="chat-conversation"
        ref={conversationRef}
      >

        <div className="chat-date-separator">
          <span>Conversation</span>
        </div>

        {loading && (
          <p className="chat-loading">
            Chargement des messages...
          </p>
        )}

        {!loading && messages.length === 0 && (
          <p className="chat-loading">
            Aucun message pour le moment.
            Envoie le premier message !
          </p>
        )}

        {messages.map((msg) => {

          const mine = isMyMessage(msg);

          return (
            <div
              key={msg._id}
              className={`chat-message-row ${
                mine
                  ? "my-message-row"
                  : "driver-message-row"
              }`}
            >

              {!mine && (
                <div className="chat-small-avatar">
                  {chatName.charAt(0).toUpperCase()}
                </div>
              )}

              <div
                className={`chat-bubble ${
                  mine
                    ? "my-bubble"
                    : "driver-bubble"
                }`}
              >

                <p>{msg.content}</p>

                <small className="chat-message-time">
                  {formatTime(msg.createdAt)}
                </small>

              </div>

            </div>
          );
        })}

      </div>

      {/* ERREUR */}

      {error && (
        <p className="chat-error">
          {error}
        </p>
      )}

      {/* FORMULAIRE D'ENVOI */}

      <form
        className="chat-form"
        onSubmit={sendMessage}
      >

        <input
          type="text"
          placeholder="Écrire un message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={sending}
        />

        <button
          type="submit"
          className="chat-send-button"
          disabled={!message.trim() || sending}
        >
          {sending ? "Envoi..." : "Envoyer"}

          {!sending && <span>➤</span>}
        </button>

      </form>

    </div>
  );
}

export default ChatPage;