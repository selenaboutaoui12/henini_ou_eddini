
const express = require("express");
const cors = require("cors");

// Création de l'application
const app = express();

// Autoriser React à communiquer avec le backend
app.use(cors());

// Autoriser la réception des données JSON
app.use(express.json());

// Route principale de test
app.get("/", (req, res) => {
  res.json({
    message: "Bienvenue sur Henini ou Eddini API",
  });
});

// Route de vérification
app.get("/api/test", (req, res) => {
  res.json({
    message: "Le backend fonctionne correctement !",
  });
});

module.exports = app;
