export const BOARD_CONFIG = {
  size: 360,
  frameWidth: 24,
  pocketRadius: 19.5,
  puckRadius: 10.5,
  strikerRadius: 14,
  minBaselineX: 76,
  maxBaselineX: 284,
  p1BaselineY: 360 - 62, // 298 (bottom in logical coords)
  p2BaselineY: 62,       // 62  (top in logical coords)
  maxPullDist: 78,
  powerMultiplier: 0.11,
  maxStrikerSpeed: 11.2,
  impactDamping: 0.68,
  surfaceFriction: 0.915,
  lowSpeedDrag: 0.80,
  wallRestitution: 0.54,
  puckRestitution: 0.50,
  stopSpeedThreshold: 0.28
};

export function getPockets() {
  const minB = BOARD_CONFIG.frameWidth;
  const maxB = BOARD_CONFIG.size - BOARD_CONFIG.frameWidth;
  return [
    { x: minB + 11, y: minB + 11 },
    { x: maxB - 11, y: minB + 11 },
    { x: minB + 11, y: maxB - 11 },
    { x: maxB - 11, y: maxB - 11 }
  ];
}

/**
 * Generates canonical initial discs with owner roles: "p1" | "p2" | "queen"
 */
export function createInitialDiscs(mode = "Disc Pool", puckCountPerSide = 6) {
  const discs = [];
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  const ring1R = BOARD_CONFIG.puckRadius * 2.12;
  const ring2R = ring1R * 1.96;

  if (mode !== "Disc Pool") {
    discs.push({
      id: "queen",
      owner: "queen",
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      active: true,
      spin: 0
    });
  }

  const totalPucks = puckCountPerSide * 2;
  const innerCount = Math.min(6, totalPucks);

  for (let i = 0; i < innerCount; i++) {
    const angle = (i * Math.PI * 2) / innerCount;
    const owner = i % 2 === 0 ? "p1" : "p2";
    discs.push({
      id: `d_${i}`,
      owner,
      x: Number((cx + Math.cos(angle) * ring1R).toFixed(2)),
      y: Number((cy + Math.sin(angle) * ring1R).toFixed(2)),
      vx: 0,
      vy: 0,
      active: true,
      spin: 0
    });
  }

  const outerCount = Math.max(0, totalPucks - innerCount);
  for (let i = 0; i < outerCount; i++) {
    const angle = (i * Math.PI * 2) / outerCount + 0.25;
    const owner = i % 2 === 0 ? "p1" : "p2";
    discs.push({
      id: `d_${innerCount + i}`,
      owner,
      x: Number((cx + Math.cos(angle) * ring2R).toFixed(2)),
      y: Number((cy + Math.sin(angle) * ring2R).toFixed(2)),
      vx: 0,
      vy: 0,
      active: true,
      spin: 0
    });
  }

  return discs;
}

export function canPlaceStrikerAt(x, y, discs) {
  for (const d of discs) {
    if (!d.active) continue;
    if (Math.hypot(d.x - x, d.y - y) < BOARD_CONFIG.puckRadius + BOARD_CONFIG.strikerRadius + 1.5) {
      return false;
    }
  }
  return true;
}

export function findValidStrikerX(preferredX, y, discs) {
  let clamped = Math.max(BOARD_CONFIG.minBaselineX, Math.min(BOARD_CONFIG.maxBaselineX, preferredX));
  if (canPlaceStrikerAt(clamped, y, discs)) return clamped;

  for (let offset = 6; offset <= 110; offset += 6) {
    const right = clamped + offset;
    if (right <= BOARD_CONFIG.maxBaselineX && canPlaceStrikerAt(right, y, discs)) return right;
    const left = clamped - offset;
    if (left >= BOARD_CONFIG.minBaselineX && canPlaceStrikerAt(left, y, discs)) return left;
  }
  return clamped;
}

export function returnDiscToCenter(disc, allDiscs) {
  const cx = BOARD_CONFIG.size / 2;
  const cy = BOARD_CONFIG.size / 2;
  for (let radius = 0; radius <= 75; radius += 7) {
    for (let ang = 0; ang < Math.PI * 2; ang += Math.PI / 4) {
      const tx = cx + Math.cos(ang) * radius;
      const ty = cy + Math.sin(ang) * radius;
      const blocked = allDiscs.some(
        (other) =>
          other !== disc &&
          other.active &&
          Math.hypot(other.x - tx, other.y - ty) < BOARD_CONFIG.puckRadius * 2.1
      );
      if (!blocked) {
        disc.active = true;
        disc.x = Number(tx.toFixed(2));
        disc.y = Number(ty.toFixed(2));
        disc.vx = 0;
        disc.vy = 0;
        return;
      }
    }
  }
  disc.active = true;
  disc.x = cx;
  disc.y = cy;
  disc.vx = 0;
  disc.vy = 0;
}

/**
 * Advances one frame (3 substeps) of Carrom physics and returns events
 */
export function stepPhysicsFrame({ striker, discs, turnRole, turnTracker, callbacks }) {
  const minBound = BOARD_CONFIG.frameWidth;
  const maxBound = BOARD_CONFIG.size - BOARD_CONFIG.frameWidth;
  const subSteps = 3;
  const stepFriction = Math.pow(BOARD_CONFIG.surfaceFriction, 1 / subSteps);
  const stepLowDrag = Math.pow(BOARD_CONFIG.lowSpeedDrag, 1 / subSteps);
  const pockets = getPockets();

  const bodies = [
    ...(striker.active ? [{ obj: striker, r: BOARD_CONFIG.strikerRadius, isStriker: true }] : []),
    ...discs.filter((d) => d.active).map((d) => ({ obj: d, r: BOARD_CONFIG.puckRadius, isStriker: false }))
  ];

  for (let step = 0; step < subSteps; step++) {
    for (const b of bodies) {
      if (!b.obj.active) continue;

      if (b.isStriker) {
        const curSpd = Math.hypot(b.obj.vx, b.obj.vy);
        if (curSpd > BOARD_CONFIG.maxStrikerSpeed) {
          const s = BOARD_CONFIG.maxStrikerSpeed / curSpd;
          b.obj.vx *= s;
          b.obj.vy *= s;
        }
      }

      b.obj.x += b.obj.vx / subSteps;
      b.obj.y += b.obj.vy / subSteps;

      const speed = Math.hypot(b.obj.vx, b.obj.vy);
      const drag = speed < 2.4 ? stepLowDrag : stepFriction;
      b.obj.vx *= drag;
      b.obj.vy *= drag;

      if (!b.isStriker) {
        b.obj.spin = (b.obj.spin || 0) + speed * 0.012;
      }

      if (b.obj.x - b.r < minBound) {
        b.obj.x = minBound + b.r;
        b.obj.vx = Math.abs(b.obj.vx) * BOARD_CONFIG.wallRestitution;
      } else if (b.obj.x + b.r > maxBound) {
        b.obj.x = maxBound - b.r;
        b.obj.vx = -Math.abs(b.obj.vx) * BOARD_CONFIG.wallRestitution;
      }

      if (b.obj.y - b.r < minBound) {
        b.obj.y = minBound + b.r;
        b.obj.vy = Math.abs(b.obj.vy) * BOARD_CONFIG.wallRestitution;
      } else if (b.obj.y + b.r > maxBound) {
        b.obj.y = maxBound - b.r;
        b.obj.vy = -Math.abs(b.obj.vy) * BOARD_CONFIG.wallRestitution;
      }
    }

    // Circle-to-Circle Elastic Collisions
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const A = bodies[i];
        const B = bodies[j];
        if (!A.obj.active || !B.obj.active) continue;

        const dx = B.obj.x - A.obj.x;
        const dy = B.obj.y - A.obj.y;
        const dist = Math.hypot(dx, dy);
        const minDist = A.r + B.r;

        if (dist < minDist && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) / 2;

          A.obj.x -= nx * overlap;
          A.obj.y -= ny * overlap;
          B.obj.x += nx * overlap;
          B.obj.y += ny * overlap;

          const rvx = B.obj.vx - A.obj.vx;
          const rvy = B.obj.vy - A.obj.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            const massA = A.isStriker ? 1.45 : 1.15;
            const massB = B.isStriker ? 1.45 : 1.15;
            const impulse =
              (-(1 + BOARD_CONFIG.puckRestitution) * velAlongNormal) / (1 / massA + 1 / massB);

            A.obj.vx -= (impulse / massA) * nx * BOARD_CONFIG.impactDamping;
            A.obj.vy -= (impulse / massA) * ny * BOARD_CONFIG.impactDamping;
            B.obj.vx += (impulse / massB) * nx * BOARD_CONFIG.impactDamping;
            B.obj.vy += (impulse / massB) * ny * BOARD_CONFIG.impactDamping;

            if (callbacks?.onCollision) {
              callbacks.onCollision((A.obj.x + B.obj.x) / 2, (A.obj.y + B.obj.y) / 2);
            }
          }
        }
      }
    }

    // Pocket Detection
    for (const pk of pockets) {
      if (striker.active && Math.hypot(striker.x - pk.x, striker.y - pk.y) < BOARD_CONFIG.pocketRadius) {
        striker.active = false;
        striker.vx = 0;
        striker.vy = 0;
        turnTracker.strikerFouled = true;
        if (callbacks?.onStrikerFoul) callbacks.onStrikerFoul(pk.x, pk.y);
      }

      for (const d of discs) {
        if (d.active && Math.hypot(d.x - pk.x, d.y - pk.y) < BOARD_CONFIG.pocketRadius) {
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

          if (callbacks?.onDiscPocketed) callbacks.onDiscPocketed(d, pk.x, pk.y);
        }
      }
    }
  }

  for (const b of bodies) {
    if (b.obj.active && Math.hypot(b.obj.vx, b.obj.vy) < BOARD_CONFIG.stopSpeedThreshold) {
      b.obj.vx = 0;
      b.obj.vy = 0;
    }
  }

  const anyMoving = bodies.some(
    (b) => b.obj.active && (Math.abs(b.obj.vx) > 0 || Math.abs(b.obj.vy) > 0)
  );
  return { anyMoving };
}

/**
 * ICF Turn & Score Evaluation for active role (`p1` or `p2`):
 * - Queen must be covered on the same shot or immediate next shot while keeping turn/continuity.
 * - Failing to cover or committing a striker foul before covering returns Queen to center.
 * - Striker pocketed is a foul: ends turn, does not grant turn continuation, and returns 1
 *   previously pocketed puck of fouling player to center (or records owed penalty if none yet).
 * - Pocketing a valid puck without a striker foul keeps turn; otherwise turn switches.
 */
export function resolveTurnOutcome({
  mode,
  puckCount,
  turnRole,
  discs,
  queenState,
  penaltyState,
  turnTracker,
  p1Uid,
  p2Uid
}) {
  const opponentRole = turnRole === "p1" ? "p2" : "p1";
  const nextQueen = {
    pocketedBy: queenState?.pocketedBy || null,
    needsCover: Boolean(queenState?.needsCover),
    covered: Boolean(queenState?.covered),
    coverWindowShots: Number(queenState?.coverWindowShots || 0)
  };
  const nextPenalty = {
    p1: Number(penaltyState?.p1 || 0),
    p2: Number(penaltyState?.p2 || 0)
  };

  let keepTurn = false;
  let toastMessage = null;

  const validPucksPocketedCount =
    mode === "Freestyle"
      ? turnTracker.turnPottedOwn + turnTracker.turnPottedOpponent
      : turnTracker.turnPottedOwn;
  const pottedValidPuck = validPucksPocketedCount > 0;

  const resetQueenToCenter = (msg) => {
    const q = discs.find((d) => d.owner === "queen");
    if (q) returnDiscToCenter(q, discs);
    nextQueen.pocketedBy = null;
    nextQueen.needsCover = false;
    nextQueen.covered = false;
    nextQueen.coverWindowShots = 0;
    if (msg) toastMessage = msg;
  };

  if (turnTracker.strikerFouled) {
    keepTurn = false;

    // Return 1 previously pocketed puck of fouling player to center, or owe a penalty puck
    const ownPocketedDisc = discs.find((d) => !d.active && d.owner === turnRole);
    if (ownPocketedDisc) {
      returnDiscToCenter(ownPocketedDisc, discs);
      toastMessage = "FOUL! Striker pocketed — 1 puck returned to center.";
    } else {
      nextPenalty[turnRole] = Number(nextPenalty[turnRole] || 0) + 1;
      toastMessage = "FOUL! Striker pocketed — penalty puck owed.";
    }

    // If Queen was pocketed or awaiting cover by fouling player, return Queen to center
    if (turnTracker.turnPottedQueen || (nextQueen.needsCover && nextQueen.pocketedBy === turnRole)) {
      resetQueenToCenter("FOUL! Queen returned to center & turn lost.");
    }
  } else {
    // No striker foul
    if (turnTracker.turnPottedQueen && mode !== "Disc Pool") {
      nextQueen.pocketedBy = turnRole;
      if (pottedValidPuck) {
        // Pocketed Queen and valid puck on the same shot -> covered immediately!
        nextQueen.needsCover = false;
        nextQueen.covered = true;
        nextQueen.coverWindowShots = 0;
        keepTurn = true;
        toastMessage = "Queen Pocketed & Covered! 👑";
      } else {
        // Pocketed Queen alone -> must cover on immediate next shot while keeping turn
        nextQueen.needsCover = true;
        nextQueen.covered = false;
        nextQueen.coverWindowShots = 1;
        keepTurn = true;
        toastMessage = "Queen Pocketed! Pot a puck on your next shot to cover.";
      }
    } else if (nextQueen.needsCover && nextQueen.pocketedBy === turnRole) {
      if (pottedValidPuck) {
        nextQueen.needsCover = false;
        nextQueen.covered = true;
        nextQueen.coverWindowShots = 0;
        keepTurn = true;
        toastMessage = "Queen Covered! 👑";
      } else {
        // Missed covering on immediate next shot -> Queen returns to center and turn passes
        resetQueenToCenter("Queen not covered — returned to center.");
        keepTurn = false;
      }
    } else if (pottedValidPuck) {
      keepTurn = true;
    } else {
      if (nextQueen.needsCover && nextQueen.pocketedBy === turnRole) {
        resetQueenToCenter("Queen not covered — returned to center.");
      }
      keepTurn = false;
    }
  }

  // Settle any owed penalty puck if player now has a pocketed own puck
  if (nextPenalty[turnRole] > 0) {
    const candidate = discs.find((d) => !d.active && d.owner === turnRole);
    if (candidate) {
      returnDiscToCenter(candidate, discs);
      nextPenalty[turnRole] = Math.max(0, nextPenalty[turnRole] - 1);
    }
  }

  // Recompute authoritative scores from board state
  const p1Remaining = discs.filter((d) => d.active && d.owner === "p1").length;
  const p2Remaining = discs.filter((d) => d.active && d.owner === "p2").length;
  const queenBonusP1 = nextQueen.covered && nextQueen.pocketedBy === "p1" ? (mode === "Freestyle" ? 3 : 1) : 0;
  const queenBonusP2 = nextQueen.covered && nextQueen.pocketedBy === "p2" ? (mode === "Freestyle" ? 3 : 1) : 0;

  const p1Score = Math.max(0, puckCount - p1Remaining) + queenBonusP1;
  const p2Score = Math.max(0, puckCount - p2Remaining) + queenBonusP2;

  // Check match end conditions (cannot win while own Queen is uncovered)
  let status = "playing";
  let winnerRole = null;
  let winnerUid = null;

  const p1BlockedByQueen = nextQueen.needsCover && nextQueen.pocketedBy === "p1";
  const p2BlockedByQueen = nextQueen.needsCover && nextQueen.pocketedBy === "p2";

  if (mode === "Freestyle") {
    if (p1Remaining + p2Remaining === 0 && !nextQueen.needsCover) {
      status = "finished";
      winnerRole = p1Score >= p2Score ? "p1" : "p2";
      winnerUid = winnerRole === "p1" ? p1Uid : p2Uid;
    }
  } else {
    if (p1Remaining === 0 && !p1BlockedByQueen) {
      status = "finished";
      winnerRole = "p1";
      winnerUid = p1Uid;
    } else if (p2Remaining === 0 && !p2BlockedByQueen) {
      status = "finished";
      winnerRole = "p2";
      winnerUid = p2Uid;
    }
  }

  const nextTurn = status === "finished" ? turnRole : keepTurn ? turnRole : opponentRole;

  const sanitizedDiscs = discs.map((d) => ({
    id: d.id,
    owner: d.owner,
    x: Number(d.x.toFixed(2)),
    y: Number(d.y.toFixed(2)),
    vx: 0,
    vy: 0,
    active: Boolean(d.active),
    spin: Number((d.spin || 0).toFixed(2))
  }));

  return {
    discs: sanitizedDiscs,
    p1Score,
    p2Score,
    turn: nextTurn,
    queenState: nextQueen,
    penaltyState: nextPenalty,
    status,
    winnerRole,
    winnerUid,
    lastResolvedBy: turnRole,
    toastMessage
  };
}
