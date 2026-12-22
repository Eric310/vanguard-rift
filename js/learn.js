/** Purposeful survey chains and the astronomy each beacon unlocks. */

export const DISCOVERIES = [
  { id: "tidal-lock", tier: 1, title: "Tidal locking", body: "The Moon keeps the same face toward Earth because its spin period matches its orbit. That is tidal locking. Flying around to the far side is the only way to see the hemisphere that never faces Earth." },
  { id: "maria", tier: 1, title: "Lunar maria and highlands", body: "The dark maria are ancient lava plains. The brighter highlands are older, heavily cratered crust. The far side has almost no maria, which is why the relay site looks so rugged." },
  { id: "sync-rot", tier: 1, title: "Synchronous rotation", body: "A world in synchronous rotation turns once per orbit, so one hemisphere always leads. The Moon is the textbook case. Mercury is different: it spins three times for every two orbits." },
  { id: "mercury-spin", tier: 1, title: "Mercury's 3:2 spin", body: "Mercury is not fully tidally locked. It rotates three times for every two trips around the Sun, a 3:2 spin-orbit resonance. A solar day there lasts about 176 Earth days." },
  { id: "mercury-temp", tier: 1, title: "Airless extremes", body: "Mercury has almost no atmosphere to move heat. Dayside ground can pass 400 °C while the floors of polar craters stay cold enough to hold ice." },
  { id: "mercury-craters", tier: 1, title: "A cratered record", body: "With no wind or rain to erase impacts, Mercury's surface is a long memory of collisions. The Caloris basin is one of the largest impact scars in the Solar System." },
  { id: "venus-greenhouse", tier: 1, title: "Runaway greenhouse", body: "Venus is wrapped in carbon dioxide. Sunlight gets in, the surface warms, and the thick atmosphere traps the infrared. The result is the hottest planet, hotter even than Mercury." },
  { id: "venus-pressure", tier: 1, title: "A crushing atmosphere", body: "The air at Venus's surface is about 90 times Earth's pressure, and the clouds are rich in sulfuric acid. A probe has to survive that crush just to send a short report." },
  { id: "venus-retro", tier: 1, title: "A backward day", body: "Venus rotates retrograde, opposite its orbit, and so slowly that a Venusian day is longer than its year. The Sun, if you could see it, would rise in the west." },
  { id: "phobos-orbit", tier: 1, title: "Phobos rises in the west", body: "Phobos orbits Mars faster than Mars rotates, only about 6,000 km above the surface. From the ground it rises in the west and sets in the east, and it is slowly spiraling inward." },
  { id: "mars-canyon", tier: 1, title: "Valles Marineris", body: "Valles Marineris is a canyon system as long as the United States. Mars has no plate tectonics today, so scars like this, and the volcano Olympus Mons, stay enormous." },
  { id: "mars-pressure", tier: 1, title: "Thin Martian air", body: "Mars's atmosphere is mostly carbon dioxide and less than one percent of Earth's surface pressure. Liquid water is unstable in the open, which is why a telemetry pod can sit exposed for years." },
  { id: "europa-ocean", tier: 2, title: "Europa's hidden ocean", body: "Jupiter's gravity kneads Europa as it orbits. That tidal heating keeps a salty ocean liquid beneath a kilometers-thick ice crust, even though the surface is far below freezing." },
  { id: "jupiter-belts", tier: 2, title: "Jupiter's radiation belts", body: "Jupiter's magnetic field traps charged particles in intense radiation belts. A ship near Io or Europa takes a heavy dose, which is why the survey beacon is a short pass, not a long stay." },
  { id: "europa-ridge", tier: 2, title: "Chaos terrain", body: "Europa's ridges and chaos blocks are places where the ice shell has cracked, shifted, and refrozen. They are the best surface clues to the ocean moving underneath." },
  { id: "roche", tier: 2, title: "The Roche limit", body: "Inside a critical distance, a planet's tides pull a loose moon apart. Saturn's rings sit near that Roche region: countless icy fragments orbiting where a single fragile body would not hold together." },
  { id: "resonances", tier: 2, title: "Orbital resonances", body: "Moons and ring particles tug each other in repeating ratios. Those resonances open gaps, such as the Cassini Division, and keep shepherd moons parked at the edges of ringlets." },
  { id: "cryovolcano", tier: 2, title: "Cryovolcanism", body: "Enceladus sprays water, salt, and organic molecules from fractures at its south pole. The plume is evidence of a liquid reservoir, and Cassini flew through it." },
  { id: "uranus-tilt", tier: 2, title: "A sideways ice giant", body: "Uranus is tipped about 98 degrees. Its poles take turns pointing at the Sun, so seasons last about 21 Earth years and the rings look nearly vertical from the ecliptic." },
  { id: "uranus-methane", tier: 2, title: "Methane skies", body: "Methane in the upper atmosphere absorbs red light and scatters blue-green, which is why Uranus and Neptune look cyan. Both are ice giants, rich in water, ammonia, and methane over a rocky core." },
  { id: "uranus-seasons", tier: 2, title: "Decades of daylight", body: "Because of the extreme tilt, one hemisphere of Uranus can face the Sun for decades. Voyager 2 is still the only craft to have flown past it." },
  { id: "neptune-winds", tier: 2, title: "The fastest winds", body: "Neptune radiates more heat than it receives and drives winds that can exceed 2,000 km/h. The Great Dark Spot seen by Voyager 2 was a storm the size of Earth, and it later vanished." },
  { id: "triton", tier: 2, title: "Triton's retrograde orbit", body: "Triton orbits Neptune backward, a sign it was captured. It is geologically active, with nitrogen geysers, and its orbit is slowly decaying." },
  { id: "kuiper-edge", tier: 2, title: "The Kuiper Belt", body: "Beyond Neptune is a belt of icy worlds left over from formation. Pluto is the most famous of them, not a lonely outlier but one of thousands of cold, small bodies." },
  { id: "pluto-heart", tier: 2, title: "Tombaugh Regio", body: "Pluto's bright heart is a basin of nitrogen, methane, and carbon monoxide ice. New Horizons saw glaciers flowing and mountains of water ice." },
  { id: "pluto-haze", tier: 2, title: "A hazy dwarf planet", body: "Pluto's thin nitrogen atmosphere forms layered haze and can freeze onto the surface as it moves away from the Sun. A dwarf planet can still have weather." },
  { id: "pluto-binary", tier: 2, title: "A double world", body: "Charon is so large compared with Pluto that the two orbit a point in the space between them. They are tidally locked to each other, a double world at the edge of the system." },
  { id: "main-sequence", tier: 3, title: "Main-sequence stars", body: "A main-sequence star fuses hydrogen into helium in its core. The Sun is one. Mass sets the lifetime: massive stars burn hot and die young, while red dwarfs can shine for trillions of years." },
  { id: "neutron", tier: 3, title: "Neutron stars and pulsars", body: "When a massive star's core collapses, protons and electrons crush into neutrons. The remnant is a city-sized star. If it beams radio waves as it spins, we see a pulsar." },
  { id: "habitable", tier: 3, title: "Habitable zones", body: "The habitable zone is the range of orbits where a rocky planet could keep liquid water, if it has the right atmosphere. It is a clue, not a promise: Venus sits near one and is a greenhouse oven." },
  { id: "lensing", tier: 3, title: "Gravitational lensing", body: "Mass bends spacetime, so it bends light. Galaxies and clusters act as lenses, stretching background galaxies into arcs and sometimes making multiple images of one supernova." },
  { id: "dilation", tier: 3, title: "Time dilation", body: "A clock moving close to the speed of light ticks slower than a clock at rest. Galactic Standard Time stays the shared reference. Ship Time on this hull is the slower clock, which is why the two readouts drift apart in warp." },
  { id: "horizon", tier: 3, title: "Event horizons", body: "A black hole's event horizon is the surface beyond which nothing, not even light, can climb back out. The singularity is hidden inside. We detect the hole by the orbits and the glow of infalling gas." },
  { id: "dark-matter", tier: 3, title: "Dark matter", body: "Galaxies spin too fast for the gravity of their visible stars and gas. Most of the mass is unseen dark matter. It does not glow, but it holds clusters together and shaped the cosmic web." },
  { id: "expansion", tier: 3, title: "Cosmic expansion", body: "Space itself is stretching. Distant galaxies recede faster, which is Hubble's law, and the expansion is speeding up. The universe is not exploding into a room. The room is growing." },
  { id: "airless-moon", tier: 1, title: "An airless skim", body: "The Moon has no air to carry sound or to slow dust. A low pass over craters is a ballistic glide: ejecta from ancient impacts still lies where it fell, sharp and uneroded." },
];

const step = (prompt, x, y, action, knowledge, points = 0, unlock = "") => ({
  prompt,
  x,
  y,
  hold: 46,
  radius: 4.5,
  action,
  knowledge,
  points,
  unlock,
});

export const CHAINS = {
  earth: {
    title: "MOON FAR-SIDE RELAY",
    blurb: "Fly around to the Moon's far side, scan the dark-side relay, and collect the mission data pod.",
    radio: "The far side never faces Earth. Round the Moon and find the relay beacon.",
    steps: [
      step("OBJECTIVE: FLY TO FAR SIDE OF THE MOON — LOCATE THE DARK-SIDE RELAY BEACON", 12, 1.2, "approach", "tidal-lock"),
      step("OBJECTIVE: SCAN THE RELAY — PICK UP THE MISSION DATA POD & +500 MISSION POINTS", 11, 1.8, "scan", "maria", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE YOUR NEXT MISSION COORDINATES", -9, 0.6, "approach", "sync-rot", 150, "RED FRONTIER · MARS / PHOBOS"),
    ],
  },
  mercury: {
    title: "MERCURY DAYSIDE SURVEY",
    blurb: "Swing sunward of Mercury, log the 3:2 spin, and pick up the crater survey pod.",
    radio: "Mercury turns three times for every two orbits. Find the dayside beacon.",
    steps: [
      step("OBJECTIVE: FLY SUNWARD OF MERCURY — LOCATE THE DAYSIDE SURVEY BEACON", -12, 0.4, "approach", "mercury-spin"),
      step("OBJECTIVE: SCAN THE BEACON — PICK UP THE CRATER DATA POD & +500 MISSION POINTS", -11, 1.6, "scan", "mercury-temp", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE VENUS COORDINATES", 7, -0.4, "approach", "mercury-craters", 150, "VENUS CLOUD DECK"),
    ],
  },
  venus: {
    title: "VENUS CLOUD DECK",
    blurb: "Circle the cloud deck, recover the descent probe, and log the runaway greenhouse.",
    radio: "The clouds hide a surface hot enough to melt lead. Locate the descent probe.",
    steps: [
      step("OBJECTIVE: CIRCLE THE CLOUD DECK — LOCATE THE DESCENT PROBE", -12, -0.6, "approach", "venus-greenhouse"),
      step("OBJECTIVE: SCAN THE PROBE — RECOVER THE ATMOSPHERE POD & +500 MISSION POINTS", -10, 1.2, "scan", "venus-pressure", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE MARS COORDINATES", 8, 0.8, "approach", "venus-retro", 150, "RED FRONTIER · PHOBOS"),
    ],
  },
  mars: {
    title: "PHOBOS TELEMETRY",
    blurb: "Circle behind Phobos, retrieve the lost Mars telemetry pod, and log the thin atmosphere.",
    radio: "Phobos laps Mars so fast it rises in the west. The telemetry pod is behind it.",
    steps: [
      step("OBJECTIVE: CIRCLE BEHIND PHOBOS — LOCATE THE LOST TELEMETRY POD", 8.6, 2.2, "approach", "phobos-orbit"),
      step("OBJECTIVE: SCAN THE POD — RECOVER MARS TELEMETRY & +500 MISSION POINTS", 8.2, 1.2, "scan", "mars-canyon", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE JUPITER COORDINATES", -8, 0.4, "approach", "mars-pressure", 150, "JOVIAN · EUROPA RIDGE"),
    ],
  },
  jupiter: {
    title: "EUROPA RIDGE BEACON",
    blurb: "Skim Europa's ridge, locate the landing beacon, and log the ocean under the ice.",
    radio: "Tidal heating keeps an ocean under Europa's ice. Skim the ridge and mark the beacon.",
    steps: [
      step("OBJECTIVE: SKIM EUROPA'S RIDGE — LOCATE THE LANDING BEACON", 12, 2.4, "approach", "europa-ocean"),
      step("OBJECTIVE: SCAN THE RIDGE BEACON — LOG THE OCEAN DATA & +500 MISSION POINTS", 11, 1.2, "scan", "jupiter-belts", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE SATURN RING COORDINATES", -8, 0.8, "approach", "europa-ridge", 150, "RINGWARD · SATURN RELAY"),
    ],
  },
  saturn: {
    title: "SATURN RING RELAY",
    blurb: "Deliver power cells to the ring relay and log the Roche limit and Enceladus.",
    radio: "The rings orbit inside the Roche region. Carry the power cells to the relay.",
    steps: [
      step("OBJECTIVE: DELIVER POWER CELLS — FLY TO THE SATURN RING RELAY", -8.5, 1.2, "approach", "roche"),
      step("OBJECTIVE: SCAN THE RELAY — CONFIRM THE POWER DELIVERY & +500 MISSION POINTS", -8, 2.2, "scan", "resonances", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE URANUS COORDINATES", 7, -0.2, "approach", "cryovolcano", 150, "URANUS ICE GIANT"),
    ],
  },
  uranus: {
    title: "URANUS POLE SURVEY",
    blurb: "Fly over Uranus's tilted pole and log the sideways seasons.",
    radio: "Uranus rolls on its side. The pole survey beacon is off the ecliptic lane.",
    steps: [
      step("OBJECTIVE: FLY OVER THE TILTED POLE — LOCATE THE SEASON BEACON", -8, 2.4, "approach", "uranus-tilt"),
      step("OBJECTIVE: SCAN THE BEACON — LOG THE METHANE ATMOSPHERE & +500 MISSION POINTS", -7.5, 1, "scan", "uranus-methane", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE NEPTUNE COORDINATES", 7, 0.2, "approach", "uranus-seasons", 150, "NEPTUNE WIND LANE"),
    ],
  },
  neptune: {
    title: "NEPTUNE WIND LANE",
    blurb: "Cross Neptune's wind lane, log Triton, and mark the Kuiper threshold.",
    radio: "Neptune's winds outrun the planet. Hold the lane and find the wind beacon.",
    steps: [
      step("OBJECTIVE: CROSS THE WIND LANE — LOCATE THE STORM BEACON", -8, 0.2, "approach", "neptune-winds"),
      step("OBJECTIVE: SCAN THE BEACON — LOG TRITON'S RETROGRADE ORBIT & +500 MISSION POINTS", -7.4, 1.8, "scan", "triton", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE PLUTO COORDINATES", 7.2, 0.6, "approach", "kuiper-edge", 150, "PLUTO HEART SURVEY"),
    ],
  },
  pluto: {
    title: "PLUTO HEART SURVEY",
    blurb: "Fly the heart of Pluto, recover the glacier pod, and log the double world with Charon.",
    radio: "Tombaugh Regio is nitrogen ice in motion. Find the glacier pod.",
    steps: [
      step("OBJECTIVE: FLY THE HEART — LOCATE THE GLACIER POD", 8, 1.4, "approach", "pluto-heart"),
      step("OBJECTIVE: SCAN THE POD — LOG THE HAZE LAYERS & +500 MISSION POINTS", 7.4, 0.4, "scan", "pluto-haze", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE DEEP-SKY COORDINATES", -7, 1.6, "approach", "pluto-binary", 150, "MILKY WAY WARP"),
    ],
  },
  veyra: {
    title: "VEYRA STELLAR CENSUS",
    blurb: "Survey a main-sequence star and contrast it with the pulsar on the next bearing.",
    radio: "This star is still fusing hydrogen. Log the census beacon.",
    steps: [
      step("OBJECTIVE: APPROACH THE STELLAR BEACON — LOG THE MAIN SEQUENCE", 10, 1, "approach", "main-sequence"),
      step("OBJECTIVE: SCAN THE BEACON — COLLECT THE SPECTRUM POD & +500 MISSION POINTS", 9, 2, "scan", "neutron", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE NEXT GALAXY BEARING", -8, 0.4, "approach", "habitable", 150, "NYX HABITABLE ZONE"),
    ],
  },
  nyx: {
    title: "NYX HABITABLE ZONE",
    blurb: "Fly the temperate band of Nyx and decide whether liquid water is even possible.",
    radio: "Distance from the star is only the first question. Log the zone beacon.",
    steps: [
      step("OBJECTIVE: ENTER THE TEMPERATE BAND — LOCATE THE ZONE BEACON", 9, 1.4, "approach", "habitable"),
      step("OBJECTIVE: SCAN THE BEACON — LOG THE ATMOSPHERE LIMITS & +500 MISSION POINTS", 8, 0.4, "scan", "main-sequence", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE LENSING BEARING", -7, 1, "approach", "neutron", 150, "RAVEL LENS"),
    ],
  },
  ravel: {
    title: "RAVEL LENS",
    blurb: "Sight the background arcs and log gravitational lensing.",
    radio: "Mass is bending the light behind this cluster. Hold the lens line.",
    steps: [
      step("OBJECTIVE: SIGHT THE ARC — LOCATE THE LENSING BEACON", -8, 1.6, "approach", "lensing"),
      step("OBJECTIVE: SCAN THE BEACON — RECORD THE MULTIPLE IMAGES & +500 MISSION POINTS", -7.2, 0.4, "scan", "dilation", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE WARP-CLOCK BEARING", 7, 1.2, "approach", "expansion", 150, "EDDY CLOCK"),
    ],
  },
  eddy: {
    title: "EDDY CLOCK DRIFT",
    blurb: "Compare Galactic Standard Time with Ship Time while you hold the relativistic lane.",
    radio: "Watch the two clocks diverge. The beacon marks the dilation measurement.",
    steps: [
      step("OBJECTIVE: HOLD THE FAST LANE — LOCATE THE CLOCK BEACON", 8, 0.6, "approach", "dilation"),
      step("OBJECTIVE: SCAN THE BEACON — LOG SHIP TIME AGAINST GST & +500 MISSION POINTS", 7.2, 1.8, "scan", "lensing", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE HORIZON BEARING", -7, 0.2, "approach", "horizon", 150, "CINDER HORIZON"),
    ],
  },
  cinder: {
    title: "CINDER HORIZON",
    blurb: "Approach the glow outside a black hole and log the event horizon.",
    radio: "Do not cross the horizon. The beacon sits in the safe orbit outside it.",
    steps: [
      step("OBJECTIVE: HOLD OUTSIDE THE HORIZON — LOCATE THE RIM BEACON", -8, 1, "approach", "horizon"),
      step("OBJECTIVE: SCAN THE BEACON — LOG THE ACCRETION GLOW & +500 MISSION POINTS", -7.2, 2, "scan", "dark-matter", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE DARK-MATTER BEARING", 7, 0.4, "approach", "expansion", 150, "BRIM WEB"),
    ],
  },
  brim: {
    title: "BRIM DARK WEB",
    blurb: "Trace the unseen mass of the cluster and log cosmic expansion.",
    radio: "The visible galaxy is the bright part. The beacon follows the dark mass.",
    steps: [
      step("OBJECTIVE: FOLLOW THE MASS — LOCATE THE DARK-MATTER BEACON", 8, 1.2, "approach", "dark-matter"),
      step("OBJECTIVE: SCAN THE BEACON — LOG THE ROTATION CURVE & +500 MISSION POINTS", 7.4, 0.2, "scan", "expansion", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE RETURN BEARING", -7, 1.4, "approach", "horizon", 150, "SOL RETURN"),
    ],
  },
  vesper: {
    title: "VESPER COLLECTOR",
    blurb: "Skim the Dyson aperture and log what a star becomes after the main sequence.",
    radio: "The shell drinks a star. Log the collector beacon before you enter.",
    steps: [
      step("OBJECTIVE: SKIM THE APERTURE — LOCATE THE COLLECTOR BEACON", 8, 1, "approach", "main-sequence"),
      step("OBJECTIVE: SCAN THE BEACON — LOG THE STELLAR REMNANT & +500 MISSION POINTS", 7, 2, "scan", "neutron", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE EXIT BEARING", -6, 0.4, "approach", "horizon", 150, "EXIT APERTURE"),
    ],
  },
  nacre: {
    title: "NACRE PULSAR",
    blurb: "Time the pulses and log a neutron star.",
    radio: "The pulses are a lighthouse. Match the beacon to the beat.",
    steps: [
      step("OBJECTIVE: MATCH THE PULSE — LOCATE THE TIMING BEACON", -7, 1.4, "approach", "neutron"),
      step("OBJECTIVE: SCAN THE BEACON — LOG THE SPIN PERIOD & +500 MISSION POINTS", -6.4, 0.4, "scan", "dilation", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE EXIT BEARING", 6, 1, "approach", "lensing", 150, "EXIT APERTURE"),
    ],
  },
  ember: {
    title: "EMBER EXPANSION",
    blurb: "Measure the receding cluster and log cosmic expansion.",
    radio: "Farther galaxies flee faster. The beacon is your redshift mark.",
    steps: [
      step("OBJECTIVE: SIGHT THE CLUSTER — LOCATE THE REDSHIFT BEACON", 8, 0.8, "approach", "expansion"),
      step("OBJECTIVE: SCAN THE BEACON — LOG HUBBLE'S LAW & +500 MISSION POINTS", 7, 1.8, "scan", "dark-matter", 500),
      step("OBJECTIVE: FLY TO THE HANDOFF BEACON — RECEIVE THE EXIT BEARING", -6, 0.2, "approach", "horizon", 150, "EXIT APERTURE"),
    ],
  },
};

export function chainFor(sector) {
  return CHAINS[sector] || CHAINS.earth;
}

export function discoveryById(id) {
  return DISCOVERIES.find((entry) => entry.id === id) || null;
}
