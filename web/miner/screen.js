// The farm monitor: one live canvas texture with the player's own farm (hashrate and its history, every rig,
// wallet, pool, net per hour, the next halving, the chain status). The bedroom monitor, the desk monitors,
// laptops and the wall screens of the bigger rooms all show it. app.js feeds it from hud() (every 500 ms);
// it redraws at most once a second (twice while the camera is on the screen).
import * as THREE from './vendor/three/three.module.js';

const W = 1024;
const H = 576;
const MONO = '"IBM Plex Mono", ui-monospace, monospace';
const HEAD = '"Barlow Condensed", system-ui, sans-serif';
const C = {
  bg0: '#0a0e13', bg1: '#0f151c', tile: '#121a22', line: '#1f2a35', text: '#ede7db', dim: '#7d8791',
  accent: '#f2a23a', green: '#6fbf8e', blue: '#86a9d6', red: '#e8705f',
};
const HIST = 72; // hashrate samples (one every 5 s: the last 6 minutes)

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export class FarmScreen {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.info = null;
    this.hist = [];
    this.lastSample = 0;
    this.lastDraw = 0;
    this.fast = false; // the camera is on the screen
    this.draw(0);
  }

  // info from app.js; returns true when the texture was redrawn
  set(info, now = performance.now()) {
    this.info = info;
    if (now - this.lastSample >= 5000 || !this.hist.length) {
      this.hist.push(info.hash);
      if (this.hist.length > HIST) this.hist.shift();
      this.lastSample = now;
    }
    if (now - this.lastDraw < (this.fast ? 450 : 950)) return false;
    this.lastDraw = now;
    this.draw(now);
    return true;
  }

  draw(now) {
    const g = this.g;
    const d = this.info;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, C.bg1);
    bg.addColorStop(1, C.bg0);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    // top bar
    g.fillStyle = '#0c1117';
    g.fillRect(0, 0, W, 52);
    g.fillStyle = C.line;
    g.fillRect(0, 52, W, 1);
    const pulse = 0.55 + 0.45 * Math.sin(now / 320);
    g.fillStyle = d && d.idle ? C.red : C.green;
    g.globalAlpha = d ? pulse : 0.4;
    g.beginPath();
    g.arc(30, 26, 7, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    g.font = `600 20px ${MONO}`;
    g.fillStyle = C.accent;
    g.fillText('COBLYN', 48, 33);
    g.fillStyle = C.dim;
    g.fillText('· FARM MONITOR', 130, 33);
    if (!d) return void (this.texture.needsUpdate = true);
    g.textAlign = 'right';
    g.fillStyle = C.dim;
    g.fillText(`${d.room.toUpperCase()} · ${d.season.toUpperCase()}`, W - 28, 33);
    g.textAlign = 'left';

    // hashrate: big number and the history line
    g.font = `500 17px ${MONO}`;
    g.fillStyle = C.dim;
    g.fillText('HASHRATE', 32, 92);
    g.font = `700 84px ${HEAD}`;
    g.fillStyle = C.text;
    g.fillText(d.hashText, 30, 170);
    const hw = g.measureText(d.hashText).width;
    g.font = `600 26px ${MONO}`;
    g.fillStyle = C.accent;
    g.fillText('MH/s', 30 + hw + 12, 170);
    g.font = `500 17px ${MONO}`;
    g.fillStyle = d.net >= 0 ? C.green : C.red;
    g.fillText(`${d.net >= 0 ? '+' : ''}${d.netText} BLK/h`, 32, 202);
    this.chart(g, 32, 222, 470, 118, now);

    // rigs
    const x0 = 548;
    const x1 = W - 32;
    g.font = `500 17px ${MONO}`;
    g.fillStyle = C.dim;
    g.fillText('RIGS', x0, 92);
    g.textAlign = 'right';
    g.fillText(`${d.cardsOn}/${d.cards} CARDS MINING`, x1, 92);
    g.textAlign = 'left';
    const rows = d.rigs.slice(0, 6);
    rows.forEach((r, k) => {
      const y = 108 + k * 40;
      g.fillStyle = k % 2 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.045)';
      rrect(g, x0, y, x1 - x0, 34, 6);
      g.fill();
      g.font = `600 17px ${MONO}`;
      g.fillStyle = C.text;
      g.fillText(`RIG ${String(k + 1).padStart(2, '0')}`, x0 + 12, y + 23);
      const pip = Math.min(18, Math.floor(210 / r.slots) - 4);
      for (let s = 0; s < r.slots; s++) {
        g.fillStyle = s < r.on ? C.green : s < r.filled ? C.accent : '#2a333d';
        rrect(g, x0 + 104 + s * (pip + 4), y + 9, pip, 16, 3);
        g.fill();
      }
      g.textAlign = 'right';
      g.fillStyle = r.on ? C.text : C.dim;
      g.fillText(`${r.mhText} MH/s`, x1 - 12, y + 23);
      g.textAlign = 'left';
    });
    // with few rigs, the network below them
    const ny = 108 + rows.length * 40 + 26;
    if (rows.length <= 3 && d.network) {
      g.fillStyle = C.line;
      g.fillRect(x0, ny - 8, x1 - x0, 1);
      g.font = `500 17px ${MONO}`;
      g.fillStyle = C.dim;
      g.fillText('NETWORK', x0, ny + 20);
      d.network.forEach(([k, v], j) => {
        const yy = ny + 52 + j * 32;
        g.font = `500 17px ${MONO}`;
        g.fillStyle = C.dim;
        g.fillText(k, x0 + 12, yy);
        g.textAlign = 'right';
        g.font = `600 19px ${MONO}`;
        g.fillStyle = C.text;
        g.fillText(v, x1 - 12, yy);
        g.textAlign = 'left';
      });
    }
    if (d.rigs.length > rows.length) {
      g.font = `500 16px ${MONO}`;
      g.fillStyle = C.dim;
      g.fillText(`+${d.rigs.length - rows.length} more rigs`, x0 + 12, 108 + rows.length * 40 + 22);
    }

    // tiles
    const tiles = [
      ['WALLET', d.walletText, 'BLK', C.text],
      ['POOL', d.poolText, 'BLK', C.accent],
      ['HALVING IN', d.halvingText, '', C.blue],
      ['SEASON', d.dayText, '', C.text],
    ];
    const tw = (W - 64 - 3 * 16) / 4;
    tiles.forEach(([label, value, unit, col], k) => {
      const x = 32 + k * (tw + 16);
      const y = 364;
      g.fillStyle = C.tile;
      rrect(g, x, y, tw, 112, 12);
      g.fill();
      g.strokeStyle = C.line;
      g.lineWidth = 1.5;
      g.stroke();
      g.font = `500 16px ${MONO}`;
      g.fillStyle = C.dim;
      g.fillText(label, x + 18, y + 32);
      g.font = `700 46px ${HEAD}`;
      g.fillStyle = col;
      g.fillText(value, x + 18, y + 88, tw - 36 - (unit ? 52 : 0));
      if (unit) {
        const vw = Math.min(g.measureText(value).width, tw - 36 - 52);
        g.font = `600 17px ${MONO}`;
        g.fillStyle = C.dim;
        g.fillText(unit, x + 26 + vw, y + 88);
      }
    });

    // status line: the chain
    const y = 496;
    g.fillStyle = '#0c1117';
    rrect(g, 32, y, W - 64, 52, 12);
    g.fill();
    const [dot, text, sub] = d.idle
      ? [C.red, 'RIGS IDLE', 'the monitoring window ran out: Collect to restart it']
      : d.linked
        ? d.waiting
          ? [C.accent, 'ON CHAIN', `${d.waiting} action${d.waiting === 1 ? '' : 's'} waiting · press Collect to record them`]
          : [C.green, 'ON CHAIN', 'in sync with the realm ✓']
        : [C.dim, 'GUEST', 'moves saved in this browser · connect Adena to play on chain'];
    g.fillStyle = dot;
    g.globalAlpha = d.linked && d.waiting ? pulse : 1;
    g.beginPath();
    g.arc(58, y + 26, 7, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    g.font = `600 18px ${MONO}`;
    g.fillStyle = dot;
    g.fillText(text, 76, y + 32);
    const tw2 = g.measureText(text).width;
    g.fillStyle = C.dim;
    g.font = `500 17px ${MONO}`;
    g.fillText(sub, 76 + tw2 + 16, y + 32, W - 64 - (76 + tw2 + 16) - 16);
    this.texture.needsUpdate = true;
  }

  chart(g, x, y, w, h, now) {
    g.strokeStyle = C.line;
    g.lineWidth = 1;
    for (let k = 0; k <= 3; k++) {
      g.beginPath();
      g.moveTo(x, y + (h * k) / 3 + 0.5);
      g.lineTo(x + w, y + (h * k) / 3 + 0.5);
      g.stroke();
    }
    const v = this.hist;
    if (!v.length) return;
    const hi = Math.max(...v) * 1.15 || 1;
    const lo = Math.min(...v) * 0.85;
    const span = Math.max(hi - lo, hi * 0.05);
    const px = (k) => x + (v.length === 1 ? w : (k / (v.length - 1)) * w);
    const py = (val) => y + h - ((val - lo) / span) * h;
    const fill = g.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, 'rgba(111,191,142,0.35)');
    fill.addColorStop(1, 'rgba(111,191,142,0)');
    g.beginPath();
    g.moveTo(px(0), y + h);
    v.forEach((val, k) => g.lineTo(px(k), py(val)));
    g.lineTo(px(v.length - 1), y + h);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.beginPath();
    v.forEach((val, k) => (k ? g.lineTo(px(k), py(val)) : g.moveTo(px(k), py(val))));
    g.strokeStyle = C.green;
    g.lineWidth = 3;
    g.stroke();
    const lx = px(v.length - 1);
    const ly = py(v[v.length - 1]);
    g.fillStyle = C.green;
    g.globalAlpha = 0.25 + 0.25 * Math.sin(now / 320);
    g.beginPath();
    g.arc(lx, ly, 13, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    g.beginPath();
    g.arc(lx, ly, 5, 0, Math.PI * 2);
    g.fill();
  }
}

// ---------- the garage whiteboard ----------
// The farm's log in marker: the last season days (rigs, cards, hashrate, written down once a day), a hand-drawn
// hashrate line, a sticky note with the next badge and a note at the bottom that follows the farm (rigs stopped,
// a halving close, or the usual reminder). Redrawn only when what it shows changes.
const HAND = '"Caveat", "Comic Sans MS", cursive';
const INK = { blue: '#2456a6', red: '#c0352b', green: '#2f7d45', dark: '#24282e', ghost: 'rgba(60,70,80,0.08)' };
const BW = 1024;
const BH = 720;
export class FarmBoard {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = BW;
    this.canvas.height = BH;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.key = '';
    this.info = null;
    this.draw();
    // the marker font comes from the web: draw again once it is there
    document.fonts?.load(`700 48px ${HAND}`).then(() => { this.key = ''; this.set(this.info); }, () => {});
  }

  set(info) {
    if (!info) return;
    this.info = info;
    const key = JSON.stringify([info.log, info.note, info.next, info.hashText]);
    if (key === this.key) return;
    this.key = key;
    this.draw();
  }

  // a line of marker text, a little off the ruler like a hand writes it; with maxW the size shrinks until it fits
  hand(text, x, y, size, color, tilt = 0, weight = 700, maxW = Infinity) {
    if (maxW < Infinity) {
      this.g.font = `${weight} ${size}px ${HAND}`;
      const w = this.g.measureText(text).width;
      if (w > maxW) size = Math.floor((size * maxW) / w);
    }
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.font = `${weight} ${size}px ${HAND}`;
    g.fillStyle = color;
    g.fillText(text, 0, 0);
    g.restore();
    g.font = `${weight} ${size}px ${HAND}`;
    return g.measureText(text).width;
  }

  draw() {
    const g = this.g;
    const d = this.info;
    // the board: off-white with faint smears of old, wiped writing
    g.fillStyle = '#f3f4ef';
    g.fillRect(0, 0, BW, BH);
    let s = 3;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 9; k++) {
      g.fillStyle = INK.ghost;
      g.beginPath();
      g.ellipse(80 + rnd() * 860, 80 + rnd() * 560, 60 + rnd() * 120, 14 + rnd() * 22, rnd() - 0.5, 0, Math.PI * 2);
      g.fill();
    }
    this.hand('3 × Spark = 24 MH/s ?', 560, 640, 30, 'rgba(40,50,60,0.10)', -0.04, 500); // half wiped
    // title, underlined twice
    const tw = this.hand('GARAGE FARM · LOG', 40, 74, 58, INK.blue, -0.012);
    g.strokeStyle = INK.blue;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(42, 90);
    g.bezierCurveTo(200, 96, 380, 84, 40 + tw, 92);
    g.moveTo(60, 100);
    g.bezierCurveTo(220, 106, 360, 96, 20 + tw, 102);
    g.stroke();
    if (!d) return void (this.texture.needsUpdate = true);
    // the days, newest last
    const rows = d.log.slice(-4);
    rows.forEach((r, k) => {
      const y = 160 + k * 62;
      const tilt = (k % 2 ? 0.008 : -0.006);
      this.hand(`Day ${r.day}`, 46, y, 42, INK.dark, tilt);
      this.hand(`${r.rigs} rig${r.rigs === 1 ? '' : 's'}`, 190, y, 42, INK.dark, tilt);
      this.hand(`${r.cards} card${r.cards === 1 ? '' : 's'}`, 330, y, 42, INK.dark, tilt);
      const prev = k ? rows[k - 1].hash : (d.log[d.log.length - rows.length - 1]?.hash ?? null);
      const up = prev === null ? null : r.hash > prev * 1.001 ? true : r.hash < prev * 0.999 ? false : null;
      const col = up === true ? INK.green : up === false ? INK.red : INK.dark;
      const w = this.hand(`${r.hashText} MH/s`, 500, y, 42, col, tilt);
      if (up !== null) this.hand(up ? '↑' : '↓', 510 + w, y, 42, col, 0);
      const end = 500 + w + (up !== null ? 40 : 0); // after the number and its arrow
      if (k === rows.length - 1 && r.today) this.hand('← today', Math.max(720, end + 16), y, 34, INK.blue, -0.03, 500, BW - 24 - Math.max(720, end + 16));
    });
    // the hashrate by day, hand-drawn, with a little frame
    const cx = 50;
    const cy = 430;
    const cw = 470;
    const ch = 190;
    g.strokeStyle = INK.dark;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + 2, cy + ch);
    g.lineTo(cx + cw, cy + ch - 3);
    g.stroke();
    this.hand('MH/s', cx + 8, cy + 20, 26, INK.dark, 0, 500);
    this.hand('days', cx + cw - 60, cy + ch + 30, 26, INK.dark, 0, 500);
    const pts = d.log.map((r) => r.hash);
    if (pts.length >= 2) {
      const hi = Math.max(...pts) * 1.1 || 1;
      const lo = Math.min(...pts) * 0.8;
      const px = (k) => cx + 24 + (k / (pts.length - 1)) * (cw - 50);
      const py = (v) => cy + ch - 14 - ((v - lo) / (hi - lo || 1)) * (ch - 40);
      g.strokeStyle = INK.red;
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.beginPath();
      pts.forEach((v, k) => (k ? g.lineTo(px(k), py(v) + (k % 2 ? 2 : -2)) : g.moveTo(px(k), py(v))));
      g.stroke();
      g.fillStyle = INK.red;
      pts.forEach((v, k) => { g.beginPath(); g.arc(px(k), py(v), 6, 0, Math.PI * 2); g.fill(); });
    } else {
      this.hand('the line grows day by day', cx + 40, cy + ch / 2 + 10, 34, 'rgba(36,40,46,0.55)', -0.02, 500);
    }
    // sticky note with a magnet: the next badge
    g.save();
    g.translate(780, 470);
    g.rotate(0.05);
    g.fillStyle = 'rgba(0,0,0,0.10)';
    g.fillRect(-104, -86, 216, 186);
    g.fillStyle = '#ffe680';
    g.fillRect(-110, -92, 216, 186);
    g.fillStyle = '#c0352b';
    g.beginPath();
    g.arc(-2, -84, 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.arc(-6, -88, 4, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // up to three lines (badge, threshold, what is left), each shrunk to the note's width if a long value needs it
    const NOTE_W = 178;
    const [n1, ...rest] = d.next;
    this.hand(n1, 688, 436, 40, INK.dark, 0.05, 700, NOTE_W);
    rest.slice(0, 2).forEach((t, k) => this.hand(t, 684 - k * 3, 484 + k * 44, 34, INK.dark, 0.05, 500, NOTE_W));
    // the note at the bottom: what the farm needs now
    this.hand(d.note[0], 46, 700, 40, INK[d.note[1]] ?? INK.green, -0.012, 700, BW - 90);
    this.texture.needsUpdate = true;
  }
}
