
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// ==========================================
// INSCRIPTION
// ==========================================

const register = async (req, res) => {
  try {
    const { firstName, lastName, email, password, role } = req.body;

    // VERIFIER LES CHAMPS
    if (!firstName || !lastName || !email || !password || !role) {
      return res.status(400).json({
        message: "Tous les champs sont obligatoires."
      });
    }

    // VERIFIER L'EMAIL UNIVERSITAIRE
    if (!email.toLowerCase().endsWith("@student.insag.net")) {
      return res.status(400).json({
        message: "Utilisez votre adresse email universitaire."
      });
    }

    // VERIFIER LE MOT DE PASSE
    if (password.length < 6) {
      return res.status(400).json({
        message: "Le mot de passe doit contenir au moins 6 caractères."
      });
    }

    // VERIFIER LE ROLE
    if (!["passager", "conducteur"].includes(role)) {
      return res.status(400).json({
        message: "Rôle invalide."
      });
    }

    // VERIFIER SI L'EMAIL EXISTE
    const existingUser = await User.findOne({
      email: email.toLowerCase()
    });

    if (existingUser) {
      return res.status(400).json({
        message: "Cette adresse email est déjà utilisée."
      });
    }

    // HASHER LE MOT DE PASSE
    const hashedPassword = await bcrypt.hash(password, 10);

    // CREER L'UTILISATEUR
    const user = await User.create({
      firstName,
      lastName,
      email,
      password: hashedPassword,
      role
    });

    res.status(201).json({
      message: "Compte créé avec succès !",
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    res.status(500).json({
      message: "Erreur lors de l'inscription.",
      error: error.message
    });
  }
};

// ==========================================
// CONNEXION
// ==========================================

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // VERIFIER LES CHAMPS
    if (!email || !password) {
      return res.status(400).json({
        message: "Email et mot de passe obligatoires."
      });
    }

    // RECHERCHER L'UTILISATEUR
    const user = await User.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(401).json({
        message: "Email ou mot de passe incorrect."
      });
    }

    // VERIFIER LE MOT DE PASSE
    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Email ou mot de passe incorrect."
      });
    }

    // GENERER LE TOKEN JWT
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // ENVOYER LA REPONSE
    res.json({
      message: "Connexion réussie !",
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    res.status(500).json({
      message: "Erreur lors de la connexion.",
      error: error.message
    });
  }
};

// ==========================================
// EXPORTER LES FONCTIONS
// ==========================================

module.exports = {
  register,
  login
};
