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
    const side = Math.max(240, Math.floor(Math.min(rect.width - 12, rect.height - 12)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.style.width = `${side}px`;
    this.canvas.style.height = `${side}px`;
    this.canvas.width = Math.floor(side * dpr);
    this.canvas.height = Math.floor(side * dpr);
  }

  spawnEffect(x, y, color = "#ffd32a", count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.4 + Math.random() * 3.2;
      this.effects.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 3,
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
      p.vx *= 0.94;
      p.vy *= 0.94;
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

  drawBoard(ctx) {
    const S = BOARD_CONFIG.size;
    const min = BOARD_CONFIG.surfaceMin;
    const max = BOARD_CONFIG.surfaceMax;
    const cx = S / 2;
    const cy = S / 2;

    const frameGrad = ctx.createLinearGradient(0, 0, S, S);
    frameGrad.addColorStop(0, "#6e3210");
    frameGrad.addColorStop(0.5, "#3d1906");
    frameGrad.addColorStop(1, "#240d02");
    ctx.fillStyle = frameGrad;
    ctx.fillRect(0, 0, S, S);

    const surfGrad = ctx.createRadialGradient(cx, cy, 30, cx, cy, S * 0.55);
    surfGrad.addColorStop(0, "#f5d79b");
    surfGrad.addColorStop(0.75, "#e6be7a");
    surfGrad.addColorStop(1, "#cfa059");
    ctx.fillStyle = surfGrad;
    ctx.fillRect(min, min, max - min, max - min);

    ctx.strokeStyle = "#4a220b";
    ctx.lineWidth = 4;
    ctx.strokeRect(min, min, max - min, max - min);

    ctx.strokeStyle = "#7c3f1c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.strokeStyle = "#c0392b";
    ctx.stroke();

    this.drawBaseline(ctx, BOARD_CONFIG.p1BaselineY);
    this.drawBaseline(ctx, BOARD_CONFIG.p2BaselineY);

    const pockets = getPockets();
    for (const pk of pockets) {
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, BOARD_CONFIG.pocketRadius + 3, 0, Math.PI * 2);
      ctx.fillStyle = "#5c2b10";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pk.x, pk.y, BOARD_CONFIG.pocketRadius, 0, Math.PI * 2);
      ctx.fillStyle = "#110804";
      ctx.fill();
    }
  }

  drawBaseline(ctx, y) {
    const x1 = BOARD_CONFIG.minBaselineX;
    const x2 = BOARD_CONFIG.maxBaselineX;
    ctx.save();
    ctx.strokeStyle = "#6e3210";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y - 9);
    ctx.lineTo(x2, y - 9);
    ctx.moveTo(x1, y + 9);
    ctx.lineTo(x2, y + 9);
    ctx.stroke();

    for (const bx of [x1, x2]) {
      ctx.beginPath();
      ctx.arc(bx, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = "#c0392b";
      ctx.fill();
      ctx.strokeStyle = "#4a220b";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDisc(ctx, disc, myRole, puckTheme) {
    const r = BOARD_CONFIG.puckRadius;
    ctx.save();
    ctx.beginPath();
    ctx.arc(disc.x, disc.y, r, 0, Math.PI * 2);

    if (disc.owner === "queen") {
      ctx.fillStyle = "#e52521";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fff380";
      ctx.stroke();
    } else if (disc.owner === myRole) {
      const grad = ctx.createRadialGradient(disc.x - 3, disc.y - 3, 2, disc.x, disc.y, r);
      grad.addColorStop(0, puckTheme.secondary);
      grad.addColorStop(1, puckTheme.primary);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    } else {
      const grad = ctx.createRadialGradient(disc.x - 3, disc.y - 3, 2, disc.x, disc.y, r);
      grad.addColorStop(0, "#4b5563");
      grad.addColorStop(1, "#0f172a");
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(disc.x, disc.y, r * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  drawStriker(ctx, striker, strikerTheme) {
    const r = BOARD_CONFIG.strikerRadius;
    ctx.save();
    ctx.beginPath();
    ctx.arc(striker.x, striker.y, r, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(striker.x - 4, striker.y - 4, 3, striker.x, striker.y, r);
    grad.addColorStop(0, strikerTheme.color2);
    grad.addColorStop(1, strikerTheme.color1);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(striker.x, striker.y, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b";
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
    const guideLen = 55 + powerRatio * 145;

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
