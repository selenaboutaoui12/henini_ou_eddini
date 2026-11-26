function ProfilePage({ role, userName, trips }) {

  // Compter les trajets publiés par le conducteur
  const myTrips = trips.filter(
    (trip) => trip.driver === userName
  );

  return (
    <div className="page-container">

      <div className="profile-card">

        <div className="profile-avatar">
          {userName.charAt(0)}
        </div>

        <h1>{userName}</h1>

        <p>
          {role === "driver" ? "Conducteur" : "Utilisateur"}
        </p>

        <div className="profile-info">

          <div>
            <strong>Nom</strong>
            <p>{userName}</p>
          </div>

          <div>
            <strong>Type de compte</strong>
            <p>
              {role === "driver" ? "Conducteur" : "Passager"}
            </p>
          </div>

          {role === "driver" && (

            <div>
              <strong>Trajets publiés</strong>
              <p>{myTrips.length}</p>
            </div>

          )}

        </div>

        <button className="secondary-button">
          Modifier mon profil
        </button>

      </div>

    </div>
  );
}

export default ProfilePage;