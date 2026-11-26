
function Navbar({ role, page, setPage, logout }) {
  return (
    <header className="navbar">

      <h2 className="logo">
        Henini ou Eddini
      </h2>

      <nav>

        {role === "driver" ? (
          <>
            <button
              className={page === "home" ? "active" : ""}
              onClick={() => setPage("home")}
            >
              Publier
            </button>

            <button
              className={page === "trips" ? "active" : ""}
              onClick={() => setPage("trips")}
            >
              Mes trajets
            </button>
          </>
        ) : (
          <>
            <button
              className={page === "home" ? "active" : ""}
              onClick={() => setPage("home")}
            >
              Rechercher
            </button>

            <button
              className={page === "reservations" ? "active" : ""}
              onClick={() => setPage("reservations")}
            >
              Mes réservations
            </button>

          </>
        )}

        <button
          className={page === "messages" ? "active" : ""}
          onClick={() => setPage("messages")}
        >
          Messages
        </button>

        <button
          className={page === "profile" ? "active" : ""}
          onClick={() => setPage("profile")}
        >
          Profil
        </button>

        <button onClick={logout}>
          Déconnexion
        </button>

      </nav>

    </header>
  );
}

export default Navbar;
