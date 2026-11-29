import { STRIKERS, PUCKS } from "./auth.js";
import { BOARD_CONFIG, getPockets } from "./physics.js";

export class BoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.effects = [];
    this.floatingTexts = [];
  }

  fitToContainer(containerEl) {
    if (!this.canvas || !containerEl) return;
    const rect = containerEl.getBoundingClientRect();
    const side = Math.max(240, Math.floor(Math.min(rect.width - 10, rect.height - 10)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.style.width = `${side}px`;
    this.canvas.style.height = `${side}px`;
    this.canvas.width = Math.floor(side * dpr);
    this.canvas.height = Math.floor(side * dpr);
  }

  spawnEffect(x, y, color = "#ffd32a", count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.1 + Math.random() * 2.4;
      this.effects.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 2.5,
        color,
        alpha: 1,
        life: 24 + Math.floor(Math.random() * 10)
      });
    }
  }

  spawnFloatingText(x, y, text, color = "#ffffff") {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      alpha: 1,
      life: 42
    });
  }

  updateEffects() {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const p = this.effects[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.93;
      p.vy *= 0.93;
      p.life -= 1;
      p.alpha = Math.max(0, p.life / 30);
      if (p.life <= 0) this.effects.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 0.7;
      ft.life -= 1;
      ft.alpha = Math.max(0, ft.life / 42);
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  render({
    discs = [],
    striker,
    isAiming = false,
    aimStart = null,
    aimCurrent = null,
    flipBoard = false,
    myRole = "p1",
    p1StrikerId = "redline",
    p1PuckId = "candy"
  }) {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const scale = this.canvas.width / BOARD_CONFIG.size;

    ctx.save();
    ctx.scale(scale, scale);

    this.drawBoard(ctx);

    if (flipBoard) {
      ctx.save();
      ctx.translate(BOARD_CONFIG.size, BOARD_CONFIG.size);
      ctx.rotate(Math.PI);
    }

    const puckTheme = PUCKS.find((p) => p.id === p1PuckId) || PUCKS[0];
    for (const d of discs) {
      if (!d.active) continue;
      this.drawDisc(ctx, d, myRole, puckTheme);
    }

    if (striker && striker.active) {
      const strikerTheme = STRIKERS.find((s) => s.id === p1StrikerId) || STRIKERS[0];
      this.drawStriker(ctx, striker, strikerTheme);
    }

    if (isAiming && aimStart && aimCurrent && striker && striker.active) {
      this.drawAimGuide(ctx, aimStart, aimCurrent);
    }

    for (const p of this.effects) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.font = "900 15px Fredoka, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (flipBoard) {
      ctx.restore();
    }

    ctx.restore();
  }

  drawRoundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  drawBoard(ctx) {
    const S = BOARD_CONFIG.size;
    const min = BOARD_CONFIG.surfaceMin;
    const max = BOARD_CONFIG.surfaceMax;
    const cx = S / 2;
    const cy = S / 2;

    // Outer dark hardwood border with orange corner accents matching photo
    const frameGrad = ctx.createLinearGradient(0, 0, S, S);
    frameGrad.addColorStop(0, "#4a2310");
    frameGrad.addColorStop(0.5, "#331608");
    frameGrad.addColorStop(1, "#1e0c04");
    this.drawRoundRectPath(ctx, 2, 2, S - 4, S - 4, 24);
    ctx.fillStyle = frameGrad;
    ctx.fill();

    // Orange corner guards
    ctx.save();
    ctx.fillStyle = "#ea7b15";
    const corners = [
      { x: 2, y: 2, w: 68, h: 16, r: 10 },
      { x: 2, y: 2, w: 16, h: 68, r: 10 },
      { x: S - 70, y: 2, w: 68, h: 16, r: 10 },
      { x: S - 18, y: 2, w: 16, h: 68, r: 10 },
      { x: 2, y: S - 18, w: 68, h: 16, r: 10 },
      { x: 2, y: S - 70, w: 16, h: 68, r: 10 },
      { x: S - 70, y: S - 18, w: 68, h: 16, r: 10 },
      { x: S - 18, y: S - 70, w: 16, h: 68, r: 10 }
    ];
    for (const c of corners) {
      this.drawRoundRectPath(ctx, c.x, c.y, c.w, c.h, c.r);
      ctx.fill();
    }
    ctx.restore();

    // Warm light maple wood playing surface
    const surfGrad = ctx.createRadialGradient(cx, cy, 25, cx, cy, S * 0.56);
    surfGrad.addColorStop(0, "#e7be89");
    surfGrad.addColorStop(0.7, "#dca96b");
    surfGrad.addColorStop(1, "#c89050");
    this.drawRoundRectPath(ctx, min, min, max - min, max - min, 14);
    ctx.fillStyle = surfGrad;
    ctx.fill();

    // Subtle wood grain lines
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(122, 64, 24, 0.07)";
    ctx.lineWidth = 2;
    for (let gy = min + 14; gy < max; gy += 18) {
      ctx.beginPath();
      ctx.moveTo(min, gy);
      ctx.bezierCurveTo(cx - 110, gy - 5, cx + 110, gy + 5, max, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Inner rim shadow
    this.drawRoundRectPath(ctx, min, min, max - min, max - min, 14);
    ctx.strokeStyle = "#5a2b10";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Center decorative circle
    ctx.beginPath();
    ctx.arc(cx, cy, 76, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(110, 56, 20, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Four rounded rectangular baselines matching photo
    this.drawRoundedBaselineTrack(ctx, BOARD_CONFIG.p1BaselineY, "horizontal");
    this.drawRoundedBaselineTrack(ctx, BOARD_CONFIG.p2BaselineY, "horizontal");
    this.drawRoundedBaselineTrack(ctx, BOARD_CONFIG.p2BaselineY, "vertical-left");
    this.drawRoundedBaselineTrack(ctx, BOARD_CONFIG.p2BaselineY, "vertical-right");

    // Four black corner pockets
    const pockets = getPockets();
    for (const pk of pockets) {
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, BOARD_CONFIG.pocketRadius + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(74, 34, 10, 0.45)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pk.x, pk.y, BOARD_CONFIG.pocketRadius, 0, Math.PI * 2);
      ctx.fillStyle = "#140b07";
      ctx.fill();
    }
  }

  drawRoundedBaselineTrack(ctx, pos, orientation) {
    const x1 = BOARD_CONFIG.minBaselineX;
    const x2 = BOARD_CONFIG.maxBaselineX;
    const y1 = BOARD_CONFIG.p2BaselineY + 8;
    const y2 = BOARD_CONFIG.p1BaselineY - 8;

    ctx.save();
    ctx.strokeStyle = "rgba(105, 52, 18, 0.55)";
    ctx.fillStyle = "#e68a24";
    ctx.lineWidth = 2;

    if (orientation === "horizontal") {
      const h = 18;
      this.drawRoundRectPath(ctx, x1 - 9, pos - h / 2, x2 - x1 + 18, h, h / 2);
      ctx.stroke();

      for (const bx of [x1, x2]) {
        ctx.beginPath();
        ctx.arc(bx, pos, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (orientation === "vertical-left") {
      const x = x1 - 4;
      const w = 18;
      this.drawRoundRectPath(ctx, x - w / 2, y1 - 8, w, y2 - y1 + 16, w / 2);
      ctx.stroke();

      for (const by of [y1, y2]) {
        ctx.beginPath();
        ctx.arc(x, by, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (orientation === "vertical-right") {
      const x = x2 + 4;
      const w = 18;
      this.drawRoundRectPath(ctx, x - w / 2, y1 - 8, w, y2 - y1 + 16, w / 2);
      ctx.stroke();

      for (const by of [y1, y2]) {
        ctx.beginPath();
        ctx.arc(x, by, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawDisc(ctx, disc, myRole, puckTheme) {
    const r = BOARD_CONFIG.puckRadius;
    ctx.save();

    // Drop shadow
    ctx.beginPath();
    ctx.arc(disc.x + 1.5, disc.y + 2, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(disc.x, disc.y, r, 0, Math.PI * 2);

    if (disc.owner === "queen") {
      const qGrad = ctx.createRadialGradient(disc.x - 3, disc.y - 3, 2, disc.x, disc.y, r);
      qGrad.addColorStop(0, "#ff6b6b");
      qGrad.addColorStop(1, "#c91818");
      ctx.fillStyle = qGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffd166";
      ctx.stroke();
    } else if (disc.owner === myRole) {
      // Blue & gold striped disc matching photo
      ctx.save();
      ctx.clip();
      ctx.fillStyle = puckTheme.primary || "#1e88e5";
      ctx.fillRect(disc.x - r, disc.y - r, r * 2, r * 2);
      ctx.fillStyle = puckTheme.secondary || "#ffd43b";
      ctx.fillRect(disc.x - r * 0.42, disc.y - r, r * 0.84, r * 2);
      ctx.restore();

      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#ffe082";
      ctx.stroke();
    } else {
      // Dark charcoal disc matching photo
      const bGrad = ctx.createRadialGradient(disc.x - 3, disc.y - 3, 2, disc.x, disc.y, r);
      bGrad.addColorStop(0, "#3b3f46");
      bGrad.addColorStop(1, "#111317");
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#5c626e";
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(disc.x, disc.y, r * 0.36, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  drawStriker(ctx, striker, strikerTheme) {
    const r = BOARD_CONFIG.strikerRadius;
    ctx.save();

    // Glowing aura around striker like photo
    const aura = ctx.createRadialGradient(striker.x, striker.y, r * 0.5, striker.x, striker.y, r * 1.45);
    aura.addColorStop(0, "rgba(255, 193, 7, 0.38)");
    aura.addColorStop(1, "rgba(255, 111, 0, 0)");
    ctx.beginPath();
    ctx.arc(striker.x, striker.y, r * 1.45, 0, Math.PI * 2);
    ctx.fillStyle = aura;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(striker.x, striker.y, r, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(striker.x - 4, striker.y - 4, 3, striker.x, striker.y, r);
    grad.addColorStop(0, strikerTheme.color2 || "#ffb300");
    grad.addColorStop(1, strikerTheme.color1 || "#e65100");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fff59d";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(striker.x, striker.y, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = "#1b263b";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(striker.x, striker.y, r * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = "#4cc9f0";
    ctx.fill();

    ctx.restore();
  }

  drawAimGuide(ctx, start, current) {
    const dx = start.x - current.x;
    const dy = start.y - current.y;
    const pull = Math.hypot(dx, dy);
    if (pull <= 6) return;

    const angle = Math.atan2(dy, dx);
    const powerRatio = Math.min(1, pull / BOARD_CONFIG.maxPullDist);
    const guideLen = 50 + powerRatio * 135;

    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = powerRatio > 0.75 ? "#ff4757" : "#ffffff";
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(start.x + Math.cos(angle) * guideLen, start.y + Math.sin(angle) * guideLen);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(current.x, current.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 211, 42, 0.75)";
    ctx.fill();
    ctx.restore();
  }
}
