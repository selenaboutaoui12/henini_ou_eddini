
const Message = require("../models/Message");
const Trip = require("../models/Trip");
const User = require("../models/User");
const Reservation = require("../models/Reservation");

// ==========================================
// VERIFIER L'ACCES A UNE CONVERSATION
// ==========================================

const checkConversationAccess = async (tripId, userId) => {
  const trip = await Trip.findById(tripId);

  if (!trip) {
    return null;
  }

  if (trip.driverId.toString() === userId) {
    return {
      trip,
      isDriver: true
    };
  }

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
// 1. MES CONVERSATIONS
// ==========================================

const getConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    let conversations = [];

    // CAS CONDUCTEUR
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

          const unreadCount = await Message.countDocuments({
            tripId: trip._id,
            senderId: passenger._id,
            receiverId: userId,
            isRead: false
          });

          conversations.push({
            trip,
            otherUserId: passenger._id,
            otherUserName:
              `${passenger.firstName} ${passenger.lastName}`,
            lastMessage,
            unreadCount
          });
        }
      }
    }

    // CAS PASSAGER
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

        const unreadCount = await Message.countDocuments({
          tripId: trip._id,
          senderId: driver._id,
          receiverId: userId,
          isRead: false
        });

        conversations.push({
          trip,
          otherUserId: driver._id,
          otherUserName:
            `${driver.firstName} ${driver.lastName}`,
          lastMessage,
          unreadCount
        });
      }
    }

    // TRIER LES CONVERSATIONS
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
};

// ==========================================
// 2. AFFICHER LES MESSAGES
// + MARQUER COMME LUS
// ==========================================

const getMessages = async (req, res) => {
  try {
    const { otherUserId } = req.query;

    if (!otherUserId) {
      return res.status(400).json({
        message: "Utilisateur de la conversation manquant."
      });
    }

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

    // MARQUER LES MESSAGES RECUS COMME LUS
    await Message.updateMany(
      {
        tripId: trip._id,
        senderId: otherUserId,
        receiverId: req.user.id,
        isRead: false
      },
      {
        isRead: true
      }
    );

    // RECUPERER LES MESSAGES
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
};

// ==========================================
// 3. ENVOYER UN MESSAGE
// ==========================================

const sendMessage = async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        message: "Le message ne peut pas être vide."
      });
    }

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

    // SI LE CONDUCTEUR ENVOIE UN MESSAGE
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

    // SI LE PASSAGER ENVOIE UN MESSAGE
    else {
      receiverId = trip.driverId;
    }

    const sender = await User.findById(req.user.id);

    if (!sender) {
      return res.status(404).json({
        message: "Utilisateur introuvable."
      });
    }

    const message = await Message.create({
      tripId: trip._id,
      senderId: sender._id,
      receiverId,
      senderName: `${sender.firstName} ${sender.lastName}`,
      content: content.trim(),
      isRead: false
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
};

// ==========================================
// EXPORTER LES FONCTIONS
// ==========================================

module.exports = {
  getConversations,
  getMessages,
  sendMessage
};
