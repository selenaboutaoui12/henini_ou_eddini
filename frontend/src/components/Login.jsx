
import { useState } from "react";
import API_URL from "../api";S

function Login({ onLogin }) {
  const [showLogin, setShowLogin] = useState(false);
  const [showSignup, setShowSignup] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("user");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Vérifier les informations
  function validateForm() {
    if (showSignup && (!firstName.trim() || !lastName.trim())) {
      setError("Veuillez entrer votre nom et votre prénom.");
      return false;
    }

    if (!email.trim().toLowerCase().endsWith("@student.insag.net")) {
      setError("Utilisez une adresse @student.insag.net valide.");
      return false;
    }

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return false;
    }

    if (showSignup && password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return false;
    }

    return true;
  }

  // Envoyer les informations au backend
  async function enterApp(e) {
    e.preventDefault();
    setError("");

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      // Si l'utilisateur crée un compte
      if (showSignup) {
        const registerResponse = await fetch(
          `${API_URL}/api/auth/register`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              email: cleanEmail,
              password,
              role: role === "user" ? "passager" : "conducteur"
            })
          }
        );

        const registerData = await registerResponse.json();

        if (!registerResponse.ok) {
          throw new Error(registerData.message || "Erreur lors de l'inscription.");
        }
      }

      // Connexion de l'utilisateur
      const loginResponse = await fetch(
        "${API_URL}/api/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: cleanEmail,
            password
          })
        }
      );

      const loginData = await loginResponse.json();

      if (!loginResponse.ok) {
        throw new Error(loginData.message || "Erreur lors de la connexion.");
      }

      // Enregistrer le token
      localStorage.setItem("token", loginData.token);
      localStorage.setItem("user", JSON.stringify(loginData.user));

      const user = loginData.user;
      const userRole = user.role === "conducteur" ? "driver" : "user";
      const fullName = user.firstName + " " + user.lastName;

      // Entrer dans l'application
      if (onLogin) {
        onLogin(userRole, fullName);
      }

    } catch (err) {
      setError(err.message || "Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  // Ouvrir la fenêtre
  function openModal(type) {
    setShowLogin(type === "login");
    setShowSignup(type === "signup");

    setFirstName("");
    setLastName("");
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setRole("user");
    setError("");
  }

  // Fermer la fenêtre
  function closeModal() {
    setShowLogin(false);
    setShowSignup(false);
    setError("");
  }

  return (
    <div className="landing">

      {/* Logo */}
      <div className="landing-logo">
        <img src="/logo.png" alt="Henini ou Eddini" />
      </div>

      {/* Présentation */}
      <div className="landing-content">
        <h1>Ensemble vers ta destination</h1>

        <p>
          Partage tes trajets, rencontre des personnes
          et voyage gratuitement.
        </p>

        <div className="landing-buttons">
          <button
            className="btn-primary"
            onClick={() => openModal("login")}
          >
            Se connecter
          </button>

          <button
            className="btn-secondary"
            onClick={() => openModal("signup")}
          >
            Créer un compte
          </button>
        </div>
      </div>

      {/* Illustration */}
      <div className="landing-decoration">
        <div className="landing-circle circle-one"></div>
        <div className="landing-circle circle-two"></div>

        <div className="landing-message">
          <span>Un trajet</span>
          <strong>Une rencontre</strong>
          <span>Une destination</span>
        </div>
      </div>

      {/* Fenêtre */}
      {(showLogin || showSignup) && (
        <div className="modal-overlay" onClick={closeModal}>

          <div
            className="auth-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              className="close-modal"
              onClick={closeModal}
              type="button"
            >
              ×
            </button>

            <div className="modal-logo">
              <img src="/logo.png" alt="Logo" />
            </div>

            <h2>
              {showSignup ? "Créer un compte" : "Bienvenue !"}
            </h2>

            <p className="modal-subtitle">
              Rejoins Henini ou Eddini
            </p>

            <form onSubmit={enterApp}>

              {/* Nom et prénom : inscription uniquement */}
              {showSignup && (
                <>
                  <div className="auth-field">
                    <label>Nom</label>
                    <input
                      type="text"
                      placeholder="Ton nom"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="auth-field">
                    <label>Prénom</label>
                    <input
                      type="text"
                      placeholder="Ton prénom"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              {/* Email */}
              <div className="auth-field">
                <label>Adresse e-mail universitaire</label>

                <input
                  type="email"
                  placeholder="nom@student.insag.net"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                {showSignup && (
                  <small>
                    Utilise ton adresse universitaire.
                  </small>
                )}
              </div>

              {/* Mot de passe */}
              <div className="auth-field">
                <label>Mot de passe</label>

                <input
                  type="password"
                  placeholder="8 caractères minimum"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {/* Confirmation */}
              {showSignup && (
                <div className="auth-field">
                  <label>Confirmer le mot de passe</label>

                  <input
                    type="password"
                    placeholder="Retape ton mot de passe"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              )}

              {/* Choix du rôle */}
              {showSignup && (
                <div className="auth-field">
                  <label>
                    Je souhaite utiliser l'application en tant que
                  </label>

                  <div className="role-selection">
                    <button
                      type="button"
                      className={role === "user" ? "role-active" : ""}
                      onClick={() => setRole("user")}
                    >
                      Passager
                    </button>

                    <button
                      type="button"
                      className={role === "driver" ? "role-active" : ""}
                      onClick={() => setRole("driver")}
                    >
                      Conducteur
                    </button>
                  </div>
                </div>
              )}

              {/* Erreur */}
              {error && (
                <div className="auth-error">
                  {error}
                </div>
              )}

              {/* Bouton */}
              <button
                className="auth-submit"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Chargement..."
                  : showSignup
                    ? "Créer mon compte"
                    : "Se connecter"}
              </button>

            </form>

            {/* Changer de formulaire */}
            <div className="auth-switch">
              {showSignup ? (
                <>
                  Tu as déjà un compte ?
                  <button
                    onClick={() => openModal("login")}
                    type="button"
                  >
                    Se connecter
                  </button>
                </>
              ) : (
                <>
                  Tu n'as pas de compte ?
                  <button
                    onClick={() => openModal("signup")}
                    type="button"
                  >
                    Créer un compte
                  </button>
                </>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default Login;
