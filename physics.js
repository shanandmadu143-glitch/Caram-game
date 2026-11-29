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
  powerMultiplier: 0.185,
  maxStrikerSpeed: 20.0,
  friction: 0.972,
  minSpeed: 1.35,
  restitution: 0.72,
  puckMass: 1.15,
  strikerMass: 1.45,
  discHitTransfer: 0.65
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

function snapIfSlow(obj, minSpeed) {
  const speed = Math.hypot(obj.vx, obj.vy);
  if (!Number.isFinite(speed) || speed < minSpeed) {
    obj.vx = 0;
    obj.vy = 0;
    return false;
  }
  return true;
}

/**
 * International Carrom 19-piece hexagonal rack:
 * - 1 Red Queen at center
 * - 6 inner ring discs (alternating p1 / p2)
 * - 12 outer ring discs (6 corner + 6 mid-edge, total 18 discs = 9 p1 + 9 p2)
 */
export function createInitialDiscs(mode = "Carrom", puckCount = 18) {
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  const r = BOARD_CONFIG.puckRadius;
  const d = r * 2.08;
  const discs = [];

  if (mode === "Freestyle") {
    const total = Math.max(6, Math.min(19, Number(puckCount) || 19));
    discs.push({ id: "queen", owner: "queen", x: cx, y: cy, vx: 0, vy: 0, spin: 0, r, active: true });
    const ring1 = Math.min(6, total - 1);
    for (let i = 0; i < ring1; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      discs.push({
        id: `f_${i}`,
        owner: i % 2 === 0 ? "p1" : "p2",
        x: Number((cx + Math.cos(a) * d).toFixed(2)),
        y: Number((cy + Math.sin(a) * d).toFixed(2)),
        vx: 0,
        vy: 0,
        spin: 0,
        r,
        active: true
      });
    }
    const rem = total - 1 - ring1;
    for (let i = 0; i < rem; i++) {
      const a = (i * Math.PI * 2) / Math.max(1, rem) - Math.PI / 2;
      discs.push({
        id: `f2_${i}`,
        owner: i % 2 === 0 ? "p2" : "p1",
        x: Number((cx + Math.cos(a) * d * 1.9).toFixed(2)),
        y: Number((cy + Math.sin(a) * d * 1.9).toFixed(2)),
        vx: 0,
        vy: 0,
        spin: 0,
        r,
        active: true
      });
    }
    return discs;
  }

  // International Carrom standard: 1 Queen + 9 P1 (White) + 9 P2 (Black) = 19 pieces
  discs.push({
    id: "queen",
    owner: "queen",
    x: cx,
    y: cy,
    vx: 0,
    vy: 0,
    spin: 0,
    r,
    active: true
  });

  // Inner ring of 6 discs
  const innerPattern = ["p1", "p2", "p1", "p2", "p1", "p2"];
  let p1Idx = 0;
  let p2Idx = 0;

  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 - Math.PI / 2;
    const owner = innerPattern[i];
    const id = owner === "p1" ? `p1_${p1Idx++}` : `p2_${p2Idx++}`;
    discs.push({
      id,
      owner,
      x: Number((cx + Math.cos(angle) * d).toFixed(2)),
      y: Number((cy + Math.sin(angle) * d).toFixed(2)),
      vx: 0,
      vy: 0,
      spin: 0,
      r,
      active: true
    });
  }

  // Outer ring of 12 discs (6 vertices at 2*d + 6 midpoints at sqrt(3)*d)
  const outerPoints = [];
  for (let i = 0; i < 6; i++) {
    const vAngle = (i * Math.PI) / 3 - Math.PI / 2;
    outerPoints.push({
      x: cx + Math.cos(vAngle) * (2 * d),
      y: cy + Math.sin(vAngle) * (2 * d)
    });

    const mAngle = vAngle + Math.PI / 6;
    const midDist = Math.sqrt(3) * d;
    outerPoints.push({
      x: cx + Math.cos(mAngle) * midDist,
      y: cy + Math.sin(mAngle) * midDist
    });
  }

  const outerPattern = ["p2", "p1", "p2", "p1", "p2", "p1", "p2", "p1", "p2", "p1", "p2", "p1"];
  for (let i = 0; i < outerPoints.length; i++) {
    const pt = outerPoints[i];
    const owner = outerPattern[i];
    const id = owner === "p1" ? `p1_${p1Idx++}` : `p2_${p2Idx++}`;
    discs.push({
      id,
      owner,
      x: Number(pt.x.toFixed(2)),
      y: Number(pt.y.toFixed(2)),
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

  a.vx = safeNum(a.vx - (ix / massA) * 0.72, 0);
  a.vy = safeNum(a.vy - (iy / massA) * 0.72, 0);
  b.vx = safeNum(b.vx + (ix / massB) * hitScale * 0.85, 0);
  b.vy = safeNum(b.vy + (iy / massB) * hitScale * 0.85, 0);

  snapIfSlow(a, BOARD_CONFIG.minSpeed);
  snapIfSlow(b, BOARD_CONFIG.minSpeed);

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
  const subSteps = 3;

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
      d.spin = (d.spin + (Math.hypot(d.vx, d.vy) * 0.015) / subSteps) % (Math.PI * 2);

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
    if (snapIfSlow(striker, BOARD_CONFIG.minSpeed)) {
      anyMoving = true;
    }
  }

  for (const d of discs) {
    if (!d || !d.active) continue;
    d.vx *= frictionStep;
    d.vy *= frictionStep;
    if (snapIfSlow(d, BOARD_CONFIG.minSpeed)) {
      anyMoving = true;
    }
  }

  return { anyMoving };
}

function findSafeCenterSpot(discs, radius = BOARD_CONFIG.puckRadius) {
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  const isFree = (x, y) =>
    !(discs || []).some(
      (d) => d && d.active && Math.hypot(x - safeNum(d.x), y - safeNum(d.y)) < radius + safeNum(d.r, 14) + 3
    );

  if (isFree(cx, cy)) return { x: cx, y: cy };

  for (let rStep = 6; rStep <= 140; rStep += 6) {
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
  mode = "Carrom",
  puckCount = 18,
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
    covered: Boolean(queenState?.covered),
    dueP1: Boolean(queenState?.dueP1),
    dueP2: Boolean(queenState?.dueP2)
  };
  let toastMessage = null;

  const returnQueenToBoard = (msg = null) => {
    const q = nextDiscs.find((d) => d.owner === "queen");
    if (q) {
      const spot = findSafeCenterSpot(nextDiscs, q.r);
      q.active = true;
      q.x = spot.x;
      q.y = spot.y;
      q.vx = 0;
      q.vy = 0;
    }
    nextQueen.pocketedBy = null;
    nextQueen.needsCover = false;
    nextQueen.covered = false;
    if (msg) toastMessage = msg;
  };

  const restoreDuePenaltyDisc = (roleToPenalize) => {
    const potDisc = nextDiscs.find((d) => !d.active && d.owner === roleToPenalize);
    if (potDisc) {
      const spot = findSafeCenterSpot(nextDiscs, potDisc.r);
      potDisc.active = true;
      potDisc.x = spot.x;
      potDisc.y = spot.y;
      potDisc.vx = 0;
      potDisc.vy = 0;
      return true;
    }
    if (roleToPenalize === "p1") nextQueen.dueP1 = true;
    else nextQueen.dueP2 = true;
    return false;
  };

  const applyPendingDueDiscs = () => {
    if (nextQueen.dueP1) {
      const pot = nextDiscs.find((d) => !d.active && d.owner === "p1");
      if (pot) {
        const spot = findSafeCenterSpot(nextDiscs, pot.r);
        pot.active = true;
        pot.x = spot.x;
        pot.y = spot.y;
        pot.vx = 0;
        pot.vy = 0;
        nextQueen.dueP1 = false;
      }
    }
    if (nextQueen.dueP2) {
      const pot = nextDiscs.find((d) => !d.active && d.owner === "p2");
      if (pot) {
        const spot = findSafeCenterSpot(nextDiscs, pot.r);
        pot.active = true;
        pot.x = spot.x;
        pot.y = spot.y;
        pot.vx = 0;
        pot.vy = 0;
        nextQueen.dueP2 = false;
      }
    }
  };

  // 1. Striker Foul (International Carrom Rule: foul + penalty due disc + turn switch)
  if (turnTracker.strikerFouled) {
    if (turnTracker.turnPottedQueen && !nextQueen.covered) {
      returnQueenToBoard("Foul! Queen returned & penalty disc due.");
    } else if (nextQueen.needsCover && nextQueen.pocketedBy === turnRole) {
      returnQueenToBoard("Foul! Queen cover failed & penalty disc due.");
    } else {
      toastMessage = "Striker Foul! Penalty disc returned.";
    }

    restoreDuePenaltyDisc(turnRole);
    applyPendingDueDiscs();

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

  // 2. Queen Pocket & Cover Rules (International Carrom)
  if (mode !== "Disc Pool") {
    if (turnTracker.turnPottedQueen && !nextQueen.covered) {
      nextQueen.pocketedBy = turnRole;
      if (turnTracker.turnPottedOwn > 0) {
        nextQueen.needsCover = false;
        nextQueen.covered = true;
        toastMessage = "Red Queen potted & covered!";
      } else {
        nextQueen.needsCover = true;
        toastMessage = "Red Queen pocketed! Pot your disc to cover.";
      }
    } else if (nextQueen.needsCover && nextQueen.pocketedBy === turnRole) {
      if (turnTracker.turnPottedOwn > 0) {
        nextQueen.needsCover = false;
        nextQueen.covered = true;
        toastMessage = "Red Queen covered!";
      } else if (turnTracker.turnPottedOpponent > 0) {
        // Opponent disc pocketed while trying to cover Queen -> Queen returns, opponent gets disc
        returnQueenToBoard("Opponent disc potted! Queen returned to center.");
      } else {
        // Missed pot while trying to cover Queen -> Queen returns to center
        returnQueenToBoard("Queen not covered — returned to center.");
      }
    }
  }

  applyPendingDueDiscs();

  const p1Score = nextDiscs.filter((d) => !d.active && d.owner === "p1").length;
  const p2Score = nextDiscs.filter((d) => !d.active && d.owner === "p2").length;
  const totalP1 = nextDiscs.filter((d) => d.owner === "p1").length || Math.max(3, Math.floor((Number(puckCount) || 18) / 2));
  const totalP2 = nextDiscs.filter((d) => d.owner === "p2").length || Math.max(3, Math.floor((Number(puckCount) || 18) / 2));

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
    const p1ClearedAll = p1Score >= totalP1;
    const p2ClearedAll = p2Score >= totalP2;

    if (p1ClearedAll || p2ClearedAll) {
      const candidateRole = p1ClearedAll ? "p1" : "p2";
      const queenDisc = nextDiscs.find((d) => d.owner === "queen");
      const queenStillOnBoard = Boolean(queenDisc && queenDisc.active);
      const queenNeedsCoverByCandidate = nextQueen.needsCover && nextQueen.pocketedBy === candidateRole;

      if (!queenStillOnBoard && !queenNeedsCoverByCandidate) {
        status = "finished";
        winnerRole = candidateRole;
        winnerUid = candidateRole === "p1" ? p1Uid : p2Uid;
      } else if (queenStillOnBoard && !toastMessage) {
        toastMessage = "Pot & cover the Red Queen before finishing!";
      }
    }
  }

  let keepTurn = false;
  if (status === "playing") {
    if (mode === "Freestyle") {
      keepTurn = turnTracker.turnPottedOwn + turnTracker.turnPottedOpponent > 0;
    } else {
      keepTurn =
        turnTracker.turnPottedOwn > 0 ||
        (turnTracker.turnPottedQueen && nextQueen.needsCover && nextQueen.pocketedBy === turnRole);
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
