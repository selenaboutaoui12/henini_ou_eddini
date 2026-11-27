const mongoose = require("mongoose");

const tripSchema = new mongoose.Schema(
  {
    driver: {
      type: String,
      required: true
    },

    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    departure: {
      type: String,
      required: true
    },

    destination: {
      type: String,
      required: true
    },

    date: {
      type: String,
      required: true
    },

    time: {
      type: String,
      required: true
    },

    places: {
      type: Number,
      required: true,
      min: 0,
      max: 8
    },

    relays: {
      type: [String],
      default: []
    },

    car: {
      type: String,
      default: ""
    },

    // Nouveau statut du trajet
    status: {
      type: String,
      enum: ["upcoming", "ongoing", "finished"],
      default: "upcoming"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Trip", tripSchema);