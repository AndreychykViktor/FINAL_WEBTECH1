// Senzory na mobile: naklonenie doľava = riešenie, dve krátke zatrasenia = reset.

const TILT_ANGLE = 30;         // skutočný náklon (°), pri ktorom sa zobrazí riešenie
const TILT_RELEASE = 10;       // po návrate pod túto hodnotu sa gesto znovu "nabije"
const TILT_HOLD_MS = 250;      // náklon musí chvíľu trvať (nie náhodné myknutie)

const SHAKE_FORCE = 14;        // m/s² bez gravitácie – nad touto hodnotou sa zariadenie trasie
const SHAKE_QUIET_MS = 150;    // toľko ms pod prahom = jedno zatrasenie skončilo
const SHAKE_MAX_MS = 600;      // dlhšie trasenie už nie je "krátke" zatrasenie
const SHAKE_PAIR_MS = 1000;    // max. pauza medzi prvým a druhým zatrasením
const COOLDOWN_MS = 1500;      // po resete sa chvíľu ďalšie trasenie ignoruje
const GRAVITY_FILTER = 0.8;    // dolnopriepustný filter na odhad gravitácie

const DEG = Math.PI / 180;

// O koľko stupňov je obrazovka naklonená doľava (pravý okraj hore), záporné = doprava.
// Počíta sa z celej orientácie (matica rotácie podľa W3C DeviceOrientation), nie len z gamma,
// takže funguje pri držaní na výšku, na šírku aj hore nohami.
export function leftTilt(beta, gamma, screenAngle) {
  const b = beta * DEG;
  const g = gamma * DEG;
  const s = screenAngle * DEG;
  // zvislá zložka osi "doprava po obrazovke" vo svetových súradniciach
  const up = -Math.cos(s) * Math.cos(b) * Math.sin(g) - Math.sin(s) * Math.sin(b);
  return Math.asin(Math.max(-1, Math.min(1, up))) / DEG;
}

// Rozpoznávanie dvoch krátkych zatrasení. Jedno zatrasenie = úsek, kde sila prekračuje
// prah, ukončený aspoň SHAKE_QUIET_MS pokojom. Vracia funkciu, ktorá dostáva vzorky.
export function createShakeDetector(onDoubleShake) {
  let shakeStart = 0;      // začiatok prebiehajúceho zatrasenia (0 = žiadne)
  let lastPeak = 0;        // čas poslednej vzorky nad prahom
  let firstShakeEnd = 0;   // koniec prvého krátkeho zatrasenia (0 = žiadne)
  let blockedUntil = 0;

  return function sample(force, now) {
    if (now < blockedUntil) return;
    if (force >= SHAKE_FORCE) {
      if (!shakeStart) shakeStart = now;
      lastPeak = now;
      return;
    }
    if (!shakeStart || now - lastPeak < SHAKE_QUIET_MS) return;

    // zatrasenie práve skončilo
    const start = shakeStart;
    shakeStart = 0;
    if (lastPeak - start > SHAKE_MAX_MS) {
      firstShakeEnd = 0;   // dlhé trasenie sa nepočíta
      return;
    }
    if (firstShakeEnd && start - firstShakeEnd <= SHAKE_PAIR_MS) {
      firstShakeEnd = 0;
      blockedUntil = now + COOLDOWN_MS;
      onDoubleShake();
    } else {
      firstShakeEnd = lastPeak;
    }
  };
}

function screenAngle() {
  if (screen.orientation) return screen.orientation.angle;
  return window.orientation || 0;   // staršie iOS
}

export function initSensors({ onTiltLeft, onDoubleShake, permissionButton, box }) {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (!isTouch || !('DeviceOrientationEvent' in window)) return;
  box.hidden = false;

  let tiltArmed = true;
  let tiltSince = 0;
  let gravity = null;
  const shake = createShakeDetector(onDoubleShake);

  function handleOrientation(e) {
    if (e.beta === null || e.gamma === null) return;
    const now = performance.now();
    const tilt = leftTilt(e.beta, e.gamma, screenAngle());
    if (tilt > TILT_ANGLE && tiltArmed) {
      if (!tiltSince) tiltSince = now;
      if (now - tiltSince > TILT_HOLD_MS) {
        tiltArmed = false;
        tiltSince = 0;
        onTiltLeft();
      }
    } else {
      tiltSince = 0;
      if (tilt < TILT_RELEASE) tiltArmed = true;
    }
  }

  // sila pohybu bez gravitácie; ak ju zariadenie nedáva, gravitácia sa odfiltruje
  function force(e) {
    const a = e.acceleration;
    if (a && a.x !== null) return Math.hypot(a.x, a.y, a.z);
    const raw = e.accelerationIncludingGravity;
    if (!raw || raw.x === null) return 0;
    if (!gravity) gravity = { x: raw.x, y: raw.y, z: raw.z };
    ['x', 'y', 'z'].forEach((k) => { gravity[k] = GRAVITY_FILTER * gravity[k] + (1 - GRAVITY_FILTER) * raw[k]; });
    return Math.hypot(raw.x - gravity.x, raw.y - gravity.y, raw.z - gravity.z);
  }

  function handleMotion(e) {
    shake(force(e), performance.now());
  }

  function start() {
    window.addEventListener('deviceorientation', handleOrientation);
    window.addEventListener('devicemotion', handleMotion);
  }

  // iOS vyžaduje povolenie po kliknutí používateľa
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    permissionButton.hidden = false;
    permissionButton.addEventListener('click', async () => {
      try {
        const results = await Promise.all([
          DeviceOrientationEvent.requestPermission(),
          typeof DeviceMotionEvent.requestPermission === 'function' ? DeviceMotionEvent.requestPermission() : 'granted'
        ]);
        if (results.every((r) => r === 'granted')) {
          permissionButton.hidden = true;
          start();
        }
      } catch {
        permissionButton.textContent = 'Senzory nie sú povolené';
      }
    });
  } else {
    start();
  }
}
