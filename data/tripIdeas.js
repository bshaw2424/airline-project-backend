const destinations = [
  {
    city: "San Diego",
    state: "California",
    ideas: [
      ["san-diego-mission-beach", "Mission Beach", "Beaches"],
      ["san-diego-la-jolla-shores", "La Jolla Shores", "Beaches"],
      ["san-diego-balboa-park", "Balboa Park", "Attractions"],
      ["san-diego-uss-midway-museum", "USS Midway Museum", "Attractions"],
    ],
  },
  {
    city: "Las Vegas",
    state: "Nevada",
    ideas: [
      [
        "las-vegas-bellagio-fountains",
        "Fountains of Bellagio",
        "Entertainment",
      ],
      [
        "las-vegas-fremont-street",
        "Fremont Street Experience",
        "Entertainment",
      ],
      ["las-vegas-neon-museum", "The Neon Museum", "Museums"],
      ["las-vegas-mob-museum", "The Mob Museum", "Museums"],
    ],
  },
  {
    city: "Sedona",
    state: "Arizona",
    ideas: [
      ["sedona-cathedral-rock", "Cathedral Rock", "Outdoors"],
      ["sedona-bell-rock", "Bell Rock", "Outdoors"],
      ["sedona-chapel-holy-cross", "Chapel of the Holy Cross", "Attractions"],
      [
        "sedona-tlaquepaque",
        "Tlaquepaque Arts & Shopping Village",
        "Attractions",
      ],
    ],
  },
];

const tripIdeas = new Map(
  destinations.flatMap(({ city, state, ideas }) =>
    ideas.map(([id, name, category]) => [
      id,
      { id, name, category, city, state, country: "United States" },
    ]),
  ),
);

module.exports = tripIdeas;
