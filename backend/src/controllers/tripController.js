
const Trip = require("../models/Trip");
const User = require("../models/User");
const Reservation = require("../models/Reservation");

// ==========================================
// 1. AFFICHER TOUS LES TRAJETS
// ==========================================

const getAllTrips = async (req, res) => {
  try {
    const trips = await Trip.find().sort({ createdAt: -1 });

    res.status(200).json(trips);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Erreur lors de la récupération des trajets."
    });
  }
};

// ==========================================
// 2. PUBLIER UN TRAJET
// ==========================================

const createTrip = async (req, res) => {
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
};

// ==========================================
// 3. RESERVER UN TRAJET
// ==========================================

const reserveTrip = async (req, res) => {
  let placeDecremented = false;

  try {
    // VERIFIER LE ROLE
    if (req.user.role !== "passager") {
      return res.status(403).json({
        message: "Seuls les passagers peuvent réserver."
      });
    }

    // VERIFIER LE TRAJET
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({
        message: "Trajet introuvable."
      });
    }

    // VERIFIER LE STATUT
    if (trip.status !== "upcoming") {
      return res.status(400).json({
        message: "Ce trajet n'est plus disponible pour les réservations."
      });
    }

    // EMPECHER DE RESERVER SON PROPRE TRAJET
    if (trip.driverId.toString() === req.user.id) {
      return res.status(403).json({
        message: "Vous ne pouvez pas réserver votre propre trajet."
      });
    }

    // VERIFIER UNE ANCIENNE RESERVATION
    const existingReservation = await Reservation.findOne({
      tripId: trip._id,
      passengerId: req.user.id
    });

    if (
      existingReservation &&
      existingReservation.status === "confirmée"
    ) {
      return res.status(400).json({
        message: "Vous avez déjà réservé ce trajet."
      });
    }

    // RETIRER UNE PLACE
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

    // RECUPERER LE PASSAGER
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Utilisateur introuvable."
      });
    }

    let reservation;

    // REACTIVER UNE ANCIENNE RESERVATION
    if (existingReservation) {
      existingReservation.status = "confirmée";
      existingReservation.passengerName =
        `${user.firstName} ${user.lastName}`;

      await existingReservation.save();

      reservation = existingReservation;
    } else {
      // CREER UNE NOUVELLE RESERVATION
      reservation = await Reservation.create({
        tripId: trip._id,
        passengerId: user._id,
        passengerName: `${user.firstName} ${user.lastName}`
      });
    }

    // RESERVATION REUSSIE
    placeDecremented = false;

    res.status(201).json({
      message: "Réservation effectuée avec succès.",
      reservation,
      trip: updatedTrip
    });

  } catch (error) {
    console.error(error);

    // RESTAURER LA PLACE EN CAS D'ERREUR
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
};

// ==========================================
// 4. ANNULER UNE RESERVATION
// ==========================================

const cancelReservation = async (req, res) => {
  try {
    // VERIFIER LE ROLE
    if (req.user.role !== "passager") {
      return res.status(403).json({
        message: "Seuls les passagers peuvent annuler une réservation."
      });
    }

    // VERIFIER LE TRAJET
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({
        message: "Trajet introuvable."
      });
    }

    // VERIFIER LE STATUT
    if (trip.status !== "upcoming") {
      return res.status(400).json({
        message: "Vous ne pouvez plus annuler cette réservation car le trajet a démarré."
      });
    }

    // CHERCHER LA RESERVATION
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

    // ANNULER LA RESERVATION
    reservation.status = "annulée";
    await reservation.save();

    // RESTAURER UNE PLACE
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
};

// ==========================================
// 5. MES RESERVATIONS (PASSAGER)
// ==========================================

const getMyReservations = async (req, res) => {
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
};

// ==========================================
// 6. RESERVATIONS DU CONDUCTEUR
// ==========================================

const getDriverReservations = async (req, res) => {
  try {
    if (req.user.role !== "conducteur") {
      return res.status(403).json({
        message: "Accès réservé aux conducteurs."
      });
    }

    // RECUPERER LES TRAJETS DU CONDUCTEUR
    const trips = await Trip.find({
      driverId: req.user.id
    });

    const tripIds = trips.map((trip) => trip._id);

    // RECUPERER LES RESERVATIONS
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
};

// ==========================================
// 7. CHANGER LE STATUT DU TRAJET
// ==========================================

const updateTripStatus = async (req, res) => {
  try {
    // VERIFIER LE ROLE
    if (req.user.role !== "conducteur") {
      return res.status(403).json({
        message: "Seuls les conducteurs peuvent modifier le statut."
      });
    }

    const { status } = req.body;

    // VERIFIER LE STATUT DEMANDE
    if (!["ongoing", "finished"].includes(status)) {
      return res.status(400).json({
        message: "Statut invalide."
      });
    }

    // CHERCHER LE TRAJET
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({
        message: "Trajet introuvable."
      });
    }

    // VERIFIER LE PROPRIETAIRE
    if (trip.driverId.toString() !== req.user.id) {
      return res.status(403).json({
        message: "Vous ne pouvez pas modifier ce trajet."
      });
    }

    // DEMARRER UNIQUEMENT UN TRAJET A VENIR
    if (status === "ongoing" && trip.status !== "upcoming") {
      return res.status(400).json({
        message: "Ce trajet ne peut pas être démarré."
      });
    }

    // TERMINER UNIQUEMENT UN TRAJET EN COURS
    if (status === "finished" && trip.status !== "ongoing") {
      return res.status(400).json({
        message: "Ce trajet doit d'abord être démarré."
      });
    }

    // MODIFIER LE STATUT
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
};

// ==========================================
// EXPORTER LES FONCTIONS
// ==========================================

module.exports = {
  getAllTrips,
  createTrip,
  reserveTrip,
  cancelReservation,
  getMyReservations,
  getDriverReservations,
  updateTripStatus
};
