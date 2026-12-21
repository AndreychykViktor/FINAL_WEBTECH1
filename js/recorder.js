// Videozáznam riešenia: hracia plocha sa každý snímok prekreslí do <canvas>,
// z neho sa cez captureStream() a MediaRecorder vytvorí video.

import { STICK, HEAD, GRID_DOT_RADIUS, BOARD_RADIUS, gridPoints } from './shapes.js';

const WIDTH = 1280;
const FPS = 30;
const TIMESLICE_MS = 250;        // ako často MediaRecorder odovzdá kúsok videa
// hlavička videa (v jednotkách plochy): výška pásu, veľkosť písma, okraj, bodka nahrávania
const HEADER = { height: 0.9, font: 0.42, padding: 0.3, dotRadius: 0.12, dotGap: 0.25 };

// farby sa berú z CSS premenných (css/style.css), aby video vyzeralo ako hra
function themeColors() {
  const css = getComputedStyle(document.documentElement);
  const value = (name) => css.getPropertyValue(name).trim();
  return {
    background: value('--bg'),
    text: value('--ink'),
    accent: value('--accent'),
    board: value('--board'),
    tray: value('--tray'),
    gridDot: value('--grid-dot'),
    wood: value('--wood')
  };
}
const TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];

export function recordingSupported() {
  return typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
}

export class Recorder {
  constructor(getSnapshot, getTitle) {
    this.getSnapshot = getSnapshot;
    this.getTitle = getTitle;
    this.recorder = null;
    this.frame = null;
  }

  get active() {
    return this.recorder !== null;
  }

  start() {
    const snap = this.getSnapshot();
    this.scale = WIDTH / snap.view.width;
    this.colors = themeColors();
    this.canvas = document.createElement('canvas');
    this.canvas.width = WIDTH;
    // výška zaokrúhlená na párne číslo (požiadavka video kodekov)
    this.canvas.height = Math.round(((snap.view.height + HEADER.height) * this.scale) / 2) * 2;
    this.ctx = this.canvas.getContext('2d');
    this.startTime = performance.now();
    this.draw();

    const stream = this.canvas.captureStream(FPS);
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    this.mimeType = mimeType || 'video/webm';
    this.chunks = [];
    this.recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    this.recorder.addEventListener('dataavailable', (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    });
    this.recorder.start(TIMESLICE_MS);

    const loop = () => {
      this.draw();
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  // zastaví nahrávanie, Promise vráti { url, extension }
  stop() {
    return new Promise((resolve) => {
      const rec = this.recorder;
      rec.addEventListener('stop', () => {
        cancelAnimationFrame(this.frame);
        this.recorder = null;
        const blob = new Blob(this.chunks, { type: this.mimeType.split(';')[0] });
        resolve({ url: URL.createObjectURL(blob), extension: this.mimeType.includes('mp4') ? 'mp4' : 'webm' });
      }, { once: true });
      this.draw();
      rec.stop();
    });
  }

  draw() {
    const snap = this.getSnapshot();
    const { ctx, scale, colors } = this;
    const v = snap.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // hlavička: názov úlohy a čas nahrávania
    const seconds = Math.floor((performance.now() - this.startTime) / 1000);
    const padding = scale * HEADER.padding;
    const middle = (HEADER.height * scale) / 2;
    ctx.fillStyle = colors.text;
    ctx.font = `bold ${Math.round(scale * HEADER.font)}px system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(`Škrt! – ${this.getTitle()}`, padding, middle);
    const timer = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const timerX = this.canvas.width - padding;
    ctx.fillStyle = colors.accent;
    ctx.textAlign = 'right';
    ctx.fillText(timer, timerX, middle);
    // červená bodka nahrávania pred časom
    ctx.beginPath();
    ctx.arc(timerX - ctx.measureText(timer).width - scale * HEADER.dotGap, middle, scale * HEADER.dotRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';

    // súradnice plochy -> pixely
    ctx.setTransform(scale, 0, 0, scale, -v.x * scale, (HEADER.height - v.y) * scale);
    roundRect(ctx, snap.area, colors.board);
    if (snap.tray) roundRect(ctx, snap.tray, colors.tray);
    if (snap.grid) drawGrid(ctx, snap.grid, colors.gridDot);
    snap.order.forEach((i) => drawMatch(ctx, snap.matches[i], colors));
  }
}

function roundRect(ctx, { x, y, width, height }, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, BOARD_RADIUS);
  ctx.fill();
}

function drawGrid(ctx, grid, color) {
  ctx.fillStyle = color;
  gridPoints(grid).forEach(({ x, y }) => {
    ctx.beginPath();
    ctx.arc(x, y, GRID_DOT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawMatch(ctx, { x, y, a }, colors) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((a * Math.PI) / 180);
  ctx.fillStyle = colors.wood;
  ctx.beginPath();
  ctx.roundRect(STICK.x, STICK.y, STICK.width, STICK.height, STICK.rx);
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.ellipse(HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
