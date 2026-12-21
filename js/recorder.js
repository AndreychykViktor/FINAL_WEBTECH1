// Videozáznam riešenia: hracia plocha sa každý snímok prekreslí do <canvas>,
// z neho sa cez captureStream() a MediaRecorder vytvorí video.

const WIDTH = 1280;
const FPS = 30;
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
    const header = 0.9;                               // pás s názvom úlohy (v jednotkách plochy)
    this.scale = WIDTH / snap.view.width;
    this.header = header;
    this.canvas = document.createElement('canvas');
    this.canvas.width = WIDTH;
    this.canvas.height = Math.round(((snap.view.height + header) * this.scale) / 2) * 2;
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
    this.recorder.start(250);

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
    const { ctx, scale } = this;
    const v = snap.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#f4ede1';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // hlavička: názov úlohy a čas nahrávania
    const seconds = Math.floor((performance.now() - this.startTime) / 1000);
    ctx.fillStyle = '#1d2b36';
    ctx.font = `bold ${Math.round(scale * 0.42)}px system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(`Škrt! – ${this.getTitle()}`, scale * 0.3, (this.header * scale) / 2);
    const timer = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const timerX = this.canvas.width - scale * 0.3;
    const timerY = (this.header * scale) / 2;
    ctx.fillStyle = '#c0392b';
    ctx.textAlign = 'right';
    ctx.fillText(timer, timerX, timerY);
    // červená bodka nahrávania pred časom
    ctx.beginPath();
    ctx.arc(timerX - ctx.measureText(timer).width - scale * 0.25, timerY, scale * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';

    // súradnice plochy -> pixely
    ctx.setTransform(scale, 0, 0, scale, -v.x * scale, (this.header - v.y) * scale);
    roundRect(ctx, snap.area.x, snap.area.y, snap.area.width, snap.area.height, 0.25, '#1d2b36');
    if (snap.tray) roundRect(ctx, snap.tray.x, snap.tray.y, snap.tray.width, snap.tray.height, 0.25, '#e3d5bd');
    if (snap.grid) drawGrid(ctx, snap.grid);
    snap.order.forEach((i) => drawMatch(ctx, snap.matches[i]));
  }
}

function roundRect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawGrid(ctx, { type, cols, rows }) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      ctx.beginPath();
      ctx.arc(type === 'triangle' ? i + j / 2 : i, type === 'triangle' ? (j * Math.sqrt(3)) / 2 : j, 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMatch(ctx, { x, y, a }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((a * Math.PI) / 180);
  ctx.fillStyle = '#e8c07d';
  ctx.beginPath();
  ctx.roundRect(-0.47, -0.045, 0.86, 0.09, 0.03);
  ctx.fill();
  ctx.fillStyle = '#b8281f';
  ctx.beginPath();
  ctx.ellipse(0.39, 0, 0.09, 0.072, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
