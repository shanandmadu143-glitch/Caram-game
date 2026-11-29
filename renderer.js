// renderer.js
import { BOARD_CONFIG, POCKETS } from "./physics.js";

export class BoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.particles = [];
    this.floatingTexts = [];
    this.dpr = 1;
  }

  fitToContainer(wrapper) {
    if (!this.canvas || !wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    const size = Math.max(260, Math.min(rect.width || 360, rect.height || 360));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(size * this.dpr);
    this.canvas.height = Math.round(size * this.dpr);
    this.canvas.style.width = `${Math.round(size)}px`;
    this.canvas.style.height = `${Math.round(size)}px`;
  }

  spawnEffect(x, y, color = "#ffd32a", count = 8) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 2.5,
        color,
        alpha: 1,
        life: 18 + Math.floor(Math.random() * 10)
      });
    }
  }

  spawnFloatingText(x, y, text, color = "#ffd32a") {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      alpha: 1,
      vy: -0.9,
      life: 40
    });
  }

  updateEffects() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= 1;
      p.alpha = Math.max(0, p.life / 24);
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y += t.vy;
      t.life -= 1;
      t.alpha = Math.max(0, t.life / 40);
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  drawBoard(ctx) {
    const S = BOARD_CONFIG.size;

    // Outer drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;

    // Outer wooden frame
    const frameGrad = ctx.createLinearGradient(0, 0, S, S);
    frameGrad.addColorStop(0, "#7c421c");
    frameGrad.addColorStop(0.5, "#592b0e");
    frameGrad.addColorStop(1, "#3d1b06");
    ctx.fillStyle = frameGrad;
    this.roundRect(ctx, 10, 10, S - 20, S - 20, 26);
    ctx.fill();
    ctx.restore();

    // Inner maple/oak playing surface
    const pad = 34;
    const innerSize = S - pad * 2;
    const woodGrad = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.68);
    woodGrad.addColorStop(0, "#e5be8b");
    woodGrad.addColorStop(0.65, "#d6a76c");
    woodGrad.addColorStop(1, "#c18e52");
    ctx.fillStyle = woodGrad;
    this.roundRect(ctx, pad, pad, innerSize, innerSize, 16);
    ctx.fill();

    // Subtle horizontal wood grain lines
    ctx.save();
    this.roundRect(ctx, pad, pad, innerSize, innerSize, 16);
    ctx.clip();
    ctx.strokeStyle = "rgba(120, 68, 22, 0.06)";
    ctx.lineWidth = 1.5;
    for (let y = pad + 8; y < pad + innerSize; y += 11) {
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + innerSize, y);
      ctx.stroke();
    }
    ctx.restore();

    // Inner groove border
    ctx.strokeStyle = "rgba(92, 47, 14, 0.35)";
    ctx.lineWidth = 2;
    this.roundRect(ctx, pad + 2, pad + 2, innerSize - 4, innerSize - 4, 15);
    ctx.stroke();

    // Orange corner guards like reference image
    const corners = [
      { x: 10, y: 10, start: Math.PI, end: Math.PI * 1.5, gx: 10, gy: 10, gw: 68, gh: 68, r: 26 },
      { x: S - 10, y: 10, start: Math.PI * 1.5, end: Math.PI * 2, gx: S - 78, gy: 10, gw: 68, gh: 68, r: 26 },
      { x: 10, y: S - 10, start: Math.PI * 0.5, end: Math.PI, gx: 10, gy: S - 78, gw: 68, gh: 68, r: 26 },
      { x: S - 10, y: S - 10, start: 0, end: Math.PI * 0.5, gx: S - 78, gy: S - 78, gw: 68, gh: 68, r: 26 }
    ];

    corners.forEach((c, idx) => {
      ctx.save();
      const guardGrad = ctx.createLinearGradient(c.gx, c.gy, c.gx + c.gw, c.gy + c.gh);
      guardGrad.addColorStop(0, "#ff9f1a");
      guardGrad.addColorStop(1, "#e66c00");
      ctx.fillStyle = guardGrad;
      ctx.beginPath();
      if (idx === 0) {
        ctx.moveTo(10, 74);
        ctx.lineTo(10, 36);
        ctx.quadraticCurveTo(10, 10, 36, 10);
        ctx.lineTo(74, 10);
        ctx.lineTo(74, 24);
        ctx.lineTo(36, 24);
        ctx.quadraticCurveTo(24, 24, 24, 36);
        ctx.lineTo(24, 74);
      } else if (idx === 1) {
        ctx.moveTo(S - 74, 10);
        ctx.lineTo(S - 36, 10);
        ctx.quadraticCurveTo(S - 10, 10, S - 10, 36);
        ctx.lineTo(S - 10, 74);
        ctx.lineTo(S - 24, 74);
        ctx.lineTo(S - 24, 36);
        ctx.quadraticCurveTo(S - 24, 24, S - 36, 24);
        ctx.lineTo(S - 74, 24);
      } else if (idx === 2) {
        ctx.moveTo(10, S - 74);
        ctx.lineTo(10, S - 36);
        ctx.quadraticCurveTo(10, S - 10, 36, S - 10);
        ctx.lineTo(74, S - 10);
        ctx.lineTo(74, S - 24);
        ctx.lineTo(36, S - 24);
        ctx.quadraticCurveTo(24, S - 24, 24, S - 36);
        ctx.lineTo(24, S - 74);
      } else {
        ctx.moveTo(S - 74, S - 10);
        ctx.lineTo(S - 36, S - 10);
        ctx.quadraticCurveTo(S - 10, S - 10, S - 10, S - 36);
        ctx.lineTo(S - 10, S - 74);
        ctx.lineTo(S - 24, S - 74);
        ctx.lineTo(S - 24, S - 36);
        ctx.quadraticCurveTo(S - 24, S - 24, S - 36, S - 24);
        ctx.lineTo(S - 74, S - 24);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Center circle & inner ring
    const cx = S / 2;
    const cy = S / 2;
    ctx.strokeStyle = "rgba(88, 45, 14, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.stroke();

    // Four baselines with double lines & orange end circles
    const minX = BOARD_CONFIG.minBaselineX;
    const maxX = BOARD_CONFIG.maxBaselineX;
    const yBot = BOARD_CONFIG.p1BaselineY;
    const yTop = BOARD_CONFIG.p2BaselineY;
    const xLeft = BOARD_CONFIG.p2BaselineY;
    const xRight = BOARD_CONFIG.p1BaselineY;

    const drawBaselineLine = (x1, y1, x2, y2, offset = 12) => {
      ctx.strokeStyle = "rgba(88, 45, 14, 0.58)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.lineWidth = 1.3;
      if (y1 === y2) {
        const dir = y1 > cy ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x1, y1 + offset * dir);
        ctx.lineTo(x2, y2 + offset * dir);
        ctx.stroke();
      } else {
        const dir = x1 > cx ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x1 + offset * dir, y1);
        ctx.lineTo(x2 + offset * dir, y2);
        ctx.stroke();
      }
    };

    const drawEndCircle = (x, y) => {
      ctx.save();
      const g = ctx.createRadialGradient(x - 3, y - 3, 2, x, y, 16);
      g.addColorStop(0, "#ffb84d");
      g.addColorStop(1, "#d96b00");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "#5c2d0e";
      ctx.stroke();
      ctx.restore();
    };

    // Bottom & Top baselines
    drawBaselineLine(minX, yBot, maxX, yBot, 13);
    drawBaselineLine(minX, yTop, maxX, yTop, 13);
    drawEndCircle(minX, yBot);
    drawEndCircle(maxX, yBot);
    drawEndCircle(minX, yTop);
    drawEndCircle(maxX, yTop);

    // Left & Right baselines
    drawBaselineLine(xLeft, minX, xLeft, maxX, 13);
    drawBaselineLine(xRight, minX, xRight, maxX, 13);
    drawEndCircle(xLeft, minX);
    drawEndCircle(xLeft, maxX);
    drawEndCircle(xRight, minX);
    drawEndCircle(xRight, maxX);

    // Four corner pockets
    for (const p of POCKETS) {
      ctx.save();
      ctx.fillStyle = "#160b05";
      ctx.beginPath();
      ctx.arc(p.x, p.y, BOARD_CONFIG.pocketRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 3;
      ctx.strokeStyle = "#693615";
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 215, 150, 0.22)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, BOARD_CONFIG.pocketRadius - 2.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawDisc(ctx, disc, myRole = "p1") {
    const r = disc.r || BOARD_CONFIG.puckRadius;
    const x = disc.x;
    const y = disc.y;
    const isBlueSide = disc.owner === "p1";
    const isQueen = disc.owner === "queen";

    ctx.save();
    ctx.translate(x, y);

    // Drop shadow
    ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2.5;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);

    if (isQueen) {
      const qGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
      qGrad.addColorStop(0, "#ff5252");
      qGrad.addColorStop(0.6, "#d6001c");
      qGrad.addColorStop(1, "#7a000d");
      ctx.fillStyle = qGrad;
      ctx.fill();
    } else if (isBlueSide) {
      // Blue & white glossy disc like reference image
      ctx.fillStyle = "#1677ff";
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.rotate(disc.spin || 0.55);
      ctx.fillStyle = "#f4f8ff";
      ctx.fillRect(-r, -r * 0.34, r * 2, r * 0.68);
      ctx.restore();
    } else {
      // Dark/Red glossy disc like reference image
      const bGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
      bGrad.addColorStop(0, "#4a2328");
      bGrad.addColorStop(0.65, "#231216");
      bGrad.addColorStop(1, "#0d0708");
      ctx.fillStyle = bGrad;
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.rotate(disc.spin || -0.55);
      ctx.fillStyle = "#c82333";
      ctx.fillRect(-r, -r * 0.26, r * 2, r * 0.52);
      ctx.restore();
    }

    ctx.shadowColor = "transparent";

    // Outer bevel ring
    ctx.lineWidth = 2;
    ctx.strokeStyle = isQueen ? "#ff9aa2" : isBlueSide ? "#91caff" : "#6b272e";
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, 0, Math.PI * 2);
    ctx.stroke();

    // Inner ring
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    // Top-left gloss highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.32, r * 0.24, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawStriker(ctx, striker) {
    if (!striker || !striker.active) return;
    const r = striker.r || BOARD_CONFIG.strikerRadius;
    const x = striker.x;
    const y = striker.y;

    ctx.save();
    ctx.translate(x, y);

    ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;

    const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r);
    grad.addColorStop(0, "#ffeaa7");
    grad.addColorStop(0.45, "#f39c12");
    grad.addColorStop(1, "#9c4200");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = "transparent";

    // Multi-color decorative inner ring like reference image
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "#2ecc71";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 0.75);
    ctx.stroke();

    ctx.strokeStyle = "#e74c3c";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, Math.PI * 0.75, Math.PI * 1.5);
    ctx.stroke();

    ctx.strokeStyle = "#3498db";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawAimGuide(ctx, striker, aimStart, aimCurrent) {
    if (!striker || !striker.active || !aimStart || !aimCurrent) return;
    const dx = aimStart.x - aimCurrent.x;
    const dy = aimStart.y - aimCurrent.y;
    const pullDist = Math.hypot(dx, dy);
    if (pullDist < 6) return;

    const clampedPull = Math.min(pullDist, BOARD_CONFIG.maxPullDist);
    const ratio = clampedPull / BOARD_CONFIG.maxPullDist;
    const angle = Math.atan2(dy, dx);
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);

    ctx.save();

    // Dashed pull circle around striker like reference image
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(striker.x, striker.y, Math.max(48, clampedPull), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Forward power arrow
    const arrowLen = 28 + ratio * 62;
    const tipX = striker.x + ux * arrowLen;
    const tipY = striker.y + uy * arrowLen;

    const arrowGrad = ctx.createLinearGradient(striker.x, striker.y, tipX, tipY);
    arrowGrad.addColorStop(0, "#ff9f1a");
    arrowGrad.addColorStop(1, "#ffeb3b");

    ctx.strokeStyle = arrowGrad;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(striker.x + ux * 18, striker.y + uy * 18);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Arrowhead
    const headAngle = 0.52;
    const headLen = 13;
    ctx.fillStyle = "#ffeb3b";
    ctx.beginPath();
    ctx.moveTo(tipX + ux * 6, tipY + uy * 6);
    ctx.lineTo(
      tipX - Math.cos(angle - headAngle) * headLen,
      tipY - Math.sin(angle - headAngle) * headLen
    );
    ctx.lineTo(
      tipX - Math.cos(angle + headAngle) * headLen,
      tipY - Math.sin(angle + headAngle) * headLen
    );
    ctx.closePath();
    ctx.fill();

    // Forward dotted aim line
    const dotsCount = 16;
    for (let i = 1; i <= dotsCount; i++) {
      const dist = arrowLen + 14 + i * 11;
      const px = striker.x + ux * dist;
      const py = striker.y + uy * dist;
      if (
        px < BOARD_CONFIG.wallLeft + 6 ||
        px > BOARD_CONFIG.wallRight - 6 ||
        py < BOARD_CONFIG.wallTop + 6 ||
        py > BOARD_CONFIG.wallBottom - 6
      ) {
        break;
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Backward pull dots
    for (let i = 1; i <= 8; i++) {
      const dist = 22 + i * 10;
      const px = striker.x - ux * dist;
      const py = striker.y - uy * dist;
      ctx.fillStyle = "rgba(40, 20, 10, 0.55)";
      ctx.beginPath();
      ctx.arc(px, py, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawEffects(ctx) {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const t of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = t.alpha;
      ctx.font = "900 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  render({
    discs = [],
    striker,
    isAiming = false,
    aimStart = null,
    aimCurrent = null,
    flipBoard = false,
    myRole = "p1"
  }) {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const scale = this.canvas.width / BOARD_CONFIG.size;

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, BOARD_CONFIG.size, BOARD_CONFIG.size);

    if (flipBoard) {
      ctx.translate(BOARD_CONFIG.size, BOARD_CONFIG.size);
      ctx.rotate(Math.PI);
    }

    this.drawBoard(ctx);

    for (const d of discs) {
      if (d && d.active) {
        this.drawDisc(ctx, d, myRole);
      }
    }

    if (isAiming) {
      this.drawAimGuide(ctx, striker, aimStart, aimCurrent);
    }

    this.drawStriker(ctx, striker);
    this.drawEffects(ctx);

    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
