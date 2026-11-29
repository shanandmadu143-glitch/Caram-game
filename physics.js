export const BOARD_CONFIG = {
  size: 600,
  surfaceMin: 52,
  surfaceMax: 548,
  pocketRadius: 24,
  puckRadius: 13.5,
  strikerRadius: 18.5,
  p1BaselineY: 486,
  p2BaselineY: 114,
  minBaselineX: 112,
  maxBaselineX: 488,
  maxPullDist: 115,
  // Disc (striker) speed & travel distance increased while keeping pucks smooth & controlled
  powerMultiplier: 0.25,
  maxStrikerSpeed: 27,
  strikerFriction: 0.985,
  puckFriction: 0.974,
  stopSpeedThreshold: 0.08
};

export function getPockets() {
  const m = BOARD_CONFIG.surfaceMin + 15;
  const M = BOARD_CONFIG.surfaceMax - 15;
  return [
    { x: m, y: m },
    { x: M, y: m },
    { x: m, y: M },
    { x: M, y: M }
  ];
}

// International Carrom rack: 1 Queen (center) + 6 inner ring + 12 outer ring = 19 discs (9 P1, 9 P2, 1 Queen)
export function createInitialDiscs(mode = "Carrom", puckCount = 18) {
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  const discs = [];
  let idCounter = 1;

  if (mode !== "Disc Pool") {
    discs.push({
      id: `disc_${idCounter++}`,
      owner: "queen",
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      active: true
    });
  }

  const totalSidePucks = Math.max(6, Math.min(9, Math.floor(Number(puckCount || 18) / 2)));
  const ring1Count = 6;
  const ring1Radius = 29;

  for (let i = 0; i < ring1Count; i++) {
    const angle = (i * Math.PI * 2) / ring1Count - Math.PI / 2;
    const owner = i % 2 === 0 ? "p1" : "p2";
    discs.push({
      id: `disc_${idCounter++}`,
      owner,
      x: Number((cx + Math.cos(angle) * ring1Radius).toFixed(2)),
      y: Number((cy + Math.sin(angle) * ring1Radius).toFixed(2)),
      vx: 0,
      vy: 0,
      active: true
    });
  }

  // Outer ring of 12 (6 P1 + 6 P2 => total 9 P1 + 9 P2)
  const outerTotal = (totalSidePucks - 3) * 2;
  const ring2Radius = 56;
  for (let i = 0; i < outerTotal; i++) {
    const angle = (i * Math.PI * 2) / outerTotal - Math.PI / 2;
    const owner = i % 2 === 0 ? "p2" : "p1";
    discs.push({
      id: `disc_${idCounter++}`,
      owner,
      x: Number((cx + Math.cos(angle) * ring2Radius).toFixed(2)),
      y: Number((cy + Math.sin(angle) * ring2Radius).toFixed(2)),
      vx: 0,
      vy: 0,
      active: true
    });
  }

  return discs;
}

export function findValidStrikerX(desiredX, baselineY, discs = []) {
  let x = Math.max(BOARD_CONFIG.minBaselineX, Math.min(BOARD_CONFIG.maxBaselineX, desiredX));
  const minClearance = BOARD_CONFIG.strikerRadius + BOARD_CONFIG.puckRadius + 2;

  const overlaps = (candidateX) =>
    discs.some((d) => d.active && Math.hypot(d.x - candidateX, d.y - baselineY) < minClearance);

  if (!overlaps(x)) return Number(x.toFixed(2));

  for (let offset = 4; offset <= BOARD_CONFIG.maxBaselineX - BOARD_CONFIG.minBaselineX; offset += 4) {
    const right = Math.min(BOARD_CONFIG.maxBaselineX, x + offset);
    if (!overlaps(right)) return Number(right.toFixed(2));
    const left = Math.max(BOARD_CONFIG.minBaselineX, x - offset);
    if (!overlaps(left)) return Number(left.toFixed(2));
  }

  return Number(x.toFixed(2));
}

function resolveCirclePair(a, ra, ma, b, rb, mb, restitution, onImpact) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = ra + rb;
  if (dist <= 0.0001 || dist >= minDist) return;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;

  const totalMass = ma + mb;
  a.x -= nx * overlap * (mb / totalMass);
  a.y -= ny * overlap * (mb / totalMass);
  b.x += nx * overlap * (ma / totalMass);
  b.y += ny * overlap * (ma / totalMass);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return;

  const impulse = (-(1 + restitution) * velAlongNormal) / (1 / ma + 1 / mb);
  const ix = impulse * nx;
  const iy = impulse * ny;

  a.vx -= ix / ma;
  a.vy -= iy / ma;
  b.vx += ix / mb;
  b.vy += iy / mb;

  if (Math.abs(velAlongNormal) > 1.0 && typeof onImpact === "function") {
    onImpact((a.x + b.x) / 2, (a.y + b.y) / 2);
  }
}

function bounceWalls(body, radius, restitution = 0.78) {
  const minB = BOARD_CONFIG.surfaceMin + radius;
  const maxB = BOARD_CONFIG.surfaceMax - radius;

  if (body.x < minB) {
    body.x = minB;
    body.vx = Math.abs(body.vx) * restitution;
  } else if (body.x > maxB) {
    body.x = maxB;
    body.vx = -Math.abs(body.vx) * restitution;
  }

  if (body.y < minB) {
    body.y = minB;
    body.vy = Math.abs(body.vy) * restitution;
  } else if (body.y > maxB) {
    body.y = maxB;
    body.vy = -Math.abs(body.vy) * restitution;
  }
}

export function stepPhysicsFrame({ striker, discs, turnRole, turnTracker, callbacks = {} }) {
  const subSteps = 2;
  const pockets = getPockets();
  let anyMoving = false;

  for (let step = 0; step < subSteps; step++) {
    if (striker && striker.active) {
      striker.x += striker.vx / subSteps;
      striker.y += striker.vy / subSteps;
      bounceWalls(striker, BOARD_CONFIG.strikerRadius, 0.84);

      for (const pk of pockets) {
        if (Math.hypot(striker.x - pk.x, striker.y - pk.y) < BOARD_CONFIG.pocketRadius - 2) {
          striker.active = false;
          striker.vx = 0;
          striker.vy = 0;
          if (turnTracker) turnTracker.strikerFouled = true;
          if (typeof callbacks.onStrikerFoul === "function") {
            callbacks.onStrikerFoul(pk.x, pk.y);
          }
          break;
        }
      }
    }

    for (const d of discs) {
      if (!d.active) continue;
      d.x += d.vx / subSteps;
      d.y += d.vy / subSteps;
      bounceWalls(d, BOARD_CONFIG.puckRadius, 0.72);

      for (const pk of pockets) {
        if (Math.hypot(d.x - pk.x, d.y - pk.y) < BOARD_CONFIG.pocketRadius - 1) {
          d.active = false;
          d.vx = 0;
          d.vy = 0;
          d.pocketedBy = turnRole;

          if (turnTracker) {
            if (d.owner === "queen") {
              turnTracker.turnPottedQueen = true;
            } else if (d.owner === turnRole) {
              turnTracker.turnPottedOwn += 1;
            } else {
              turnTracker.turnPottedOpponent += 1;
            }
          }

          if (typeof callbacks.onDiscPocketed === "function") {
            callbacks.onDiscPocketed(d, pk.x, pk.y);
          }
          break;
        }
      }
    }

    for (let i = 0; i < discs.length; i++) {
      const a = discs[i];
      if (!a.active) continue;
      for (let j = i + 1; j < discs.length; j++) {
        const b = discs[j];
        if (!b.active) continue;
        resolveCirclePair(
          a,
          BOARD_CONFIG.puckRadius,
          1.2,
          b,
          BOARD_CONFIG.puckRadius,
          1.2,
          0.68,
          callbacks.onCollision
        );
      }
      if (striker && striker.active) {
        // Striker has higher momentum/distance while pucks move slower & steadily
        resolveCirclePair(
          striker,
          BOARD_CONFIG.strikerRadius,
          2.2,
          a,
          BOARD_CONFIG.puckRadius,
          1.25,
          0.74,
          callbacks.onCollision
        );
      }
    }
  }

  if (striker && striker.active) {
    striker.vx *= BOARD_CONFIG.strikerFriction;
    striker.vy *= BOARD_CONFIG.strikerFriction;
    if (Math.hypot(striker.vx, striker.vy) < BOARD_CONFIG.stopSpeedThreshold) {
      striker.vx = 0;
      striker.vy = 0;
    } else {
      anyMoving = true;
    }
  }

  for (const d of discs) {
    if (!d.active) continue;
    d.vx *= BOARD_CONFIG.puckFriction;
    d.vy *= BOARD_CONFIG.puckFriction;
    if (Math.hypot(d.vx, d.vy) < BOARD_CONFIG.stopSpeedThreshold) {
      d.vx = 0;
      d.vy = 0;
    } else {
      anyMoving = true;
    }
  }

  return { anyMoving };
}

function returnDiscToCenter(discs, ownerFilter) {
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  const targetDisc = discs.find((d) => !d.active && ownerFilter(d));
  if (!targetDisc) return false;

  for (let r = 0; r <= 96; r += 16) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      const tx = cx + Math.cos(a) * r;
      const ty = cy + Math.sin(a) * r;
      const blocked = discs.some(
        (other) => other.active && Math.hypot(other.x - tx, other.y - ty) < BOARD_CONFIG.puckRadius * 2.2
      );
      if (!blocked) {
        targetDisc.active = true;
        targetDisc.x = Number(tx.toFixed(2));
        targetDisc.y = Number(ty.toFixed(2));
        targetDisc.vx = 0;
        targetDisc.vy = 0;
        return true;
      }
    }
  }
  return false;
}

export function resolveTurnOutcome({
  mode,
  turnRole,
  discs,
  queenState,
  penaltyState,
  turnTracker,
  p1Uid,
  p2Uid
}) {
  const nextDiscs = discs.map((d) => ({ ...d, vx: 0, vy: 0 }));
  const nextQueen = {
    pocketedBy: queenState?.pocketedBy || null,
    needsCover: Boolean(queenState?.needsCover),
    covered: Boolean(queenState?.covered),
    coverWindowShots: Number(queenState?.coverWindowShots || 0)
  };
  const nextPenalties = {
    p1: Number(penaltyState?.p1 || 0),
    p2: Number(penaltyState?.p2 || 0)
  };

  const oppRole = turnRole === "p1" ? "p2" : "p1";
  const pottedOwn = Number(turnTracker?.turnPottedOwn || 0);
  const pottedOpp = Number(turnTracker?.turnPottedOpponent || 0);
  const pottedQueen = Boolean(turnTracker?.turnPottedQueen);
  const foul = Boolean(turnTracker?.strikerFouled);

  let toastMessage = null;

  // International Rule: Striker foul returns a pocketed disc (due/penalty) & ends turn
  if (foul) {
    nextPenalties[turnRole] += 1;
    const returnedOwn = returnDiscToCenter(nextDiscs, (d) => !d.active && d.owner === turnRole);
    const returnedAny = returnedOwn || returnDiscToCenter(nextDiscs, (d) => !d.active && d.owner !== "queen");
    toastMessage = returnedAny
      ? `Foul! Striker pocketed — penalty disc returned to center.`
      : `Foul! Striker pocketed — turn passed.`;
  }

  // International Rule: Queen pocketed & covered
  if (pottedQueen && mode !== "Disc Pool") {
    if (foul) {
      returnDiscToCenter(nextDiscs, (d) => d.owner === "queen");
      nextQueen.pocketedBy = null;
      nextQueen.needsCover = false;
      nextQueen.covered = false;
      toastMessage = "Queen returned to center due to striker foul.";
    } else if (pottedOwn > 0) {
      nextQueen.pocketedBy = turnRole;
      nextQueen.needsCover = false;
      nextQueen.covered = true;
      nextQueen.coverWindowShots = 0;
      toastMessage = "Red Queen pocketed & covered! (+3 Bonus)";
    } else {
      nextQueen.pocketedBy = turnRole;
      nextQueen.needsCover = true;
      nextQueen.covered = false;
      nextQueen.coverWindowShots = 1;
      toastMessage = "Red Queen pocketed! Pot your disc now to cover.";
    }
  } else if (nextQueen.needsCover && nextQueen.pocketedBy === turnRole) {
    if (!foul && pottedOwn > 0) {
      nextQueen.needsCover = false;
      nextQueen.covered = true;
      nextQueen.coverWindowShots = 0;
      toastMessage = "Red Queen covered! (+3 Bonus)";
    } else {
      returnDiscToCenter(nextDiscs, (d) => d.owner === "queen");
      nextQueen.pocketedBy = null;
      nextQueen.needsCover = false;
      nextQueen.covered = false;
      nextQueen.coverWindowShots = 0;
      toastMessage = "Queen not covered — returned to center.";
    }
  }

  const p1Pocketed = nextDiscs.filter((d) => !d.active && d.owner === "p1").length;
  const p2Pocketed = nextDiscs.filter((d) => !d.active && d.owner === "p2").length;
  const queenBonusP1 = nextQueen.covered && nextQueen.pocketedBy === "p1" ? 3 : 0;
  const queenBonusP2 = nextQueen.covered && nextQueen.pocketedBy === "p2" ? 3 : 0;

  const p1Score = Math.max(0, p1Pocketed + queenBonusP1 - nextPenalties.p1);
  const p2Score = Math.max(0, p2Pocketed + queenBonusP2 - nextPenalties.p2);

  const p1Remaining = nextDiscs.filter((d) => d.active && d.owner === "p1").length;
  const p2Remaining = nextDiscs.filter((d) => d.active && d.owner === "p2").length;

  // International Rule: Cannot finish on final disc while Queen needs cover; if Queen uncovered, return Queen
  let status = "playing";
  let winnerRole = null;
  let winnerUid = null;

  if (p1Remaining === 0 && !nextQueen.needsCover) {
    if (mode === "Carrom" && !nextQueen.covered && nextDiscs.some((d) => d.owner === "queen")) {
      returnDiscToCenter(nextDiscs, (d) => d.owner === "queen");
      toastMessage = "Queen must be covered before finishing — returned to center!";
    } else {
      status = "finished";
      winnerRole = "p1";
      winnerUid = p1Uid || null;
    }
  } else if (p2Remaining === 0 && !nextQueen.needsCover) {
    if (mode === "Carrom" && !nextQueen.covered && nextDiscs.some((d) => d.owner === "queen")) {
      returnDiscToCenter(nextDiscs, (d) => d.owner === "queen");
      toastMessage = "Queen must be covered before finishing — returned to center!";
    } else {
      status = "finished";
      winnerRole = "p2";
      winnerUid = p2Uid || null;
    }
  }

  // International Rule: Keep turn if legal pot occurred (own disc or Queen) without striker foul
  let nextTurn = oppRole;
  if (!foul && (pottedOwn > 0 || (mode === "Freestyle" && pottedOpp > 0) || pottedQueen)) {
    nextTurn = turnRole;
  }

  return {
    discs: nextDiscs,
    p1Score,
    p2Score,
    queenState: nextQueen,
    penaltyState: nextPenalties,
    turn: nextTurn,
    status,
    winnerRole,
    winnerUid,
    toastMessage
  };
}
