export const BOARD_SIZE = 600;
export const RAIL_W = 36;
export const PLAY_MIN = RAIL_W;
export const PLAY_MAX = BOARD_SIZE - RAIL_W;
export const POCKET_R = 25;
export const PUCK_R = 15.5;
export const STRIKER_R = 20.5;
export const BASELINE_Y_BOTTOM = 478;
export const BASELINE_Y_TOP = 122;
export const BASELINE_X_MIN = 132;
export const BASELINE_X_MAX = 468;

export const POCKETS = [
  { x: PLAY_MIN + 18, y: PLAY_MIN + 18 },
  { x: PLAY_MAX - 18, y: PLAY_MIN + 18 },
  { x: PLAY_MIN + 18, y: PLAY_MAX - 18 },
  { x: PLAY_MAX - 18, y: PLAY_MAX - 18 }
];

export function buildInitialRack(mode, stage) {
  const cx = 300;
  const cy = 300;
  const discs = [];
  const countPerSide = mode === "disc" ? (stage?.piecesDisc || 6) : 9;
  const includeQueen = mode !== "disc";

  if (includeQueen) {
    discs.push({ id: "queen", type: "queen", x: cx, y: cy, vx: 0, vy: 0, r: PUCK_R, pocketed: false });
  }

  const ring1Dist = PUCK_R * 2.06;
  const ring2Dist = PUCK_R * 4.12;
  let p1Added = 0;
  let p2Added = 0;

  for (let i = 0; i < 6; i++) {
    if (p1Added >= countPerSide && p2Added >= countPerSide) break;
    const ang = (i * Math.PI) / 3;
    const type = i % 2 === 0 && p1Added < countPerSide ? "p1" : p2Added < countPerSide ? "p2" : "p1";
    if (type === "p1") p1Added++;
    else p2Added++;
    discs.push({
      id: `r1_${i}`,
      type,
      x: cx + Math.cos(ang) * ring1Dist,
      y: cy + Math.sin(ang) * ring1Dist,
      vx: 0,
      vy: 0,
      r: PUCK_R,
      pocketed: false
    });
  }

  for (let i = 0; i < 12; i++) {
    if (p1Added >= countPerSide && p2Added >= countPerSide) break;
    const ang = (i * Math.PI) / 6;
    const type = i % 2 === 0 && p1Added < countPerSide ? "p1" : p2Added < countPerSide ? "p2" : "p1";
    if (type === "p1") p1Added++;
    else p2Added++;
    discs.push({
      id: `r2_${i}`,
      type,
      x: cx + Math.cos(ang) * ring2Dist,
      y: cy + Math.sin(ang) * ring2Dist,
      vx: 0,
      vy: 0,
      r: PUCK_R,
      pocketed: false
    });
  }

  return { discs, totalPerPlayer: countPerSide };
}

export function stepMatchPhysics(m, sfx) {
  if (!m || m.phase !== "moving") return { settled: false };

  const subSteps = 6;
  const friction = Math.pow(0.9905, 1 / subSteps);
  const bodies = [...m.discs.filter((d) => !d.pocketed), m.striker];

  for (let s = 0; s < subSteps; s++) {
    for (const b of bodies) {
      b.x += b.vx / subSteps;
      b.y += b.vy / subSteps;
      b.vx *= friction;
      b.vy *= friction;

      if (b.x - b.r < PLAY_MIN) {
        b.x = PLAY_MIN + b.r;
        b.vx = Math.abs(b.vx) * 0.86;
      } else if (b.x + b.r > PLAY_MAX) {
        b.x = PLAY_MAX - b.r;
        b.vx = -Math.abs(b.vx) * 0.86;
      }

      if (b.y - b.r < PLAY_MIN) {
        b.y = PLAY_MIN + b.r;
        b.vy = Math.abs(b.vy) * 0.86;
      } else if (b.y + b.r > PLAY_MAX) {
        b.y = PLAY_MAX - b.r;
        b.vy = -Math.abs(b.vy) * 0.86;
      }
    }

    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;

        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            const restitution = 0.95;
            const massA = a === m.striker ? 1.55 : 1.0;
            const massB = b === m.striker ? 1.55 : 1.0;
            const imp = (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);

            a.vx -= (imp / massA) * nx;
            a.vy -= (imp / massA) * ny;
            b.vx += (imp / massB) * nx;
            b.vy += (imp / massB) * ny;

            if (s === 0 && Math.abs(velAlongNormal) > 2.2 && sfx) {
              sfx.playCollision(Math.min(1, Math.abs(velAlongNormal) / 22));
            }
          }
        }
      }
    }
  }

  for (const p of POCKETS) {
    for (const d of m.discs) {
      if (!d.pocketed && Math.hypot(d.x - p.x, d.y - p.y) < POCKET_R - 2) {
        d.pocketed = true;
        d.vx = 0;
        d.vy = 0;
        if (sfx) sfx.playPocket();
        recordPottedDisc(m, d);
      }
    }
    if (m.striker.x > 0 && Math.hypot(m.striker.x - p.x, m.striker.y - p.y) < POCKET_R - 1) {
      m.striker.vx = 0;
      m.striker.vy = 0;
      m.striker.x = -200;
      m.strikerFouledThisTurn = true;
      if (sfx) sfx.playPocket();
    }
  }

  const anyMoving = bodies.some((b) => Math.hypot(b.vx, b.vy) > 0.14);
  if (!anyMoving) {
    for (const b of bodies) {
      b.vx = 0;
      b.vy = 0;
    }
    return { settled: true };
  }

  return { settled: false };
}

function recordPottedDisc(m, disc) {
  const activeTurn = m.turn; // "p1" or "p2"
  if (m.mode === "freestyle") {
    const pts = disc.type === "queen" ? 50 : disc.type === "p1" ? 20 : 10;
    if (activeTurn === "p1") m.p1Score += pts;
    else m.p2Score += pts;
    m.turnPottedOwn = true;
  } else if (disc.type === "queen") {
    m.queenPendingCoverBy = activeTurn;
    m.turnPottedQueen = true;
  } else if (disc.type === "p1") {
    m.p1Score++;
    if (activeTurn === "p1") {
      m.turnPottedOwn = true;
      if (m.queenPendingCoverBy === "p1") {
        m.queenPendingCoverBy = null;
        m.p1Score += 2;
      }
    } else {
      m.turnPottedOpponent = true;
    }
  } else if (disc.type === "p2") {
    m.p2Score++;
    if (activeTurn === "p2") {
      m.turnPottedOwn = true;
      if (m.queenPendingCoverBy === "p2") {
        m.queenPendingCoverBy = null;
        m.p2Score += 2;
      }
    } else {
      m.turnPottedOpponent = true;
    }
  }
}

export function resolveShotOutcome(m) {
  const activeTurn = m.turn;
  const otherTurn = activeTurn === "p1" ? "p2" : "p1";

  if (m.queenPendingCoverBy === activeTurn && !m.turnPottedOwn) {
    const q = m.discs.find((d) => d.type === "queen");
    if (q) {
      q.pocketed = false;
      q.x = 300;
      q.y = 300;
      q.vx = 0;
      q.vy = 0;
    }
    m.queenPendingCoverBy = null;
  }

  if (m.strikerFouledThisTurn) {
    const pottedOwn = m.discs.find((d) => d.type === activeTurn && d.pocketed);
    if (pottedOwn) {
      pottedOwn.pocketed = false;
      pottedOwn.x = 300;
      pottedOwn.y = 300;
      pottedOwn.vx = 0;
      pottedOwn.vy = 0;
      if (activeTurn === "p1") m.p1Score = Math.max(0, m.p1Score - 1);
      else m.p2Score = Math.max(0, m.p2Score - 1);
    }
  }

  const p1Left = m.discs.filter((d) => d.type === "p1" && !d.pocketed).length;
  const p2Left = m.discs.filter((d) => d.type === "p2" && !d.pocketed).length;

  let winnerRole = null;
  if (m.mode === "freestyle") {
    if (m.p1Score >= 160 || (p1Left === 0 && p2Left === 0 && m.p1Score >= m.p2Score)) {
      winnerRole = "p1";
    } else if (m.p2Score >= 160 || (p1Left === 0 && p2Left === 0 && m.p2Score > m.p1Score)) {
      winnerRole = "p2";
    }
  } else {
    if (p1Left === 0) winnerRole = "p1";
    else if (p2Left === 0) winnerRole = "p2";
  }

  const keptTurn = !m.strikerFouledThisTurn && (m.turnPottedOwn || m.turnPottedQueen);
  const nextTurn = keptTurn ? activeTurn : otherTurn;

  return {
    winnerRole,
    nextTurn,
    discs: m.discs,
    p1Score: m.p1Score,
    p2Score: m.p2Score
  };
}
