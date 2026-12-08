const TripIdea = require("../models/TripIdea");

const destinations = [
  {
    city: "San Diego",
    state: "California",
    ideas: [
      ["san-diego-mission-beach", "Mission Beach", "Beaches"],
      ["san-diego-la-jolla-shores", "La Jolla Shores", "Beaches"],
      ["san-diego-balboa-park", "Balboa Park", "Attractions"],
      ["san-diego-uss-midway-museum", "USS Midway Museum", "Attractions"],
      [
        "san-diego-zoo",
        "San Diego Zoo",
        "Attractions",
        ["animals", "wildlife", "family"],
      ],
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
      [
        "las-vegas-high-roller",
        "High Roller",
        "Entertainment",
        ["observation wheel", "skyline", "views"],
      ],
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
      [
        "sedona-airport-mesa",
        "Airport Mesa",
        "Outdoors",
        ["hiking", "sunset", "views"],
      ],
    ],
  },
];

// Existing saves reference these IDs. Seed missing records without replacing edits.
module.exports = async function seedTripIdeas() {
  const ideas = destinations.flatMap(({ city, state, ideas }) =>
    ideas.map(([id, name, category, tags]) => ({
      id,
      name,
      category,
      city,
      state,
      country: "United States",
      ...(tags ? { tags } : {}),
    })),
  );

  const orderedIdeas = [
    ...ideas.filter(idea => !idea.tags),
    ...ideas.filter(idea => idea.tags),
  ];

  await TripIdea.bulkWrite(
    orderedIdeas.map(({ id, ...idea }, displayOrder) => ({
      updateOne: {
        filter: { _id: id },
        update: { $setOnInsert: { ...idea, displayOrder } },
        upsert: true,
      },
    })),
  );
};
