// Starlight Survey: the renderer. One canvas, everything drawn in code:
// the sector, the ship, and the HUD a picture editor can read at a glance
// (resources, the ship's log, the minimap) — the screenshots are judged
// on what they show, so the HUD is part of the game, not an afterthought.
import { TOTAL_PLANETS, VIEW, WORLD } from './config.js';
import { planetPosition } from './sector.js';
import { shipSpeed } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const INK = '#e8ecf4';
const DIM = '#9aa7bd';
const FAINT = '#5d6b82';
const AMBER = '#f5b942';
const GOOD = '#6fd598';
const BAD = '#ff6b5e';
const PANEL = 'rgba(8, 12, 24, 0.78)';
const PANEL_LINE = 'rgba(154, 167, 189, 0.35)';

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width <= maxWidth) {
      line = trial;
    } else {
      if (line !== '') lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0, scale: 1 };

  function updateCamera(state) {
    if (state.mapOpen) {
      camera.scale = Math.min(VIEW.width / WORLD.width, VIEW.height / WORLD.height);
      camera.x = 0;
      camera.y = 0;
      return;
    }
    camera.scale = 1;
    camera.x = state.ship.x - VIEW.width / 2;
    camera.y = state.ship.y - VIEW.height / 2;
    camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, camera.y));
  }

  function toScreen(x, y) {
    return { x: (x - camera.x) * camera.scale, y: (y - camera.y) * camera.scale };
  }

  function drawBackground(state) {
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of state.sector.nebulae) {
      const pos = toScreen(nebula.x, nebula.y);
      const radius = nebula.radius * camera.scale;
      const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, radius);
      gradient.addColorStop(0, `rgba(${nebula.color}, 0.20)`);
      gradient.addColorStop(1, `rgba(${nebula.color}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    const factors = [0.15, 0.4, 0.75];
    for (const star of state.sector.stars) {
      const factor = factors[star.layer];
      const x = (((star.x - camera.x * factor) % VIEW.width) + VIEW.width) % VIEW.width;
      const y = (((star.y - camera.y * factor) % VIEW.height) + VIEW.height) % VIEW.height;
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawOrbitsAndStars(state) {
    for (const system of state.sector.systems) {
      const pos = toScreen(system.x, system.y);
      ctx.strokeStyle = 'rgba(154, 167, 189, 0.18)';
      ctx.lineWidth = 1;
      for (const planet of state.sector.planets) {
        if (planet.star !== system) continue;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, planet.orbitRadius * camera.scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, system.radius * 3);
      gradient.addColorStop(0, system.color);
      gradient.addColorStop(0.35, 'rgba(255, 217, 160, 0.25)');
      gradient.addColorStop(1, 'rgba(255, 217, 160, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, system.radius * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = system.color;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, system.radius * camera.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(system.name.toUpperCase(), pos.x, pos.y - (system.radius + 14) * camera.scale);
    }
  }

  function drawPlanet(state, planet) {
    const pos = planetPosition(planet);
    const screen = toScreen(pos.x, pos.y);
    const radius = planet.radius * camera.scale;
    if (screen.x < -120 || screen.x > VIEW.width + 120 || screen.y < -120 || screen.y > VIEW.height + 120) return;
    const gradient = ctx.createRadialGradient(
      screen.x - radius * 0.35, screen.y - radius * 0.35, radius * 0.1,
      screen.x, screen.y, radius,
    );
    gradient.addColorStop(0, planet.glow);
    gradient.addColorStop(0.55, planet.color);
    gradient.addColorStop(1, '#0a0d16');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = planet.glow;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (planet.ring) {
      ctx.strokeStyle = 'rgba(232, 236, 244, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(screen.x, screen.y, radius * 1.7, radius * 0.45, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (planet.surveyed) {
      ctx.strokeStyle = GOOD;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = GOOD;
      ctx.font = '600 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓ CHARTED', screen.x, screen.y + radius + 22);
    } else {
      ctx.fillStyle = INK;
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(planet.name, screen.x, screen.y + radius + 18);
      ctx.fillStyle = DIM;
      ctx.font = '12px sans-serif';
      ctx.fillText(planet.type, screen.x, screen.y + radius + 34);
    }
    if (planet.scanProgress > 0 && !planet.surveyed) {
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radius + 12, -Math.PI / 2, -Math.PI / 2 + planet.scanProgress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = AMBER;
      ctx.font = '600 12px sans-serif';
      ctx.textAlign = 'center';
      // The minimap sits bottom-left; a label under it is unreadable, so skip it there.
      const labelY = screen.y - radius - 14;
      if (!(screen.x > 0 && screen.x < 240 && labelY > 540)) {
        ctx.fillText(`SCANNING ${Math.round(planet.scanProgress * 100)}%`, screen.x, labelY);
      }
    }
  }

  function drawStation(state, station) {
    const screen = toScreen(station.x, station.y);
    const radius = station.radius * camera.scale;
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(station.angle);
    ctx.strokeStyle = '#c8d2e4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.45, Math.sin(a) * radius * 0.45);
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#8fa3c4';
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '600 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(station.name, screen.x, screen.y + radius + 18);
    ctx.fillStyle = DIM;
    ctx.font = '12px sans-serif';
    ctx.fillText('STATION — FUEL · REPAIRS · TRADE', screen.x, screen.y + radius + 34);
  }

  function drawAsteroids(state) {
    ctx.fillStyle = '#6d7688';
    ctx.strokeStyle = '#3d4454';
    for (const rock of state.sector.asteroids) {
      const screen = toScreen(rock.x, rock.y);
      if (screen.x < -40 || screen.x > VIEW.width + 40 || screen.y < -40 || screen.y > VIEW.height + 40) continue;
      ctx.beginPath();
      for (let i = 0; i < rock.points.length; i += 1) {
        const a = rock.angle + (i / rock.points.length) * Math.PI * 2;
        const r = rock.radius * rock.points[i] * camera.scale;
        const px = screen.x + Math.cos(a) * r;
        const py = screen.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    const screen = toScreen(ship.x, ship.y);
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 12 + Math.random() * 10;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-12 - flicker, 0);
      ctx.lineTo(-12, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#f2f5fa';
    ctx.strokeStyle = '#2b3548';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5b942';
    ctx.beginPath();
    ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.docked) {
      ctx.strokeStyle = GOOD;
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (state.target) {
      const target = state.target;
      const pos = target.kind === 'planet' ? planetPosition(target.ref) : { x: target.ref.x, y: target.ref.y };
      const targetScreen = toScreen(pos.x, pos.y);
      ctx.strokeStyle = AMBER;
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(screen.x, screen.y);
      ctx.lineTo(targetScreen.x, targetScreen.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(targetScreen.x, targetScreen.y, (target.kind === 'planet' ? target.ref.radius : 34) + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBar(x, y, width, label, value, max, color) {
    ctx.fillStyle = DIM;
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 6);
    ctx.fillStyle = 'rgba(154, 167, 189, 0.25)';
    ctx.fillRect(x, y, width, 10);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, (width * value) / max), 10);
    ctx.fillStyle = INK;
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(value)}`, x + width + 26, y + 10);
    ctx.textAlign = 'left';
  }

  function drawHud(state) {
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, VIEW.width, 48);
    ctx.strokeStyle = PANEL_LINE;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(VIEW.width, 48);
    ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.font = '700 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('★ VEIL REACH', 16, 30);
    let x = 190;
    drawBar(x, 26, 120, 'FUEL', state.fuel, 100, state.fuel < 25 ? BAD : '#e8a33d');
    x = 370;
    drawBar(x, 26, 120, 'HULL', state.hull, 100, state.hull < 30 ? BAD : GOOD);
    x = 550;
    ctx.fillStyle = DIM;
    ctx.font = '600 12px sans-serif';
    ctx.fillText('SURVEY', x, 20);
    ctx.fillStyle = INK;
    ctx.font = '700 17px sans-serif';
    ctx.fillText(`${state.surveyedCount} / ${TOTAL_PLANETS}`, x, 38);
    x = 660;
    ctx.fillStyle = DIM;
    ctx.font = '600 12px sans-serif';
    ctx.fillText('DATA', x, 20);
    ctx.fillStyle = INK;
    ctx.font = '700 17px sans-serif';
    ctx.fillText(`${state.data}`, x, 38);
    x = 750;
    ctx.fillStyle = DIM;
    ctx.font = '600 12px sans-serif';
    ctx.fillText('CREDITS', x, 20);
    ctx.fillStyle = INK;
    ctx.font = '700 17px sans-serif';
    ctx.fillText(`${state.credits} cr`, x, 38);
    x = 880;
    ctx.fillStyle = DIM;
    ctx.font = '600 12px sans-serif';
    ctx.fillText('TIME', x, 20);
    ctx.fillStyle = INK;
    ctx.font = '700 17px sans-serif';
    ctx.fillText(formatTime(state.time), x, 38);

    // Ship's log, right side.
    const logX = 972;
    const logW = 292;
    const logY = 60;
    const logH = 470;
    ctx.fillStyle = PANEL;
    ctx.fillRect(logX, logY, logW, logH);
    ctx.strokeStyle = PANEL_LINE;
    ctx.strokeRect(logX, logY, logW, logH);
    ctx.fillStyle = AMBER;
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText("SHIP'S LOG", logX + 12, logY + 22);
    ctx.font = '12px sans-serif';
    const entries = state.log.slice(-11);
    let ly = logY + 46;
    for (const entry of entries) {
      ctx.fillStyle = entry.kind === 'good' ? GOOD : entry.kind === 'bad' ? BAD : entry.kind === 'warn' ? AMBER : DIM;
      const lines = wrapText(ctx, entry.text, logW - 24);
      for (const line of lines) {
        if (ly > logY + logH - 12) break;
        ctx.fillText(line, logX + 12, ly);
        ly += 15;
      }
      ly += 3;
    }

    // Minimap, bottom left.
    const mapW = 210;
    const mapH = 150;
    const mapX = 16;
    const mapY = VIEW.height - mapH - 16;
    ctx.fillStyle = PANEL;
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.strokeStyle = PANEL_LINE;
    ctx.strokeRect(mapX, mapY, mapW, mapH);
    const sx = mapW / WORLD.width;
    const sy = mapH / WORLD.height;
    ctx.fillStyle = '#ffd9a0';
    for (const system of state.sector.systems) {
      ctx.fillRect(mapX + system.x * sx - 1.5, mapY + system.y * sy - 1.5, 3, 3);
    }
    for (const planet of state.sector.planets) {
      const pos = planetPosition(planet);
      ctx.fillStyle = planet.surveyed ? GOOD : planet.color;
      ctx.beginPath();
      ctx.arc(mapX + pos.x * sx, mapY + pos.y * sy, planet.surveyed ? 2 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8fa3c4';
    for (const station of state.sector.stations) {
      ctx.fillRect(mapX + station.x * sx - 3, mapY + station.y * sy - 3, 6, 6);
    }
    ctx.strokeStyle = 'rgba(232, 236, 244, 0.5)';
    ctx.strokeRect(
      mapX + camera.x * sx, mapY + camera.y * sy,
      VIEW.width * sx, VIEW.height * sy,
    );
    ctx.fillStyle = '#ffffff';
    const shipMapX = mapX + state.ship.x * sx;
    const shipMapY = mapY + state.ship.y * sy;
    ctx.beginPath();
    ctx.moveTo(shipMapX, shipMapY - 5);
    ctx.lineTo(shipMapX + 4, shipMapY + 4);
    ctx.lineTo(shipMapX - 4, shipMapY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = DIM;
    ctx.font = '600 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SECTOR MAP  ·  M FOR FULL MAP', mapX + 2, mapY - 6);

    // Contextual hint, bottom centre.
    ctx.font = '600 14px sans-serif';
    ctx.textAlign = 'center';
    let hint = 'WASD / ARROWS thrust · SPACE brake · CLICK a planet to fly there · M map · P pause';
    if (state.docked) hint = 'DOCKED — F refuel · R repair · G sell data · thrust to undock';
    else if (state.scanTarget) hint = 'SCANNING — hold E · stay slow and close';
    else if (state.target) hint = `AUTOPILOT — flying to ${state.target.ref.name}`;
    const hintWidth = ctx.measureText(hint).width;
    ctx.fillStyle = PANEL;
    ctx.fillRect(VIEW.width / 2 - hintWidth / 2 - 14, VIEW.height - 34, hintWidth + 28, 24);
    ctx.fillStyle = INK;
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 17);

    // Toasts.
    ctx.font = '600 14px sans-serif';
    ctx.textAlign = 'center';
    let toastY = 64;
    for (const toast of state.toasts) {
      ctx.fillStyle = toast.kind === 'bad' ? BAD : toast.kind === 'warn' ? AMBER : GOOD;
      ctx.fillText(toast.text, VIEW.width / 2, toastY);
      toastY += 20;
    }
  }

  function drawMapOverlay(state) {
    ctx.fillStyle = 'rgba(4, 6, 13, 0.88)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = INK;
    ctx.font = '700 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SECTOR MAP — THE VEIL REACH', VIEW.width / 2, 48);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText('Click a planet to fly there · M to close', VIEW.width / 2, 72);
    const scale = Math.min((VIEW.width - 120) / WORLD.width, (VIEW.height - 160) / WORLD.height);
    const ox = (VIEW.width - WORLD.width * scale) / 2;
    const oy = 96;
    for (const nebula of state.sector.nebulae) {
      const gradient = ctx.createRadialGradient(
        ox + nebula.x * scale, oy + nebula.y * scale, 0,
        ox + nebula.x * scale, oy + nebula.y * scale, nebula.radius * scale,
      );
      gradient.addColorStop(0, `rgba(${nebula.color}, 0.18)`);
      gradient.addColorStop(1, `rgba(${nebula.color}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(ox + nebula.x * scale, oy + nebula.y * scale, nebula.radius * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const system of state.sector.systems) {
      ctx.fillStyle = system.color;
      ctx.beginPath();
      ctx.arc(ox + system.x * scale, oy + system.y * scale, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(system.name, ox + system.x * scale, oy + system.y * scale - 14);
    }
    for (const planet of state.sector.planets) {
      const pos = planetPosition(planet);
      ctx.fillStyle = planet.surveyed ? GOOD : planet.color;
      ctx.beginPath();
      ctx.arc(ox + pos.x * scale, oy + pos.y * scale, planet.surveyed ? 4 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = planet.surveyed ? GOOD : DIM;
      ctx.font = '11px sans-serif';
      ctx.fillText(planet.name, ox + pos.x * scale, oy + pos.y * scale + 16);
    }
    for (const station of state.sector.stations) {
      ctx.fillStyle = '#8fa3c4';
      ctx.fillRect(ox + station.x * scale - 5, oy + station.y * scale - 5, 10, 10);
      ctx.fillStyle = INK;
      ctx.font = '11px sans-serif';
      ctx.fillText(station.name, ox + station.x * scale, oy + station.y * scale + 20);
    }
    ctx.fillStyle = '#ffffff';
    const shipX = ox + state.ship.x * scale;
    const shipY = oy + state.ship.y * scale;
    ctx.beginPath();
    ctx.moveTo(shipX, shipY - 8);
    ctx.lineTo(shipX + 6, shipY + 6);
    ctx.lineTo(shipX - 6, shipY + 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawPanel(title, lines, accent) {
    const width = 560;
    const height = 120 + lines.length * 30;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    ctx.fillStyle = 'rgba(4, 6, 13, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    ctx.fillStyle = accent;
    ctx.font = '700 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, y + 52);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = INK;
    let ly = y + 92;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, ly);
      ly += 30;
    }
    return { x, y, width, height };
  }

  function draw(state, screen, best) {
    updateCamera(state);
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      drawOrbitsAndStars(state);
      for (const planet of state.sector.planets) drawPlanet(state, planet);
      for (const station of state.sector.stations) drawStation(state, station);
      drawAsteroids(state);
      drawShip(state);
      drawHud(state);
      const titleLines = [
        'Chart all 12 planets of the Veil Reach.',
        'Scan planets for survey data, sell it at stations,',
        'and mind your fuel — the dark between stars is patient.',
        '',
        'WASD / ARROWS thrust · SPACE brake · E scan · CLICK a planet to fly there',
        'F refuel · R repair · G sell data (docked) · M sector map · P pause',
        '',
        'Press ENTER or CLICK to launch',
      ];
      const panel = drawPanel('STARLIGHT SURVEY', titleLines, AMBER);
      if (best > 0) {
        ctx.fillStyle = DIM;
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Best survey so far: ${best} / ${TOTAL_PLANETS}`, VIEW.width / 2, panel.y + panel.height - 18);
      }
      return;
    }
    drawOrbitsAndStars(state);
    for (const planet of state.sector.planets) drawPlanet(state, planet);
    for (const station of state.sector.stations) drawStation(state, station);
    drawAsteroids(state);
    drawShip(state);
    drawHud(state);
    if (state.mapOpen) drawMapOverlay(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['Press P or click to keep flying.'], DIM);
    } else if (screen === SCREEN_OVER) {
      drawPanel('MISSION LOST', [
        state.overReason,
        `Surveyed ${state.surveyedCount} of ${TOTAL_PLANETS} planets · ${state.credits} credits banked`,
        `Time in the Reach: ${formatTime(state.time)}`,
        'Press R to fly again',
      ], BAD);
    } else if (screen === SCREEN_WIN) {
      drawPanel('SECTOR CHARTED', [
        `All ${TOTAL_PLANETS} planets surveyed in ${formatTime(state.time)}.`,
        `Final tally: ${state.survey} survey points · ${state.credits} credits`,
        'The Veil Reach is on the charts. The Meridian flies on.',
        'Press R to survey a new sector',
      ], GOOD);
    }
  }

  return { draw, camera };
}
