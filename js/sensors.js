// Senzory na mobile: naklonenie doľava = riešenie, dve krátke zatrasenia = reset.

const TILT_ANGLE = -40;        // gamma (°) – naklonenie doľava pri držaní na výšku
const TILT_RELEASE = -15;      // po návrate nad túto hodnotu sa gesto znovu "nabije"
const TILT_HOLD_MS = 250;
const SHAKE_FORCE = 14;        // m/s² bez gravitácie
const SHAKE_GAP_MS = 200;      // minimálny odstup dvoch zatrasení
const SHAKE_WINDOW_MS = 1200;  // dve zatrasenia musia prísť v tomto čase
const COOLDOWN_MS = 1500;

export function initSensors({ onTiltLeft, onDoubleShake, permissionButton, box }) {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (!isTouch || !('DeviceOrientationEvent' in window)) return;
  box.hidden = false;

  let tiltArmed = true;
  let tiltSince = 0;
  let shakes = [];
  let lastAction = 0;
  let lastGravity = null;

  const portrait = () => {
    const angle = screen.orientation ? screen.orientation.angle : window.orientation || 0;
    return angle === 0 || angle === 180;
  };

  function handleOrientation(e) {
    if (e.gamma === null || !portrait()) return;
    const now = performance.now();
    if (e.gamma < TILT_ANGLE && tiltArmed) {
      if (!tiltSince) tiltSince = now;
      if (now - tiltSince > TILT_HOLD_MS) {
        tiltArmed = false;
        tiltSince = 0;
        onTiltLeft();
      }
    } else {
      tiltSince = 0;
      if (e.gamma > TILT_RELEASE) tiltArmed = true;
    }
  }

  function force(e) {
    const a = e.acceleration;
    if (a && a.x !== null) return Math.hypot(a.x, a.y, a.z);
    // zariadenia bez "acceleration": zmena vrátane gravitácie
    const g = e.accelerationIncludingGravity;
    if (!g || g.x === null) return 0;
    const prev = lastGravity;
    lastGravity = { x: g.x, y: g.y, z: g.z };
    return prev ? Math.hypot(g.x - prev.x, g.y - prev.y, g.z - prev.z) : 0;
  }

  function handleMotion(e) {
    const now = performance.now();
    if (now - lastAction < COOLDOWN_MS || force(e) < SHAKE_FORCE) return;
    shakes = shakes.filter((t) => now - t < SHAKE_WINDOW_MS);
    if (shakes.length && now - shakes[shakes.length - 1] < SHAKE_GAP_MS) return;
    shakes.push(now);
    if (shakes.length >= 2) {
      shakes = [];
      lastAction = now;
      onDoubleShake();
    }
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
