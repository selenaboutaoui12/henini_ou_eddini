
const mongoose = require("mongoose");

// Fonction de connexion à MongoDB
async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connecté avec succès !");
  } catch (error) {
    console.log("Erreur de connexion à MongoDB :", error.message);
    process.exit(1);
  }
}

module.exports = connectDB;
