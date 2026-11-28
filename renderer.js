import {
  BOARD_SIZE,
  PLAY_MIN,
  PLAY_MAX,
  POCKET_R,
  STRIKER_R,
  BASELINE_Y_BOTTOM,
  BASELINE_Y_TOP,
  BASELINE_X_MIN,
  BASELINE_X_MAX,
  POCKETS
} from "./physics.js";

export function toLocalCoord(x, y, role) {
  if (role === "p2") {
    return { x: BOARD_SIZE - x, y: BOARD_SIZE - y };
  }
  return { x, y };
}

export function toLogicalCoord(lx, ly, role) {
  if (role === "p2") {
    return { x: BOARD_SIZE - lx, y: BOARD_SIZE - ly };
  }
  return { x: lx, y: ly };
}

export function drawCarromBoard(ctx, canvas, m) {
  if (!ctx || !canvas || !m) return;

  ctx.save();
  const scale = canvas.width / BOARD_SIZE;
  ctx.scale(scale, scale);

  // Outer Dark Wooden Frame
  ctx.fillStyle = "#3b1c08";
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  // Inner Warm Maple Playing Surface
  const surfaceGrad = ctx.createRadialGradient(300, 300, 30, 300, 300, 390);
  surfaceGrad.addColorStop(0, "#f2cfa0");
  surfaceGrad.addColorStop(0.65, "#dfb078");
  surfaceGrad.addColorStop(1, "#c48d52");
  ctx.fillStyle = surfaceGrad;
  ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN);

  // Wood Grain
  ctx.strokeStyle = "rgba(120, 62, 18, 0.07)";
  ctx.lineWidth = 2;
  for (let y = PLAY_MIN + 8; y < PLAY_MAX; y += 14) {
    ctx.beginPath();
    ctx.moveTo(PLAY_MIN, y);
    ctx.lineTo(PLAY_MAX, y);
    ctx.stroke();
  }

  // Orange Corner Bumpers
  ctx.fillStyle = "#f97316";
  const bumperLen = 58;
  ctx.fillRect(0, 0, bumperLen, 12);
  ctx.fillRect(0, 0, 12, bumperLen);
  ctx.fillRect(BOARD_SIZE - bumperLen, 0, bumperLen, 12);
  ctx.fillRect(BOARD_SIZE - 12, 0, 12, bumperLen);
  ctx.fillRect(0, BOARD_SIZE - 12, bumperLen, 12);
  ctx.fillRect(0, BOARD_SIZE - bumperLen, 12, bumperLen);
  ctx.fillRect(BOARD_SIZE - bumperLen, BOARD_SIZE - 12, bumperLen, 12);
  ctx.fillRect(BOARD_SIZE - 12, BOARD_SIZE - bumperLen, 12, bumperLen);

  // 4 Corner Pockets
  for (const p of POCKETS) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R + 3, 0, Math.PI * 2);
    ctx.fillStyle = "#4b230a";
    ctx.fill();

    const pGrad = ctx.createRadialGradient(p.x - 4, p.y - 4, 3, p.x, p.y, POCKET_R);
    pGrad.addColorStop(0, "#262626");
    pGrad.addColorStop(1, "#050505");
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2);
    ctx.fillStyle = pGrad;
    ctx.fill();
  }

  // Center Circle & Mandala
  ctx.strokeStyle = "#7c3f16";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(300, 300, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(300, 300, 22, 0, Math.PI * 2);
  ctx.strokeStyle = "#b91c1c";
  ctx.stroke();

  // 4 Baselines
  const baselines = [
    { x1: BASELINE_X_MIN, y1: BASELINE_Y_BOTTOM, x2: BASELINE_X_MAX, y2: BASELINE_Y_BOTTOM },
    { x1: BASELINE_X_MIN, y1: BASELINE_Y_TOP, x2: BASELINE_X_MAX, y2: BASELINE_Y_TOP },
    { x1: BASELINE_Y_TOP, y1: BASELINE_X_MIN, x2: BASELINE_Y_TOP, y2: BASELINE_X_MAX },
    { x1: BASELINE_Y_BOTTOM, y1: BASELINE_X_MIN, x2: BASELINE_Y_BOTTOM, y2: BASELINE_X_MAX }
  ];

  baselines.forEach((bl, idx) => {
    const horiz = idx < 2;
    ctx.strokeStyle = "#6e3712";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (horiz) {
      ctx.moveTo(bl.x1, bl.y1 - 14);
      ctx.lineTo(bl.x2, bl.y2 - 14);
      ctx.moveTo(bl.x1, bl.y1 + 14);
      ctx.lineTo(bl.x2, bl.y2 + 14);
    } else {
      ctx.moveTo(bl.x1 - 14, bl.y1);
      ctx.lineTo(bl.x2 - 14, bl.y2);
      ctx.moveTo(bl.x1 + 14, bl.y1);
      ctx.lineTo(bl.x2 + 14, bl.y2);
    }
    ctx.stroke();

    [
      { x: bl.x1, y: bl.y1 },
      { x: bl.x2, y: bl.y2 }
    ].forEach((endPt) => {
      ctx.beginPath();
      ctx.arc(endPt.x, endPt.y, 15, 0, Math.PI * 2);
      ctx.fillStyle = "#ea580c";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#5c2b0c";
      ctx.stroke();
    });
  });

  // Active Discs
  for (const d of m.discs) {
    if (d.pocketed) continue;
    const pos = toLocalCoord(d.x, d.y, m.role);
    drawPuck(ctx, m, { ...d, x: pos.x, y: pos.y });
  }

  const localSt = toLocalCoord(m.striker.x, m.striker.y, m.role);

  if (m.phase === "aim" && m.turn === m.role && m.isAiming && m.aimPower > 0.05) {
    const aimDots = 8 + (m.strikerStyle?.aim || 8);
    const stepLen = 22;
    for (let i = 1; i <= aimDots; i++) {
      const dist = i * stepLen * (0.5 + m.aimPower * 0.7);
      const px = localSt.x + Math.cos(m.aimAngle) * dist;
      const py = localSt.y + Math.sin(m.aimAngle) * dist;
      if (px < PLAY_MIN || px > PLAY_MAX || py < PLAY_MIN || py > PLAY_MAX) break;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.5, 5.5 - i * 0.25), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${1 - i / (aimDots + 2)})`;
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(localSt.x, localSt.y, STRIKER_R + 10 + m.aimPower * 28, 0, Math.PI * 2);
    ctx.strokeStyle = m.aimPower > 0.75 ? "#ef4444" : "#facc15";
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  if (m.striker.x > 0) {
    drawStriker(ctx, m, { ...m.striker, x: localSt.x, y: localSt.y });
  }

  ctx.restore();
}

function drawPuck(ctx, m, d) {
  ctx.beginPath();
  ctx.arc(d.x + 2, d.y + 3, d.r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);

  if (d.type === "queen") {
    ctx.fillStyle = "#dc2626";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fde047";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 0.52, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  } else if (d.type === "p1") {
    ctx.fillStyle = m.p1Style.p1Primary;
    ctx.fill();
    ctx.fillStyle = m.p1Style.p1Stripe;
    ctx.fillRect(d.x - 4, d.y - d.r + 2, 8, (d.r - 2) * 2);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  } else {
    ctx.fillStyle = m.p1Style.p2Primary;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#94a3b8";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 0.55, 0, Math.PI * 2);
    ctx.strokeStyle = "#64748b";
    ctx.stroke();
  }
}

function drawStriker(ctx, m, st) {
  if (m.phase === "aim" && m.turn === m.role) {
    const aura = ctx.createRadialGradient(st.x, st.y, st.r * 0.6, st.x, st.y, st.r + 11);
    aura.addColorStop(0, "rgba(251, 146, 60, 0.9)");
    aura.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r + 11, 0, Math.PI * 2);
    ctx.fillStyle = aura;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
  ctx.fillStyle = "#fef3c7";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = m.strikerStyle?.ring || "#f59e0b";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(st.x, st.y, st.r * 0.58, 0, Math.PI * 2);
  ctx.strokeStyle = m.strikerStyle?.color || "#ef4444";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(st.x, st.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#10b981";
  ctx.fill();
}
