
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  getAllTrips,
  createTrip,
  reserveTrip,
  cancelReservation,
  getMyReservations,
  getDriverReservations,
  updateTripStatus
} = require("../controllers/tripController");

// AFFICHER TOUS LES TRAJETS
router.get("/", authMiddleware, getAllTrips);

// PUBLIER UN TRAJET
router.post("/", authMiddleware, createTrip);

// MES RESERVATIONS (PASSAGER)
router.get("/my-reservations", authMiddleware, getMyReservations);

// RESERVATIONS DU CONDUCTEUR
router.get("/driver-reservations", authMiddleware, getDriverReservations);

// RESERVER UN TRAJET
router.post("/:id/reserve", authMiddleware, reserveTrip);

// ANNULER UNE RESERVATION
router.post("/:id/cancel", authMiddleware, cancelReservation);

// MODIFIER LE STATUT
router.patch("/:id/status", authMiddleware, updateTripStatus);

module.exports = router;
