// Starlight Survey: the sector. One seeded layout: eight star systems,
// twelve planets worth surveying, two stations, three asteroid fields and
// the nebulae that give the Veil Reach its name. Nothing here is random at
// run time; the same seed deals the same sector.
import { TOTAL_PLANETS, WORLD } from './config.js';
import { pick, range, rangeInt, shuffle } from './random.js';

const SYSTEM_NAMES = [
  'Aurelia', 'Kethra', 'Solm', 'Vireo',
  'Halcyon', 'Pell', 'Ostran', 'Nerys',
];

const PLANET_TYPES = [
  { type: 'Ocean world', color: '#3f8fdb', glow: '#7db8ef', survey: 14, data: 14 },
  { type: 'Desert world', color: '#d9a05b', glow: '#eec27f', survey: 10, data: 10 },
  { type: 'Ice world', color: '#bfe3ea', glow: '#e2f4f8', survey: 12, data: 12 },
  { type: 'Gas giant', color: '#c98a5e', glow: '#e0aa7d', survey: 16, data: 18 },
  { type: 'Volcanic world', color: '#c65a3c', glow: '#ef8a5f', survey: 18, data: 16 },
  { type: 'Jungle world', color: '#5da864', glow: '#8ccb8f', survey: 15, data: 15 },
  { type: 'Barren rock', color: '#9a938a', glow: '#c2bcb2', survey: 8, data: 8 },
  { type: 'Toxic world', color: '#a8b545', glow: '#ccd67e', survey: 13, data: 13 },
];

const PLANET_NAMES = [
  'Aurelia Prime', 'Tessell', 'Mire', 'Kethra Minor', 'Solm III', 'Vireo',
  'Halcyon B', 'Pell-2', 'Ostran Deep', 'Nerys', 'Caldera', 'Ivo',
];

const STATIONS = [
  { name: 'Waystation K-7', kind: 'Waystation' },
  { name: 'Harborlight Depot', kind: 'Depot' },
];

const NEBULAE = [
  { name: 'The Veil', color: '139, 92, 246' },
  { name: 'Ember Reach', color: '219, 112, 62' },
  { name: 'Quiet Deep', color: '62, 143, 219' },
];

function systemPositions(random) {
  const margin = 420;
  const spots = [];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      spots.push({
        x: margin + col * ((WORLD.width - margin * 2) / 3) + range(random, -130, 130),
        y: margin + row * ((WORLD.height - margin * 2) / 1) + range(random, -160, 160),
      });
    }
  }
  return shuffle(random, spots);
}

export function createSector(random) {
  const spots = systemPositions(random);
  const planetNames = shuffle(random, PLANET_NAMES);
  const planetKinds = shuffle(random, PLANET_TYPES);
  const systems = [];
  const planets = [];
  let planetIndex = 0;
  const counts = [2, 2, 2, 2, 1, 1, 1, 1]; // twelve planets over eight systems
  for (let s = 0; s < 8; s += 1) {
    const star = {
      name: SYSTEM_NAMES[s],
      x: spots[s].x,
      y: spots[s].y,
      radius: range(random, 26, 40),
      color: pick(random, ['#ffd9a0', '#ffe9c4', '#ffb27d', '#fff3d6']),
    };
    systems.push(star);
    const count = counts[s];
    for (let p = 0; p < count; p += 1) {
      const kind = planetKinds[planetIndex % planetKinds.length];
      const orbit = 150 + p * 130 + range(random, 0, 50);
      planets.push({
        id: planetIndex,
        name: planetNames[planetIndex],
        system: star.name,
        type: kind.type,
        color: kind.color,
        glow: kind.glow,
        radius: kind.type === 'Gas giant' ? rangeInt(random, 42, 52) : rangeInt(random, 26, 36),
        orbitRadius: orbit,
        orbitAngle: range(random, 0, Math.PI * 2),
        orbitSpeed: range(random, 0.008, 0.02) * (random() < 0.5 ? 1 : -1),
        ring: kind.type === 'Gas giant' || random() < 0.25,
        star,
        survey: kind.survey,
        data: kind.data,
        surveyed: false,
        scanProgress: 0,
      });
      planetIndex += 1;
    }
  }

  const stations = STATIONS.map((station, index) => {
    const anchor = systems[index === 0 ? 0 : 7];
    return {
      ...station,
      x: anchor.x + (index === 0 ? 260 : -260),
      y: anchor.y + (index === 0 ? 180 : -180),
      radius: 30,
      angle: 0,
    };
  });

  const asteroids = [];
  const fields = [
    { x: WORLD.width * 0.5, y: WORLD.height * 0.28 },
    { x: WORLD.width * 0.24, y: WORLD.height * 0.72 },
    { x: WORLD.width * 0.78, y: WORLD.height * 0.66 },
  ];
  for (const field of fields) {
    for (let i = 0; i < 26; i += 1) {
      asteroids.push({
        x: field.x + range(random, -260, 260),
        y: field.y + range(random, -190, 190),
        radius: range(random, 9, 22),
        angle: range(random, 0, Math.PI * 2),
        spin: range(random, -0.4, 0.4),
        vx: range(random, -6, 6),
        vy: range(random, -6, 6),
        points: Array.from({ length: 7 }, () => range(random, 0.7, 1.15)),
      });
    }
  }

  const nebulae = NEBULAE.map((nebula, index) => ({
    ...nebula,
    x: [WORLD.width * 0.3, WORLD.width * 0.72, WORLD.width * 0.5][index],
    y: [WORLD.height * 0.62, WORLD.height * 0.3, WORLD.height * 0.85][index],
    radius: range(random, 480, 640),
  }));

  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: range(random, 0, WORLD.width),
      y: range(random, 0, WORLD.height),
      layer: rangeInt(random, 0, 2),
      size: range(random, 0.6, 2.1),
      alpha: range(random, 0.35, 1),
    });
  }

  return { systems, planets, stations, asteroids, nebulae, stars, totalPlanets: TOTAL_PLANETS };
}

export function planetPosition(planet) {
  return {
    x: planet.star.x + Math.cos(planet.orbitAngle) * planet.orbitRadius,
    y: planet.star.y + Math.sin(planet.orbitAngle) * planet.orbitRadius,
  };
}
