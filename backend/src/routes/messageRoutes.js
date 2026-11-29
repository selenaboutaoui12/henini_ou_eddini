
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  getConversations,
  getMessages,
  sendMessage
} = require("../controllers/messageController");

// MES CONVERSATIONS
router.get("/conversations", authMiddleware, getConversations);

// AFFICHER LES MESSAGES
router.get("/:tripId", authMiddleware, getMessages);

// ENVOYER UN MESSAGE
router.post("/:tripId", authMiddleware, sendMessage);

module.exports = router;
