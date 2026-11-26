const mongoose = require("mongoose");

const reservationSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      required: true
    },

    passengerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    passengerName: {
      type: String,
      required: true
    },

    status: {
      type: String,
      enum: ["confirmée", "annulée"],
      default: "confirmée"
    }
  },
  { timestamps: true }
);

// Un passager ne peut réserver qu'une seule fois le même trajet
reservationSchema.index(
  { tripId: 1, passengerId: 1 },
  { unique: true }
);

module.exports = mongoose.model("Reservation", reservationSchema);