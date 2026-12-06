// Starlight Survey: tuning constants. One place for every number the
// design leans on, so balancing is editing, not archaeology.
export const STEP = 1 / 60;
export const WORLD = { width: 4200, height: 3200 };
export const VIEW = { width: 1280, height: 720 };

export const SHIP = {
  radius: 14,
  thrust: 300,
  maxSpeed: 430,
  drag: 0.1,
  brake: 520,
  turn: 0, // the ship points along its velocity; no turning model
};

export const FUEL = {
  max: 100,
  start: 100,
  thrustDrain: 2.2, // per second of thrust
  scanCost: 3,
  pricePerUnit: 0.5, // credits, at a station
};

export const HULL = {
  max: 100,
  start: 100,
  asteroidHit: 12,
  planetBump: 5,
  repairPricePerUnit: 1, // credits, at a station
  hitCooldown: 2, // seconds between damage ticks — a field crossing hurts, it does not shred the ship in one pass
};

export const SCAN = {
  range: 110, // beyond the planet's radius
  maxSpeed: 80,
  seconds: 1.2,
  dataPrice: 3, // credits per data unit when sold
};

export const DOCK = {
  range: 120,
  maxSpeed: 50,
};

export const START_CREDITS = 40;
export const TOTAL_PLANETS = 12;

export const KEYS = {
  thrustUp: ['KeyW', 'ArrowUp'],
  thrustDown: ['KeyS', 'ArrowDown'],
  thrustLeft: ['KeyA', 'ArrowLeft'],
  thrustRight: ['KeyD', 'ArrowRight'],
  brake: ['Space'],
  scan: ['KeyE'],
  refuel: ['KeyF'],
  repair: ['KeyR'],
  sell: ['KeyG'],
  map: ['KeyM'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter'],
};
