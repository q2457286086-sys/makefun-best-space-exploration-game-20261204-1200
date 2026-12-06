// Starlight Survey: keyboard and mouse. Reads the keys every frame into
// one input object the world steps with; clicks name a world point the
// game turns into an autopilot target.
import { KEYS } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

function keyMatches(event, names) {
  return names.includes(event.code);
}

export function createInput(canvas, getCamera) {
  const keys = new Set();
  const input = {
    thrustX: 0,
    thrustY: 0,
    brake: false,
    scan: false,
    refuel: false,
    repair: false,
    sell: false,
    map: false,
    clicked: null, // { x, y } in world coordinates, consumed by the game
    pressed: new Set(), // edge-triggered actions, consumed by the game
  };
  let mapWasDown = false;

  function onKeyDown(event) {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (keyMatches(event, KEYS.confirm)) input.pressed.add(ACTION_CONFIRM);
    if (keyMatches(event, KEYS.pause)) input.pressed.add(ACTION_PAUSE);
    if (event.code === 'KeyR') input.pressed.add(ACTION_RESTART);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onBlur() {
    keys.clear();
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const camera = getCamera();
    const sx = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.clicked = {
      x: camera.x + sx / camera.scale,
      y: camera.y + sy / camera.scale,
    };
    input.pressed.add(ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  input.poll = () => {
    const left = KEYS.thrustLeft.some((code) => keys.has(code));
    const right = KEYS.thrustRight.some((code) => keys.has(code));
    const up = KEYS.thrustUp.some((code) => keys.has(code));
    const down = KEYS.thrustDown.some((code) => keys.has(code));
    input.thrustX = (right ? 1 : 0) - (left ? 1 : 0);
    input.thrustY = (down ? 1 : 0) - (up ? 1 : 0);
    input.brake = KEYS.brake.some((code) => keys.has(code));
    input.scan = KEYS.scan.some((code) => keys.has(code));
    const mapDown = KEYS.map.some((code) => keys.has(code));
    if (mapDown && !mapWasDown) input.map = !input.map;
    mapWasDown = mapDown;
  };

  input.consume = (action) => {
    if (!input.pressed.has(action)) return false;
    input.pressed.delete(action);
    return true;
  };

  input.consumeClick = () => {
    const point = input.clicked;
    input.clicked = null;
    return point;
  };

  const edges = new Map();
  function takeEdge(name) {
    const codes = { refuel: KEYS.refuel, repair: KEYS.repair, sell: KEYS.sell }[name];
    const down = codes.some((code) => keys.has(code));
    const was = edges.get(name) || false;
    edges.set(name, down);
    return down && !was;
  }

  input.edge = (name) => takeEdge(name);

  return input;
}
