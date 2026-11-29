// physics.js
export const BOARD_CONFIG = {
  size: 600,
  framePadding: 28,
  wallLeft: 56,
  wallRight: 544,
  wallTop: 56,
  wallBottom: 544,
  pocketRadius: 23,
  puckRadius: 14,
  strikerRadius: 18,
  p1BaselineY: 486,
  p2BaselineY: 114,
  minBaselineX: 132,
  maxBaselineX: 468,
  maxPullDist: 115,
  powerMultiplier: 0.165,     // Striker shot power අඩු කර ඇත
  maxStrikerSpeed: 18.5,      // උපරිම striker වේගය සීමා කර ඇත
  friction: 0.982,            // සාමාන්‍ය දුරක් ගමන් කර නතර වීමට friction වැඩි කර ඇත
  minSpeed: 0.065,            // ඉක්මනින් සම්පූර්ණයෙන් නතර වීමට minSpeed වැඩි කර ඇත
  restitution: 0.72,          // බිත්ති සහ discs අතර bounce වීම අඩු කර ඇත
  puckMass: 1.15,             // Discs පහසුවෙන් විසි නොවීමට mass වැඩි කර ඇත
  strikerMass: 1.45,          // Striker හා disc අතර අසමතුලිතතාව අඩු කර ඇත
  discHitTransfer: 0.62       // Striker වැදී disc එකකට යන වේගය අඩු කර ඇත
};

export const POCKETS = [
  { x: BOARD_CONFIG.wallLeft + 24, y: BOARD_CONFIG.wallTop + 24 },
  { x: BOARD_CONFIG.wallRight - 24, y: BOARD_CONFIG.wallTop + 24 },
  { x: BOARD_CONFIG.wallLeft + 24, y: BOARD_CONFIG.wallBottom - 24 },
  { x: BOARD_CONFIG.wallRight - 24, y: BOARD_CONFIG.wallBottom - 24 }
];

function safeNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function createInitialDiscs(mode = "Disc Pool", puckCount = 6) {
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  const r = BOARD_CONFIG.puckRadius;
  const spacing = r * 2.12;
  const discs = [];

  if (mode === "Freestyle") {
    const total = Math.max(6, Math.min(19, Number(puckCount) || 9));
    discs.push({ id: "q0", owner: "queen", x: cx, y: cy, vx: 0, vy: 0, spin: 0, r, active: true });
    const ring1 = Math.min(6, total - 1);
    for (let i = 0; i < ring1; i++) {
      const a = (i * Math.PI * 2) / ring1;
      discs.push({
        id: `f_${i}`,
        owner: i % 2 === 0 ? "p1" : "p2",
        x: Number((cx + Math.cos(a) * spacing).toFixed(2)),
        y: Number((cy + Math.sin(a) * spacing).toFixed(2)),
        vx: 0,
        vy: 0,
        spin: 0,
        r,
        active: true
      });
    }
    const rem = total - 1 - ring1;
    for (let i = 0; i < rem; i++) {
      const a = (i * Math.PI * 2) / Math.max(1, rem) + Math.PI / 6;
      discs.push({
        id: `f2_${i}`,
        owner: i % 2 === 0 ? "p2" : "p1",
        x: Number((cx + Math.cos(a) * spacing * 1.95).toFixed(2)),
        y: Number((cy + Math.sin(a) * spacing * 1.95).toFixed(2)),
        vx: 0,
        vy: 0,
        spin: 0,
        r,
        active: true
      });
    }
    return discs;
  }

  const perSide = Math.max(3, Math.min(9, Math.floor((Number(puckCount) || 6) / 2)));
  if (mode === "Carrom") {
    discs.push({ id: "queen", owner: "queen", x: cx, y: cy, vx: 0, vy: 0, spin: 0, r, active: true });
  }

  for (let i = 0; i < perSide; i++) {
    const angle = (i * Math.PI * 2) / perSide;
    discs.push({
      id: `p1_${i}`,
      owner: "p1",
      x: Number((cx + Math.cos(angle) * spacing).toFixed(2)),
      y: Number((cy + Math.sin(angle) * spacing).toFixed(2)),
      vx: 0,
      vy: 0,
      spin: 0,
      r,
      active: true
    });
  }

  for (let i = 0; i < perSide; i++) {
    const angle = (i * Math.PI * 2) / perSide + Math.PI / perSide;
    discs.push({
      id: `p2_${i}`,
      owner: "p2",
      x: Number((cx + Math.cos(angle) * spacing * 1.85).toFixed(2)),
      y: Number((cy + Math.sin(angle) * spacing * 1.85).toFixed(2)),
      vx: 0,
      vy: 0,
      spin: 0,
      r,
      active: true
    });
  }

  return discs;
}

export function findValidStrikerX(desiredX, baselineY, discs = []) {
  const minX = BOARD_CONFIG.minBaselineX;
  const maxX = BOARD_CONFIG.maxBaselineX;
  const clamped = Math.max(minX, Math.min(maxX, safeNum(desiredX, BOARD_CONFIG.size / 2)));
  const by = safeNum(baselineY, BOARD_CONFIG.p1BaselineY);

  const overlapsAt = (x) =>
    (discs || []).some(
      (d) =>
        d &&
        d.active &&
        Math.hypot(x - safeNum(d.x), by - safeNum(d.y)) <
          BOARD_CONFIG.strikerRadius + safeNum(d.r, BOARD_CONFIG.puckRadius) + 2
    );

  if (!overlapsAt(clamped)) return clamped;

  for (let offset = 4; offset <= maxX - minX; offset += 4) {
    const right = clamped + offset;
    if (right <= maxX && !overlapsAt(right)) return right;
    const left = clamped - offset;
    if (left >= minX && !overlapsAt(left)) return left;
  }
  return clamped;
}

function resolveCircleCollision(a, massA, b, massB, hitScale = 1.0) {
  a.x = safeNum(a.x, BOARD_CONFIG.size / 2);
  a.y = safeNum(a.y, BOARD_CONFIG.size / 2);
  a.vx = safeNum(a.vx, 0);
  a.vy = safeNum(a.vy, 0);
  a.r = safeNum(a.r, BOARD_CONFIG.puckRadius);

  b.x = safeNum(b.x, BOARD_CONFIG.size / 2);
  b.y = safeNum(b.y, BOARD_CONFIG.size / 2);
  b.vx = safeNum(b.vx, 0);
  b.vy = safeNum(b.vy, 0);
  b.r = safeNum(b.r, BOARD_CONFIG.puckRadius);

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (!Number.isFinite(dist) || dist <= 0.0001 || dist >= minDist) return null;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;

  const totalMass = massA + massB;
  a.x -= nx * overlap * (massB / totalMass);
  a.y -= ny * overlap * (massB / totalMass);
  b.x += nx * overlap * (massA / totalMass);
  b.y += ny * overlap * (massA / totalMass);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return null;

  const impulse = (-(1 + BOARD_CONFIG.restitution) * velAlongNormal) / (1 / massA + 1 / massB);
  const ix = impulse * nx;
  const iy = impulse * ny;

  // ගැටීමේදී දෙදෙනාගේම විසිවෙන වේගය සාමාන්‍ය මට්ටමකට පාලනය කිරීම
  a.vx = safeNum(a.vx - (ix / massA) * 0.72, 0);
  a.vy = safeNum(a.vy - (iy / massA) * 0.72, 0);
  b.vx = safeNum(b.vx + (ix / massB) * hitScale * 0.85, 0);
  b.vy = safeNum(b.vy + (iy / massB) * hitScale * 0.85, 0);

  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, impact: Math.abs(velAlongNormal) };
}

function checkPocketed(obj) {
  for (const p of POCKETS) {
    if (Math.hypot(safeNum(obj.x) - p.x, safeNum(obj.y) - p.y) < BOARD_CONFIG.pocketRadius - safeNum(obj.r, 14) * 0.25) {
      return p;
    }
  }
  return null;
}

export function stepPhysicsFrame({ striker, discs, turnRole, turnTracker, callbacks = {} }) {
  let anyMoving = false;
  const subSteps = 4;

  striker.x = safeNum(striker.x, BOARD_CONFIG.size / 2);
  striker.y = safeNum(striker.y, BOARD_CONFIG.p1BaselineY);
  striker.vx = safeNum(striker.vx, 0);
  striker.vy = safeNum(striker.vy, 0);
  striker.r = safeNum(striker.r, BOARD_CONFIG.strikerRadius);

  for (const d of discs) {
    if (!d) continue;
    d.x = safeNum(d.x, BOARD_CONFIG.size / 2);
    d.y = safeNum(d.y, BOARD_CONFIG.size / 2);
    d.vx = safeNum(d.vx, 0);
    d.vy = safeNum(d.vy, 0);
    d.r = safeNum(d.r, BOARD_CONFIG.puckRadius);
    d.spin = safeNum(d.spin, 0);
  }

  for (let step = 0; step < subSteps; step++) {
    if (striker.active) {
      striker.x += striker.vx / subSteps;
      striker.y += striker.vy / subSteps;

      if (striker.x - striker.r < BOARD_CONFIG.wallLeft) {
        striker.x = BOARD_CONFIG.wallLeft + striker.r;
        striker.vx = Math.abs(striker.vx) * BOARD_CONFIG.restitution;
      } else if (striker.x + striker.r > BOARD_CONFIG.wallRight) {
        striker.x = BOARD_CONFIG.wallRight - striker.r;
        striker.vx = -Math.abs(striker.vx) * BOARD_CONFIG.restitution;
      }

      if (striker.y - striker.r < BOARD_CONFIG.wallTop) {
        striker.y = BOARD_CONFIG.wallTop + striker.r;
        striker.vy = Math.abs(striker.vy) * BOARD_CONFIG.restitution;
      } else if (striker.y + striker.r > BOARD_CONFIG.wallBottom) {
        striker.y = BOARD_CONFIG.wallBottom - striker.r;
        striker.vy = -Math.abs(striker.vy) * BOARD_CONFIG.restitution;
      }

      const pocket = checkPocketed(striker);
      if (pocket) {
        striker.active = false;
        striker.vx = 0;
        striker.vy = 0;
        turnTracker.strikerFouled = true;
        if (callbacks.onStrikerFoul) callbacks.onStrikerFoul(pocket.x, pocket.y);
      }
    }

    for (const d of discs) {
      if (!d || !d.active) continue;
      d.x += d.vx / subSteps;
      d.y += d.vy / subSteps;
      d.spin = (d.spin + (Math.hypot(d.vx, d.vy) * 0.012) / subSteps) % (Math.PI * 2);

      if (d.x - d.r < BOARD_CONFIG.wallLeft) {
        d.x = BOARD_CONFIG.wallLeft + d.r;
        d.vx = Math.abs(d.vx) * BOARD_CONFIG.restitution;
      } else if (d.x + d.r > BOARD_CONFIG.wallRight) {
        d.x = BOARD_CONFIG.wallRight - d.r;
        d.vx = -Math.abs(d.vx) * BOARD_CONFIG.restitution;
      }

      if (d.y - d.r < BOARD_CONFIG.wallTop) {
        d.y = BOARD_CONFIG.wallTop + d.r;
        d.vy = Math.abs(d.vy) * BOARD_CONFIG.restitution;
      } else if (d.y + d.r > BOARD_CONFIG.wallBottom) {
        d.y = BOARD_CONFIG.wallBottom - d.r;
        d.vy = -Math.abs(d.vy) * BOARD_CONFIG.restitution;
      }

      const pocket = checkPocketed(d);
      if (pocket) {
        d.active = false;
        d.vx = 0;
        d.vy = 0;

        if (d.owner === "queen") {
          turnTracker.turnPottedQueen = true;
        } else if (d.owner === turnRole) {
          turnTracker.turnPottedOwn += 1;
        } else {
          turnTracker.turnPottedOpponent += 1;
        }

        if (callbacks.onDiscPocketed) callbacks.onDiscPocketed(d, pocket.x, pocket.y);
      }
    }

    for (let i = 0; i < discs.length; i++) {
      const a = discs[i];
      if (!a || !a.active) continue;

      if (striker.active) {
        const hit = resolveCircleCollision(
          striker,
          BOARD_CONFIG.strikerMass,
          a,
          BOARD_CONFIG.puckMass,
          BOARD_CONFIG.discHitTransfer
        );
        if (hit && hit.impact > 1.2 && callbacks.onCollision) {
          callbacks.onCollision(hit.x, hit.y);
        }
      }

      for (let j = i + 1; j < discs.length; j++) {
        const b = discs[j];
        if (!b || !b.active) continue;
        const hit = resolveCircleCollision(
          a,
          BOARD_CONFIG.puckMass,
          b,
          BOARD_CONFIG.puckMass,
          0.85
        );
        if (hit && hit.impact > 1.2 && callbacks.onCollision) {
          callbacks.onCollision(hit.x, hit.y);
        }
      }
    }
  }

  const frictionStep = Math.pow(BOARD_CONFIG.friction, 1 / subSteps);
  if (striker.active) {
    striker.vx *= frictionStep;
    striker.vy *= frictionStep;
    if (!Number.isFinite(striker.vx) || !Number.isFinite(striker.vy) || Math.hypot(striker.vx, striker.vy) < BOARD_CONFIG.minSpeed) {
      striker.vx = 0;
      striker.vy = 0;
    } else {
      anyMoving = true;
    }
  }

  for (const d of discs) {
    if (!d || !d.active) continue;
    d.vx *= frictionStep;
    d.vy *= frictionStep;
    if (!Number.isFinite(d.vx) || !Number.isFinite(d.vy) || Math.hypot(d.vx, d.vy) < BOARD_CONFIG.minSpeed) {
      d.vx = 0;
      d.vy = 0;
    } else {
      anyMoving = true;
    }
  }

  return { anyMoving };
}

function findSafeCenterSpot(discs, radius = BOARD_CONFIG.puckRadius) {
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  const isFree = (x, y) =>
    !(discs || []).some((d) => d && d.active && Math.hypot(x - safeNum(d.x), y - safeNum(d.y)) < radius + safeNum(d.r, 14) + 3);

  if (isFree(cx, cy)) return { x: cx, y: cy };

  for (let rStep = 6; rStep <= 120; rStep += 6) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      const nx = cx + Math.cos(a) * rStep;
      const ny = cy + Math.sin(a) * rStep;
      if (isFree(nx, ny)) return { x: nx, y: ny };
    }
  }
  return { x: cx, y: cy };
}

export function resolveTurnOutcome({
  mode,
  puckCount,
  turnRole,
  discs,
  queenState,
  turnTracker,
  p1Uid,
  p2Uid
}) {
  const nextDiscs = (discs || [])
    .filter((d) => d && d.id && d.owner)
    .map((d) => ({
      id: String(d.id),
      owner: String(d.owner),
      x: safeNum(d.x, BOARD_CONFIG.size / 2),
      y: safeNum(d.y, BOARD_CONFIG.size / 2),
      vx: 0,
      vy: 0,
      spin: safeNum(d.spin, 0),
      r: safeNum(d.r, BOARD_CONFIG.puckRadius),
      active: Boolean(d.active)
    }));

  const otherRole = turnRole === "p1" ? "p2" : "p1";
  let nextQueen = {
    pocketedBy: queenState?.pocketedBy || null,
    needsCover: Boolean(queenState?.needsCover),
    covered: Boolean(queenState?.covered)
  };
  let toastMessage = null;

  const returnQueenToCenter = () => {
    const q = nextDiscs.find((d) => d.owner === "queen");
    if (q) {
      const spot = findSafeCenterSpot(nextDiscs, q.r);
      q.active = true;
      q.x = spot.x;
      q.y = spot.y;
      q.vx = 0;
      q.vy = 0;
    }
    nextQueen = { pocketedBy: null, needsCover: false, covered: false };
  };

  if (turnTracker.strikerFouled) {
    toastMessage = "Striker Foul! Turn passed.";
    if (turnTracker.turnPottedQueen && !nextQueen.covered) {
      returnQueenToCenter();
    }
    if (nextQueen.needsCover && nextQueen.pocketedBy === turnRole) {
      returnQueenToCenter();
    }

    const penaltyDisc = nextDiscs.find((d) => !d.active && d.owner === turnRole);
    if (penaltyDisc) {
      const spot = findSafeCenterSpot(nextDiscs, penaltyDisc.r);
      penaltyDisc.active = true;
      penaltyDisc.x = spot.x;
      penaltyDisc.y = spot.y;
      penaltyDisc.vx = 0;
      penaltyDisc.vy = 0;
    }

    const p1Score = nextDiscs.filter((d) => !d.active && d.owner === "p1").length;
    const p2Score = nextDiscs.filter((d) => !d.active && d.owner === "p2").length;

    return {
      discs: nextDiscs,
      p1Score,
      p2Score,
      queenState: nextQueen,
      turn: otherRole,
      status: "playing",
      winnerRole: null,
      winnerUid: null,
      toastMessage
    };
  }

  if (mode === "Carrom") {
    if (turnTracker.turnPottedQueen && !nextQueen.covered) {
      nextQueen = { pocketedBy: turnRole, needsCover: true, covered: false };
      if (turnTracker.turnPottedOwn > 0) {
        nextQueen.needsCover = false;
        nextQueen.covered = true;
        toastMessage = "Red Queen potted & covered!";
      } else {
        toastMessage = "Red Queen pocketed! Pot your puck to cover.";
      }
    } else if (nextQueen.needsCover && nextQueen.pocketedBy === turnRole) {
      if (turnTracker.turnPottedOwn > 0) {
        nextQueen.needsCover = false;
        nextQueen.covered = true;
        toastMessage = "Red Queen covered!";
      } else {
        returnQueenToCenter();
        toastMessage = "Queen not covered — returned to center.";
      }
    }
  }

  const p1Score = nextDiscs.filter((d) => !d.active && d.owner === "p1").length;
  const p2Score = nextDiscs.filter((d) => !d.active && d.owner === "p2").length;
  const perSide = Math.max(3, Math.floor((Number(puckCount) || 6) / 2));

  let status = "playing";
  let winnerRole = null;
  let winnerUid = null;

  if (mode === "Freestyle") {
    const remaining = nextDiscs.filter((d) => d.active).length;
    if (nextDiscs.length > 0 && remaining === 0) {
      status = "finished";
      winnerRole = p1Score >= p2Score ? "p1" : "p2";
      winnerUid = winnerRole === "p1" ? p1Uid : p2Uid;
    }
  } else {
    if (p1Score >= perSide) {
      status = "finished";
      winnerRole = "p1";
      winnerUid = p1Uid;
    } else if (p2Score >= perSide) {
      status = "finished";
      winnerRole = "p2";
      winnerUid = p2Uid;
    }
  }

  let keepTurn = false;
  if (status === "playing") {
    if (mode === "Freestyle") {
      keepTurn = turnTracker.turnPottedOwn + turnTracker.turnPottedOpponent > 0;
    } else {
      keepTurn =
        turnTracker.turnPottedOwn > 0 ||
        (turnTracker.turnPottedQueen && mode === "Carrom" && nextQueen.needsCover);
    }
  }

  return {
    discs: nextDiscs,
    p1Score,
    p2Score,
    queenState: nextQueen,
    turn: keepTurn ? turnRole : otherRole,
    status,
    winnerRole,
    winnerUid,
    toastMessage
  };
}
