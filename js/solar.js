/** Solar System bodies, educational facts, and in-flight label data. */

export const SOLAR_BODIES = {
  mercury: {
    name: "Mercury",
    kind: "planet",
    fact: "Mercury is the smallest planet and the closest to the Sun. A solar day there lasts 176 Earth days.",
    mission: "MESSENGER mapped its cratered crust; BepiColombo is studying its magnetic field.",
  },
  venus: {
    name: "Venus",
    kind: "planet",
    fact: "Venus is wrapped in a thick carbon-dioxide atmosphere. Surface pressure is about 92 times Earth's.",
    mission: "Magellan radar mapped the surface through the clouds. Akatsuki still watches the weather.",
  },
  earth: {
    name: "Earth",
    kind: "planet",
    fact: "Earth is the only known world with liquid surface water and life. One day is 24 hours; one year is 365.25 days.",
    mission: "Landsat, Terra, and the Blue Marble record the living surface from orbit.",
  },
  moon: {
    name: "Moon",
    kind: "moon",
    fact: "The Moon is tidally locked, so the same face always points toward Earth. Its gravity is about one-sixth of Earth's.",
    mission: "Apollo landed crews here. The Lunar Reconnaissance Orbiter still maps the surface.",
  },
  mars: {
    name: "Mars",
    kind: "planet",
    fact: "Mars is a cold desert world with the tallest volcano in the Solar System, Olympus Mons.",
    mission: "Viking, Curiosity, Perseverance, and Mars Reconnaissance Orbiter explore the surface and sky.",
  },
  phobos: {
    name: "Phobos",
    kind: "moon",
    fact: "Phobos is a small, grooved moon of Mars. It orbits so close that it rises in the west and sets in the east.",
    mission: "Viking and Mars Express imaged its Stickney crater and dusty surface.",
  },
  jupiter: {
    name: "Jupiter",
    kind: "planet",
    fact: "Jupiter is the largest planet. The Great Red Spot is a storm wider than Earth.",
    mission: "Voyager, Galileo, Juno, and Europa Clipper study the planet and its moons.",
  },
  io: {
    name: "Io",
    kind: "moon",
    fact: "Io is the most volcanically active world known. Tides from Jupiter keep its interior molten.",
    mission: "Galileo and Voyager mapped its sulfur plains and erupting plumes.",
  },
  europa: {
    name: "Europa",
    kind: "moon",
    fact: "Europa hides a salty ocean beneath an icy crust, a leading place to search for habitable conditions.",
    mission: "Galileo revealed the cracked ice. Europa Clipper is built to survey that ocean world.",
  },
  ganymede: {
    name: "Ganymede",
    kind: "moon",
    fact: "Ganymede is the largest moon in the Solar System, bigger than Mercury, and it has its own magnetic field.",
    mission: "Galileo mapped its grooved terrain. ESA's JUICE mission is on the way.",
  },
  callisto: {
    name: "Callisto",
    kind: "moon",
    fact: "Callisto is a heavily cratered ice-rock moon and the outermost of Jupiter's large Galilean moons.",
    mission: "Voyager and Galileo recorded its ancient, battered surface.",
  },
  saturn: {
    name: "Saturn",
    kind: "planet",
    fact: "Saturn's rings are mostly water ice, from dust grains to house-sized chunks, spread in a disk thinner than a city.",
    mission: "Cassini orbited Saturn for 13 years and dropped the Huygens probe onto Titan.",
  },
  titan: {
    name: "Titan",
    kind: "moon",
    fact: "Titan has a thick nitrogen atmosphere and lakes of liquid methane and ethane.",
    mission: "Cassini radar mapped the lakes. Huygens landed on the surface in 2005.",
  },
  enceladus: {
    name: "Enceladus",
    kind: "moon",
    fact: "Enceladus sprays water-ice plumes from fractures near its south pole, feeding Saturn's E ring.",
    mission: "Cassini flew through those plumes and found salts and organic molecules.",
  },
  uranus: {
    name: "Uranus",
    kind: "planet",
    fact: "Uranus rotates on its side. Its pale blue-green color comes from methane in the atmosphere.",
    mission: "Voyager 2 is the only spacecraft to fly past Uranus, in 1986.",
  },
  neptune: {
    name: "Neptune",
    kind: "planet",
    fact: "Neptune is the windiest planet, with storms faster than 2,000 km/h. A year lasts 165 Earth years.",
    mission: "Voyager 2 flew past Neptune in 1989 and discovered the Great Dark Spot.",
  },
  pluto: {
    name: "Pluto",
    kind: "dwarf planet",
    fact: "Pluto is a dwarf planet in the Kuiper belt, with nitrogen ice plains and mountains of water ice.",
    mission: "New Horizons flew past Pluto in 2015 and revealed the heart-shaped Tombaugh Regio.",
  },
};

export const SECTOR_BODIES = {
  mercury: ["mercury"],
  venus: ["venus"],
  earth: ["earth", "moon"],
  mars: ["mars", "phobos"],
  jupiter: ["jupiter", "io", "europa", "ganymede", "callisto"],
  saturn: ["saturn", "titan", "enceladus"],
  uranus: ["uranus"],
  neptune: ["neptune"],
  pluto: ["pluto"],
};

export function bodiesForSector(sector) {
  return SECTOR_BODIES[sector] || [];
}
