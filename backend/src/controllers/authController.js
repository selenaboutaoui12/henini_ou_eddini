
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// ==========================================
// INSCRIPTION
// ==========================================

const register = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      password,
      role
    } = req.body;

    // VERIFIER LES CHAMPS
    if (!firstName || !lastName || !email || !password || !role) {
      return res.status(400).json({
        message: "Tous les champs sont obligatoires."
      });
    }

    // EMAIL UNIVERSITAIRE
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail.endsWith("@student.insag.net")) {
      return res.status(400).json({
        message: "Utilisez votre adresse email universitaire."
      });
    }

    // MOT DE PASSE
    if (password.length < 8) {
      return res.status(400).json({
        message: "Le mot de passe doit contenir au moins 8 caractères."
      });
    }

    // ROLE
    if (!["passager", "conducteur"].includes(role)) {
      return res.status(400).json({
        message: "Rôle invalide."
      });
    }

    // EMAIL DEJA UTILISE
    const existingUser = await User.findOne({
      email: cleanEmail
    });

    if (existingUser) {
      return res.status(400).json({
        message: "Cette adresse email est déjà utilisée."
      });
    }

    // CRYPTER LE MOT DE PASSE
    const hashedPassword = await bcrypt.hash(password, 10);

    // CREER LE COMPTE
    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: cleanEmail,
      password: hashedPassword,
      role
    });

    return res.status(201).json({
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
    console.error("Erreur inscription :", error);

    return res.status(500).json({
      message: "Erreur lors de l'inscription."
    });
  }
};

// ==========================================
// CONNEXION
// ==========================================

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email et mot de passe obligatoires."
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase()
    });

    if (!user) {
      return res.status(401).json({
        message: "Email ou mot de passe incorrect."
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Email ou mot de passe incorrect."
      });
    }

    // CREER LE TOKEN
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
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
    console.error("Erreur connexion :", error);

    return res.status(500).json({
      message: "Erreur lors de la connexion."
    });
  }
};

// ==========================================
// EXPORT
// ==========================================

module.exports = {
  register,
  login
};
