// Liste des trajets de départ pour tester notre application

const trips = [
  {
    id: 1,
    driver: "Sarah",
    departure: "IFAG Alger",
    destination: "Alger Centre",
    date: "2026-11-26",
    time: "08:30",
    places: 3,
    relays: ["Ben Aknoun", "El Biar"],
    car: "Renault Clio",
  },

  {
    id: 2,
    driver: "Yacine",
    departure: "Blida",
    destination: "Alger Centre",
    date: "2026-11-26",
    time: "09:00",
    places: 2,
    relays: ["Baba Ali", "Birkhadem"],
    car: "Hyundai i10",
  },

  {
    id: 3,
    driver: "Lina",
    departure: "IFAG Alger",
    destination: "Bab Ezzouar",
    date: "2026-11-27",
    time: "07:45",
    places: 4,
    relays: ["Dar El Beida"],
    car: "Peugeot 208",
  },
];

export default trips;