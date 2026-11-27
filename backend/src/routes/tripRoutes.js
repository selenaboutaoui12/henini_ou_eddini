
const express = require("express");
const router = express.Router();

const Trip = require("../models/Trip");
const User = require("../models/User");
const Reservation = require("../models/Reservation");

const authMiddleware = require("../middleware/authMiddleware");

// ==========================================
// 1. AFFICHER TOUS LES TRAJETS
// ==========================================

router.get("/", authMiddleware, async (req, res) => {
  try {
    const trips = await Trip.find().sort({ createdAt: -1 });

    res.status(200).json(trips);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la récupération des trajets."
    });
  }
});

// ==========================================
// 2. PUBLIER UN TRAJET
// ==========================================

router.post("/", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "conducteur") {
      return res.status(403).json({
        message: "Seuls les conducteurs peuvent publier un trajet."
      });
    }

    const {
      departure,
      destination,
      date,
      time,
      places,
      relays,
      car
    } = req.body;

    if (!departure || !destination || !date || !time || !places) {
      return res.status(400).json({
        message: "Veuillez remplir tous les champs obligatoires."
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Utilisateur introuvable."
      });
    }

    const trip = await Trip.create({
      driver: `${user.firstName} ${user.lastName}`,
      driverId: user._id,
      departure,
      destination,
      date,
      time,
      places: Number(places),
      relays: relays || [],
      car: car || "",
      status: "upcoming"
    });

    res.status(201).json({
      message: "Trajet publié avec succès.",
      trip
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la publication du trajet."
    });
  }
});

// ==========================================
// 3. RESERVER UN TRAJET
// ==========================================

router.post("/:id/reserve", authMiddleware, async (req, res) => {
  let placeDecremented = false;

  try {
    // Vérifier le rôle
    if (req.user.role !== "passager") {
      return res.status(403).json({
        message: "Seuls les passagers peuvent réserver."
      });
    }

    // Vérifier l'existence du trajet
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({
        message: "Trajet introuvable."
      });
    }

    // Bloquer les trajets démarrés ou terminés
    if (trip.status !== "upcoming") {
      return res.status(400).json({
        message: "Ce trajet n'est plus disponible pour les réservations."
      });
    }

    // Empêcher de réserver son propre trajet
    if (trip.driverId.toString() === req.user.id) {
      return res.status(403).json({
        message: "Vous ne pouvez pas réserver votre propre trajet."
      });
    }

    // Vérifier si une réservation existe déjà
    const existingReservation = await Reservation.findOne({
      tripId: trip._id,
      passengerId: req.user.id
    });

    // Bloquer uniquement si réservation déjà confirmée
    if (
      existingReservation &&
      existingReservation.status === "confirmée"
    ) {
      return res.status(400).json({
        message: "Vous avez déjà réservé ce trajet."
      });
    }

    // Retirer une place uniquement si le trajet
    // est encore à venir et possède des places
    const updatedTrip = await Trip.findOneAndUpdate(
      {
        _id: trip._id,
        status: "upcoming",
        places: { $gt: 0 }
      },
      {
        $inc: { places: -1 }
      },
      {
        new: true
      }
    );

    if (!updatedTrip) {
      return res.status(400).json({
        message: "Ce trajet n'est plus disponible ou il n'y a plus de places."
      });
    }

    placeDecremented = true;

    // Récupérer le passager
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Utilisateur introuvable."
      });
    }

    let reservation;

    // Réactiver une ancienne réservation annulée
    if (existingReservation) {
      existingReservation.status = "confirmée";
      existingReservation.passengerName =
        `${user.firstName} ${user.lastName}`;

      await existingReservation.save();

      reservation = existingReservation;
    } else {
      // Créer une nouvelle réservation
      reservation = await Reservation.create({
        tripId: trip._id,
        passengerId: user._id,
        passengerName: `${user.firstName} ${user.lastName}`
      });
    }

    // La réservation a réussi
    placeDecremented = false;

    res.status(201).json({
      message: "Réservation effectuée avec succès.",
      reservation,
      trip: updatedTrip
    });

  } catch (error) {
    console.error(error);

    // Restaurer la place en cas d'erreur
    if (placeDecremented) {
      try {
        await Trip.findByIdAndUpdate(req.params.id, {
          $inc: { places: 1 }
        });
      } catch (restoreError) {
        console.error(
          "Erreur lors de la restauration de la place :",
          restoreError
        );
      }
    }

    if (error.code === 11000) {
      return res.status(400).json({
        message: "Vous avez déjà réservé ce trajet."
      });
    }

    res.status(500).json({
      message: "Erreur lors de la réservation."
    });
  }
});

// ==========================================
// 4. ANNULER UNE RESERVATION
// ==========================================

router.post("/:id/cancel", authMiddleware, async (req, res) => {
  try {
    // Vérifier le rôle
    if (req.user.role !== "passager") {
      return res.status(403).json({
        message: "Seuls les passagers peuvent annuler une réservation."
      });
    }

    // Vérifier le trajet
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({
        message: "Trajet introuvable."
      });
    }

    // Bloquer l'annulation après le départ
    if (trip.status !== "upcoming") {
      return res.status(400).json({
        message: "Vous ne pouvez plus annuler cette réservation car le trajet a démarré."
      });
    }

    // Chercher la réservation confirmée
    const reservation = await Reservation.findOne({
      tripId: req.params.id,
      passengerId: req.user.id,
      status: "confirmée"
    });

    if (!reservation) {
      return res.status(404).json({
        message: "Aucune réservation confirmée trouvée."
      });
    }

    // Annuler la réservation
    reservation.status = "annulée";
    await reservation.save();

    // Remettre une place
    const updatedTrip = await Trip.findByIdAndUpdate(
      req.params.id,
      {
        $inc: { places: 1 }
      },
      {
        new: true
      }
    );

    res.status(200).json({
      message: "Réservation annulée avec succès.",
      reservation,
      trip: updatedTrip
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de l'annulation de la réservation."
    });
  }
});

// ==========================================
// 5. AFFICHER MES RESERVATIONS (PASSAGER)
// ==========================================

router.get("/my-reservations", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "passager") {
      return res.status(403).json({
        message: "Accès réservé aux passagers."
      });
    }

    const reservations = await Reservation.find({
      passengerId: req.user.id
    })
      .populate("tripId")
      .sort({ createdAt: -1 });

    res.status(200).json(reservations);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la récupération de vos réservations."
    });
  }
});

// ==========================================
// 6. AFFICHER LES RESERVATIONS DU CONDUCTEUR
// ==========================================

router.get("/driver-reservations", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "conducteur") {
      return res.status(403).json({
        message: "Accès réservé aux conducteurs."
      });
    }

    // Récupérer les trajets du conducteur
    const trips = await Trip.find({
      driverId: req.user.id
    });

    const tripIds = trips.map((trip) => trip._id);

    // Récupérer les réservations liées à ses trajets
    const reservations = await Reservation.find({
      tripId: { $in: tripIds }
    })
      .populate("tripId")
      .sort({ createdAt: -1 });

    res.status(200).json(reservations);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la récupération des réservations."
    });
  }
});

// ==========================================
// 7. CHANGER LE STATUT DU TRAJET
// ==========================================

router.patch("/:id/status", authMiddleware, async (req, res) => {
  try {
    // Vérifier le rôle
    if (req.user.role !== "conducteur") {
      return res.status(403).json({
        message: "Seuls les conducteurs peuvent modifier le statut."
      });
    }

    const { status } = req.body;

    // Vérifier le statut demandé
    if (!["ongoing", "finished"].includes(status)) {
      return res.status(400).json({
        message: "Statut invalide."
      });
    }

    // Chercher le trajet
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({
        message: "Trajet introuvable."
      });
    }

    // Vérifier que le conducteur est propriétaire
    if (trip.driverId.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Vous ne pouvez pas modifier ce trajet."
      });
    }

    // Démarrer uniquement un trajet à venir
    if (status === "ongoing" && trip.status !== "upcoming") {
      return res.status(400).json({
        message: "Ce trajet ne peut pas être démarré."
      });
    }

    // Terminer uniquement un trajet en cours
    if (status === "finished" && trip.status !== "ongoing") {
      return res.status(400).json({
        message: "Ce trajet doit d'abord être démarré."
      });
    }

    // Changer le statut
    trip.status = status;

    await trip.save();

    res.status(200).json({
      message:
        status === "ongoing"
          ? "Le trajet a démarré."
          : "Le trajet est terminé.",
      trip
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors du changement de statut."
    });
  }
});

module.exports = router;
