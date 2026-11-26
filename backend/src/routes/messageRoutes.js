const express = require("express");
const router = express.Router();

const Message = require("../models/Message");
const Trip = require("../models/Trip");
const User = require("../models/User");
const Reservation = require("../models/Reservation");

const authMiddleware = require("../middleware/authMiddleware");

// ==========================================
// VERIFIER L'ACCES A UNE CONVERSATION
// ==========================================

const checkConversationAccess = async (tripId, userId) => {
  const trip = await Trip.findById(tripId);

  if (!trip) {
    return null;
  }

  // Le conducteur a accès à ses propres trajets
  if (trip.driverId.toString() === userId) {
    return {
      trip,
      isDriver: true
    };
  }

  // Vérifier si le passager possède une réservation
  const reservation = await Reservation.findOne({
    tripId: trip._id,
    passengerId: userId
  });

  if (!reservation) {
    return null;
  }

  return {
    trip,
    isDriver: false
  };
};

// ==========================================
// 1. AFFICHER MES CONVERSATIONS
// ==========================================

router.get("/conversations", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    let conversations = [];

    // ======================================
    // CAS CONDUCTEUR
    // ======================================

    if (req.user.role === "conducteur") {
      const trips = await Trip.find({
        driverId: userId
      });

      for (const trip of trips) {
        const reservations = await Reservation.find({
          tripId: trip._id
        }).populate("passengerId");

        for (const reservation of reservations) {
          const passenger = reservation.passengerId;

          if (!passenger) {
            continue;
          }

          const lastMessage = await Message.findOne({
            tripId: trip._id,
            $or: [
              {
                senderId: userId,
                receiverId: passenger._id
              },
              {
                senderId: passenger._id,
                receiverId: userId
              }
            ]
          }).sort({ createdAt: -1 });

          conversations.push({
            trip,
            otherUserId: passenger._id,
            otherUserName:
              `${passenger.firstName} ${passenger.lastName}`,
            lastMessage
          });
        }
      }
    }

    // ======================================
    // CAS PASSAGER
    // ======================================

    else if (req.user.role === "passager") {
      const reservations = await Reservation.find({
        passengerId: userId
      }).populate({
        path: "tripId",
        populate: {
          path: "driverId",
          model: "User"
        }
      });

      for (const reservation of reservations) {
        const trip = reservation.tripId;

        if (!trip || !trip.driverId) {
          continue;
        }

        const driver = trip.driverId;

        const lastMessage = await Message.findOne({
          tripId: trip._id,
          $or: [
            {
              senderId: userId,
              receiverId: driver._id
            },
            {
              senderId: driver._id,
              receiverId: userId
            }
          ]
        }).sort({ createdAt: -1 });

        conversations.push({
          trip,
          otherUserId: driver._id,
          otherUserName:
            `${driver.firstName} ${driver.lastName}`,
          lastMessage
        });
      }
    }

    // Trier par date du dernier message
    conversations.sort((a, b) => {
      const dateA = a.lastMessage
        ? new Date(a.lastMessage.createdAt)
        : new Date(a.trip.createdAt);

      const dateB = b.lastMessage
        ? new Date(b.lastMessage.createdAt)
        : new Date(b.trip.createdAt);

      return dateB - dateA;
    });

    res.status(200).json(conversations);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la récupération des conversations."
    });
  }
});

// ==========================================
// 2. AFFICHER LES MESSAGES D'UNE CONVERSATION
// ==========================================

router.get("/:tripId", authMiddleware, async (req, res) => {
  try {
    const { otherUserId } = req.query;

    if (!otherUserId) {
      return res.status(400).json({
        message: "Utilisateur de la conversation manquant."
      });
    }

    // Vérifier l'accès au trajet
    const access = await checkConversationAccess(
      req.params.tripId,
      req.user.id
    );

    if (!access) {
      return res.status(403).json({
        message: "Vous n'avez pas accès à cette conversation."
      });
    }

    const trip = access.trip;

    // Vérifier que l'autre utilisateur est bien lié au trajet
    let allowed = false;

    if (access.isDriver) {
      const reservation = await Reservation.findOne({
        tripId: trip._id,
        passengerId: otherUserId
      });

      allowed = !!reservation;
    } else {
      allowed = trip.driverId.toString() === otherUserId;
    }

    if (!allowed) {
      return res.status(403).json({
        message: "Conversation non autorisée."
      });
    }

    // Récupérer uniquement les messages entre ces deux utilisateurs
    const messages = await Message.find({
      tripId: trip._id,
      $or: [
        {
          senderId: req.user.id,
          receiverId: otherUserId
        },
        {
          senderId: otherUserId,
          receiverId: req.user.id
        }
      ]
    }).sort({ createdAt: 1 });

    res.status(200).json(messages);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la récupération des messages."
    });
  }
});

// ==========================================
// 3. ENVOYER UN MESSAGE
// ==========================================

router.post("/:tripId", authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        message: "Le message ne peut pas être vide."
      });
    }

    // Vérifier l'accès à la conversation
    const access = await checkConversationAccess(
      req.params.tripId,
      req.user.id
    );

    if (!access) {
      return res.status(403).json({
        message: "Vous n'avez pas accès à cette conversation."
      });
    }

    const trip = access.trip;

    let receiverId;

    // Si c'est le conducteur qui envoie
    if (access.isDriver) {
      const reservation = await Reservation.findOne({
        tripId: trip._id,
        passengerId: req.body.receiverId
      });

      if (!reservation) {
        return res.status(403).json({
          message: "Ce passager n'est pas lié à ce trajet."
        });
      }

      receiverId = reservation.passengerId;
    }

    // Si c'est le passager qui envoie
    else {
      receiverId = trip.driverId;
    }

    // Récupérer l'expéditeur
    const sender = await User.findById(req.user.id);

    if (!sender) {
      return res.status(404).json({
        message: "Utilisateur introuvable."
      });
    }

    // Enregistrer le message dans MongoDB
    const message = await Message.create({
      tripId: trip._id,
      senderId: sender._id,
      receiverId,
      senderName: `${sender.firstName} ${sender.lastName}`,
      content: content.trim()
    });

    res.status(201).json({
      message: "Message envoyé.",
      newMessage: message
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de l'envoi du message."
    });
  }
});

module.exports = router;