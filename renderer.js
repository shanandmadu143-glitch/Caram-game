import { BOARD_CONFIG, getPockets } from "./physics.js";
import { STRIKERS, PUCKS } from "./auth.js";

export class BoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.particles = [];
    this.floatingTexts = [];
    this.tick = 0;
  }

  fitToContainer(wrapper) {
    if (!wrapper || !this.canvas) return;
    const minSide = Math.min(wrapper.clientWidth - 8, wrapper.clientHeight - 8, 520);
    if (minSide > 160) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.canvas.style.width = `${minSide}px`;
      this.canvas.style.height = `${minSide}px`;
      this.canvas.width = Math.round(BOARD_CONFIG.size * dpr);
      this.canvas.height = Math.round(BOARD_CONFIG.size * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  spawnEffect(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const spd = 1.0 + Math.random() * 1.8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        decay: 0.05 + Math.random() * 0.025,
        radius: 2 + Math.random() * 2.2,
        color
      });
    }
  }

  spawnFloatingText(x, y, text, color = "#ffd32a") {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1,
      vy: -0.85
    });
  }

  updateEffects() {
    this.tick += 1;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= 0.88;
      pt.vy *= 0.88;
      pt.life -= pt.decay;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy;
      ft.life -= 0.022;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  /**
   * Renders the board in logical coordinates, rotating 180° around center when `flipBoard === true` (for `p2`)
   */
  render({ discs, striker, isAiming, aimStart, aimCurrent, flipBoard, myRole, p1StrikerId, p1PuckId }) {
    const ctx = this.ctx;
    if (!ctx) return;

    const S = BOARD_CONFIG.size;
    const F = BOARD_CONFIG.frameWidth;
    const strikerTheme = STRIKERS.find((s) => s.id === p1StrikerId) || STRIKERS[0];
    const puckTheme = PUCKS.find((p) => p.id === p1PuckId) || PUCKS[0];

    ctx.save();
    ctx.clearRect(0, 0, S, S);

    if (flipBoard) {
      ctx.translate(S / 2, S / 2);
      ctx.rotate(Math.PI);
      ctx.translate(-S / 2, -S / 2);
    }

    // Outer wooden frame
    const frameGrad = ctx.createLinearGradient(0, 0, S, S);
    frameGrad.addColorStop(0, "#4d230d");
    frameGrad.addColorStop(0.5, "#2d1306");
    frameGrad.addColorStop(1, "#180802");
    ctx.fillStyle = frameGrad;
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = "rgba(255, 210, 155, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, S - 2, S - 2);

    // Corner brass/amber bumpers
    const bumperSize = 38;
    [
      [0, 0],
      [S - bumperSize, 0],
      [0, S - bumperSize],
      [S - bumperSize, S - bumperSize]
    ].forEach(([bx, by]) => {
      const bGrad = ctx.createLinearGradient(bx, by, bx + bumperSize, by + bumperSize);
      bGrad.addColorStop(0, "#ffb129");
      bGrad.addColorStop(0.5, "#ff7b00");
      bGrad.addColorStop(1, "#b84300");
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx, by, bumperSize, bumperSize);
    });

    // Playing surface wood
    const woodGrad = ctx.createRadialGradient(S / 2, S / 2, 12, S / 2, S / 2, S * 0.72);
    woodGrad.addColorStop(0, "#f5deb9");
    woodGrad.addColorStop(0.62, "#e1ba8d");
    woodGrad.addColorStop(1, "#bf8c5d");
    ctx.fillStyle = woodGrad;
    ctx.fillRect(F, F, S - F * 2, S - F * 2);

    ctx.strokeStyle = "rgba(25, 10, 3, 0.5)";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(F + 1, F + 1, S - F * 2 - 2, S - F * 2 - 2);

    // Subtle wood grain
    ctx.strokeStyle = "rgba(115, 65, 25, 0.08)";
    ctx.lineWidth = 1;
    for (let y = F + 4; y < S - F; y += 6) {
      ctx.beginPath();
      ctx.moveTo(F, y);
      ctx.lineTo(S - F, y);
      ctx.stroke();
    }

    // Corner pockets
    getPockets().forEach((pk) => {
      const pGrad = ctx.createRadialGradient(pk.x - 3, pk.y - 3, 2, pk.x, pk.y, BOARD_CONFIG.pocketRadius);
      pGrad.addColorStop(0, "#2b2b2b");
      pGrad.addColorStop(0.7, "#0c0c0c");
      pGrad.addColorStop(1, "#000000");
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, BOARD_CONFIG.pocketRadius, 0, Math.PI * 2);
      ctx.fillStyle = pGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#5c2e12";
      ctx.stroke();
    });

    // Center mandala rings
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 56, 0, Math.PI * 2);
    ctx.strokeStyle = "#7a4422";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 50, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(192, 57, 43, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.strokeStyle = "rgba(122, 68, 34, 0.25)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(48, 0);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 16, 0, Math.PI * 2);
    ctx.strokeStyle = "#c0392b";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Baselines
    const drawBaseline = (x1, y1, x2, y2, horizontal) => {
      ctx.strokeStyle = "#6e3b1e";
      ctx.lineWidth = 1.4;
      const offset = 11;
      ctx.beginPath();
      if (horizontal) {
        ctx.moveTo(x1, y1 - offset);
        ctx.lineTo(x2, y1 - offset);
        ctx.moveTo(x1, y1 + offset);
        ctx.lineTo(x2, y1 + offset);
      } else {
        ctx.moveTo(x1 - offset, y1);
        ctx.lineTo(x1 - offset, y2);
        ctx.moveTo(x1 + offset, y1);
        ctx.lineTo(x1 + offset, y2);
      }
      ctx.stroke();

      [{ x: x1, y: y1 }, { x: x2, y: y2 }].forEach((pt) => {
        const cGrad = ctx.createRadialGradient(pt.x - 3, pt.y - 3, 1, pt.x, pt.y, offset);
        cGrad.addColorStop(0, "#ffb732");
        cGrad.addColorStop(1, "#d35400");
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, offset, 0, Math.PI * 2);
        ctx.fillStyle = cGrad;
        ctx.fill();
        ctx.strokeStyle = "#5c2c0c";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    };

    drawBaseline(BOARD_CONFIG.minBaselineX, BOARD_CONFIG.p2BaselineY, BOARD_CONFIG.maxBaselineX, BOARD_CONFIG.p2BaselineY, true);
    drawBaseline(BOARD_CONFIG.minBaselineX, BOARD_CONFIG.p1BaselineY, BOARD_CONFIG.maxBaselineX, BOARD_CONFIG.p1BaselineY, true);
    drawBaseline(62, BOARD_CONFIG.minBaselineX, 62, BOARD_CONFIG.maxBaselineX, false);
    drawBaseline(S - 62, BOARD_CONFIG.minBaselineX, S - 62, BOARD_CONFIG.maxBaselineX, false);

    // Render Discs (`myRole` discs rendered in local player's signature theme, opponent's in obsidian)
    for (const d of discs) {
      if (!d.active) continue;
      const isMine = d.owner === myRole;
      ctx.save();
      ctx.translate(d.x, d.y);

      ctx.beginPath();
      ctx.arc(1.8, 2.6, BOARD_CONFIG.puckRadius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, BOARD_CONFIG.puckRadius, 0, Math.PI * 2);
      ctx.clip();
      ctx.rotate(d.spin || 0);

      if (d.owner === "queen") {
        const g = ctx.createRadialGradient(-3.5, -3.5, 1.5, 0, 0, BOARD_CONFIG.puckRadius);
        g.addColorStop(0, "#ff8595");
        g.addColorStop(0.55, "#e11d48");
        g.addColorStop(1, "#6e091f");
        ctx.fillStyle = g;
        ctx.fillRect(-BOARD_CONFIG.puckRadius, -BOARD_CONFIG.puckRadius, BOARD_CONFIG.puckRadius * 2, BOARD_CONFIG.puckRadius * 2);
      } else if (isMine) {
        ctx.fillStyle = puckTheme.primary;
        ctx.fillRect(-BOARD_CONFIG.puckRadius, -BOARD_CONFIG.puckRadius, BOARD_CONFIG.puckRadius * 2, BOARD_CONFIG.puckRadius * 2);
        ctx.fillStyle = puckTheme.secondary;
        ctx.fillRect(-4.5, -BOARD_CONFIG.puckRadius, 9, BOARD_CONFIG.puckRadius * 2);
      } else {
        const g = ctx.createRadialGradient(-3.5, -3.5, 1.5, 0, 0, BOARD_CONFIG.puckRadius);
        g.addColorStop(0, "#64748b");
        g.addColorStop(0.55, "#1e293b");
        g.addColorStop(1, "#090d16");
        ctx.fillStyle = g;
        ctx.fillRect(-BOARD_CONFIG.puckRadius, -BOARD_CONFIG.puckRadius, BOARD_CONFIG.puckRadius * 2, BOARD_CONFIG.puckRadius * 2);
      }

      ctx.beginPath();
      ctx.arc(-3.2, -3.2, BOARD_CONFIG.puckRadius * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, BOARD_CONFIG.puckRadius, 0, Math.PI * 2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = d.owner === "queen" ? "#4c0519" : isMine ? "#0c2461" : "#000000";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, BOARD_CONFIG.puckRadius * 0.52, 0, Math.PI * 2);
      ctx.strokeStyle = d.owner === "queen" ? "rgba(253, 224, 71, 0.8)" : "rgba(255,255,255,0.48)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.restore();
    }

    // Aiming Guide Line & Power Arc (drawn in logical coordinates so it matches physics exactly)
    if (isAiming && aimStart && aimCurrent && striker.active) {
      const dx = aimStart.x - aimCurrent.x;
      const dy = aimStart.y - aimCurrent.y;
      const pull = Math.min(Math.hypot(dx, dy), BOARD_CONFIG.maxPullDist);
      const ratio = pull / BOARD_CONFIG.maxPullDist;
      const angle = Math.atan2(dy, dx);
      const gaugeColor = ratio < 0.4 ? "#2ecc71" : ratio < 0.75 ? "#f1c40f" : "#ff4757";

      ctx.beginPath();
      ctx.arc(striker.x, striker.y, 23, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.strokeStyle = gaugeColor;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -(this.tick * 0.85);
      ctx.beginPath();
      ctx.moveTo(striker.x, striker.y);
      ctx.lineTo(
        striker.x + Math.cos(angle) * (pull * 2.1),
        striker.y + Math.sin(angle) * (pull * 2.1)
      );
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    // Striker
    if (striker && striker.active) {
      ctx.save();
      ctx.translate(striker.x, striker.y);

      const pulse = 1 + Math.sin(this.tick * 0.14) * 0.09;
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, (BOARD_CONFIG.strikerRadius + 7) * pulse);
      aura.addColorStop(0, "rgba(255, 56, 96, 0.9)");
      aura.addColorStop(0.55, "rgba(255, 165, 2, 0.5)");
      aura.addColorStop(1, "rgba(255, 165, 2, 0)");
      ctx.beginPath();
      ctx.arc(0, 0, (BOARD_CONFIG.strikerRadius + 7) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = aura;
      ctx.fill();

      const sGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, BOARD_CONFIG.strikerRadius);
      sGrad.addColorStop(0, "#ffffff");
      sGrad.addColorStop(0.7, "#ffeaa7");
      sGrad.addColorStop(1, "#fdcb6e");
      ctx.beginPath();
      ctx.arc(0, 0, BOARD_CONFIG.strikerRadius, 0, Math.PI * 2);
      ctx.fillStyle = sGrad;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = strikerTheme.color1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, BOARD_CONFIG.strikerRadius * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = "#1e272e";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, BOARD_CONFIG.strikerRadius * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = strikerTheme.color2;
      ctx.fill();

      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
      ctx.restore();
    }

    // Floating Texts (un-flipped so text always reads upright for p2)
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.translate(ft.x, ft.y);
      if (flipBoard) ctx.rotate(Math.PI);
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";
      ctx.fillText(ft.text, 1, 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}
