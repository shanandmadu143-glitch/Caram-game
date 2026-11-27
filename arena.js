// ==========================================
// CARROM ARENA ENGINE (arena.js)
// ==========================================
(function (global) {
  'use strict';

  const DEFAULT_STRIKER = {
    id: 'redline',
    name: 'Redline',
    rarity: 'LEGENDARY',
    force: 8,
    aim: 9,
    time: 7,
    color1: '#ff3b1d',
    color2: '#ffd000',
    core: '#1e1b18'
  };

  const DEFAULT_PUCK = {
    id: 'candy',
    name: 'Candy',
    rarity: 'EPIC',
    primary: '#2563eb',
    secondary: '#facc15'
  };

  class CarromArena {
    constructor(canvas, options = {}) {
      if (!canvas) {
        throw new Error('CarromArena requires a valid HTMLCanvasElement.');
      }
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');

      this.size = options.size || 400;
      this.borderW = 28;
      this.pocketR = 21;
      this.baselineYPlayer = 318;
      this.baselineYAI = 82;
      this.minBaselineX = 95;
      this.maxBaselineX = 305;

      this.mode = options.mode || 'disc'; // 'disc' | 'carrom' | 'freestyle'
      this.strikerSpec = options.striker || DEFAULT_STRIKER;
      this.puckSpec = options.puck || DEFAULT_PUCK;
      this.sound = options.sound || null;

      this.callbacks = {
        onScoreChange: options.onScoreChange || (() => {}),
        onTurnChange: options.onTurnChange || (() => {}),
        onBannerChange: options.onBannerChange || (() => {}),
        onMatchOver: options.onMatchOver || (() => {})
      };

      this.pockets = [
        { x: this.borderW + 11, y: this.borderW + 11 },
        { x: this.size - this.borderW - 11, y: this.borderW + 11 },
        { x: this.borderW + 11, y: this.size - this.borderW - 11 },
        { x: this.size - this.borderW - 11, y: this.size - this.borderW - 11 }
      ];

      this.state = {
        pucks: [],
        striker: { x: 200, y: this.baselineYPlayer, vx: 0, vy: 0, r: 15, pocketed: false },
        turn: 'player', // 'player' | 'ai' | 'moving' | 'gameover'
        lastShooter: 'player',
        isDraggingAim: false,
        dragCurrent: { x: 200, y: this.baselineYPlayer },
        pocketedThisTurn: [],
        queenPendingCover: false,
        aiTimerId: null,
        gameOverTimerId: null
      };

      this.rafId = null;
      this.totalTarget = 6;

      this._bindEvents();
      this.reset(this.mode);
      this.startLoop();
    }

    setConfig({ mode, striker, puck } = {}) {
      if (mode) this.mode = mode;
      if (striker) this.strikerSpec = striker;
      if (puck) this.puckSpec = puck;
    }

    reset(nextMode = this.mode) {
      this.mode = nextMode;
      this._clearTimers();

      const cx = this.size / 2;
      const cy = this.size / 2;
      const r = 11.2;
      const pucks = [];

      if (this.mode === 'carrom' || this.mode === 'freestyle') {
        pucks.push({ id: 'queen', type: 'queen', x: cx, y: cy, vx: 0, vy: 0, r, pocketed: false });
      }

      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        const dist = r * 2.15;
        pucks.push({
          id: `in_${i}`,
          type: i % 2 === 0 ? 'player' : 'opp',
          x: cx + Math.cos(ang) * dist,
          y: cy + Math.sin(ang) * dist,
          vx: 0,
          vy: 0,
          r,
          pocketed: false
        });
      }

      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 + Math.PI / 6;
        const dist = r * 4.15;
        pucks.push({
          id: `out_${i}`,
          type: i % 2 === 0 ? 'opp' : 'player',
          x: cx + Math.cos(ang) * dist,
          y: cy + Math.sin(ang) * dist,
          vx: 0,
          vy: 0,
          r,
          pocketed: false
        });
      }

      this.state.pucks = pucks;
      this.state.striker = { x: cx, y: this.baselineYPlayer, vx: 0, vy: 0, r: 15, pocketed: false };
      this.state.turn = 'player';
      this.state.lastShooter = 'player';
      this.state.isDraggingAim = false;
      this.state.pocketedThisTurn = [];
      this.state.queenPendingCover = false;

      this.callbacks.onScoreChange(0, 0);
      this.callbacks.onBannerChange('Pot all your pucks to win the match');
      this.callbacks.onTurnChange('player', "You go first, it's your turn");
    }

    setStrikerSlider(ratio) {
      if (this.state.turn !== 'player') return;
      const clamped = Math.max(0, Math.min(1, ratio));
      let nx = this.minBaselineX + clamped * (this.maxBaselineX - this.minBaselineX);

      for (const p of this.state.pucks) {
        if (p.pocketed) continue;
        const dx = nx - p.x;
        const dy = this.baselineYPlayer - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < this.state.striker.r + p.r + 2) {
          nx += dx >= 0 ? 18 : -18;
        }
      }

      this.state.striker.x = Math.max(this.minBaselineX, Math.min(this.maxBaselineX, nx));
      this.state.striker.y = this.baselineYPlayer;
    }

    _clearTimers() {
      if (this.state.aiTimerId) {
        clearTimeout(this.state.aiTimerId);
        this.state.aiTimerId = null;
      }
      if (this.state.gameOverTimerId) {
        clearTimeout(this.state.gameOverTimerId);
        this.state.gameOverTimerId = null;
      }
    }

    _getPointerCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.touches && e.touches.length ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches && e.touches.length ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * this.size,
        y: ((clientY - rect.top) / rect.height) * this.size
      };
    }

    _onPointerDown = (e) => {
      if (this.state.turn !== 'player') return;
      const pt = this._getPointerCoords(e);
      if (Math.hypot(pt.x - this.state.striker.x, pt.y - this.state.striker.y) < 38) {
        this.state.isDraggingAim = true;
        this.state.dragCurrent = pt;
      }
    };

    _onPointerMove = (e) => {
      if (!this.state.isDraggingAim || this.state.turn !== 'player') return;
      this.state.dragCurrent = this._getPointerCoords(e);
    };

    _onPointerUp = () => {
      if (!this.state.isDraggingAim || this.state.turn !== 'player') return;
      this.state.isDraggingAim = false;

      const dx = this.state.striker.x - this.state.dragCurrent.x;
      const dy = this.state.striker.y - this.state.dragCurrent.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 12) {
        const maxPull = 115;
        const powerRatio = Math.min(1, dist / maxPull);
        const maxSpeed = 14 + (this.strikerSpec.force || 7) * 0.85;
        const speed = 4 + powerRatio * maxSpeed;

        this.state.striker.vx = (dx / dist) * speed;
        this.state.striker.vy = (dy / dist) * speed;
        this.state.pocketedThisTurn = [];
        this.state.lastShooter = 'player';
        this.state.turn = 'moving';

        this.callbacks.onTurnChange('moving', 'Shot fired!');
        if (this.sound && this.sound.playCollision) this.sound.playCollision(0.75);
      }
    };

    _bindEvents() {
      this.canvas.addEventListener('mousedown', this._onPointerDown);
      this.canvas.addEventListener('mousemove', this._onPointerMove);
      window.addEventListener('mouseup', this._onPointerUp);

      this.canvas.addEventListener('touchstart', this._onPointerDown, { passive: true });
      this.canvas.addEventListener('touchmove', this._onPointerMove, { passive: true });
      window.addEventListener('touchend', this._onPointerUp);
    }

    triggerAITurn() {
      if (this.state.turn !== 'ai') return;

      const targets = this.state.pucks.filter(p => !p.pocketed && (p.type === 'opp' || p.type === 'queen'));
      if (targets.length === 0) return;

      let bestShot = null;
      let bestScore = -9999;

      for (let i = 0; i <= 14; i++) {
        const sx = this.minBaselineX + (i / 14) * (this.maxBaselineX - this.minBaselineX);
        let blocked = false;
        for (const p of this.state.pucks) {
          if (!p.pocketed && Math.hypot(sx - p.x, this.baselineYAI - p.y) < this.state.striker.r + p.r + 2) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        for (const target of targets) {
          for (const pocket of this.pockets) {
            const tpDx = pocket.x - target.x;
            const tpDy = pocket.y - target.y;
            const tpDist = Math.hypot(tpDx, tpDy);
            if (tpDist < 1) continue;

            const ghostX = target.x - (tpDx / tpDist) * (target.r + this.state.striker.r);
            const ghostY = target.y - (tpDy / tpDist) * (target.r + this.state.striker.r);

            const stDx = ghostX - sx;
            const stDy = ghostY - this.baselineYAI;
            const stDist = Math.hypot(stDx, stDy);
            if (stDist < 1) continue;

            const dot = (tpDx / tpDist) * (stDx / stDist) + (tpDy / tpDist) * (stDy / stDist);
            if (dot > 0.25) {
              const score = dot * 120 - tpDist * 0.15 - stDist * 0.08 + (target.type === 'queen' ? 20 : 0);
              if (score > bestScore) {
                bestScore = score;
                bestShot = {
                  sx,
                  dx: stDx / stDist,
                  dy: stDy / stDist,
                  power: Math.min(18, Math.max(11, (stDist + tpDist) * 0.042))
                };
              }
            }
          }
        }
      }

      if (!bestShot) {
        const fallback = targets[0];
        const sx = this.size / 2;
        const dx = fallback.x - sx;
        const dy = fallback.y - this.baselineYAI;
        const dist = Math.hypot(dx, dy) || 1;
        bestShot = { sx, dx: dx / dist, dy: dy / dist, power: 14 };
      }

      const angle = Math.atan2(bestShot.dy, bestShot.dx) + (Math.random() - 0.5) * 0.05;
      this.state.striker.x = bestShot.sx;
      this.state.striker.y = this.baselineYAI;
      this.state.striker.pocketed = false;
      this.state.striker.vx = Math.cos(angle) * bestShot.power;
      this.state.striker.vy = Math.sin(angle) * bestShot.power;
      this.state.pocketedThisTurn = [];
      this.state.lastShooter = 'ai';
      this.state.turn = 'moving';

      this.callbacks.onTurnChange('moving', 'Kusal Mendis took a shot!');
      if (this.sound && this.sound.playCollision) this.sound.playCollision(0.7);
    }

    _resolveTurnEnd() {
      const pocketed = this.state.pocketedThisTurn;
      const activeActor = this.state.lastShooter || 'player';

      const pLeft = this.state.pucks.filter(p => !p.pocketed && p.type === 'player').length;
      const oLeft = this.state.pucks.filter(p => !p.pocketed && p.type === 'opp').length;
      const qLeft = this.state.pucks.filter(p => !p.pocketed && p.type === 'queen').length;

      const pScored = this.totalTarget - pLeft;
      const oScored = this.totalTarget - oLeft;
      this.callbacks.onScoreChange(pScored, oScored);

      if (pLeft === 0 && (this.mode === 'disc' || qLeft === 0)) {
        this.state.turn = 'gameover';
        this.callbacks.onTurnChange('gameover', 'Victory!');
        if (this.sound && this.sound.playWin) this.sound.playWin();
        this.state.gameOverTimerId = setTimeout(() => {
          this.callbacks.onMatchOver(true, pScored, oScored);
        }, 900);
        return;
      }

      if (oLeft === 0 && (this.mode === 'disc' || qLeft === 0)) {
        this.state.turn = 'gameover';
        this.callbacks.onTurnChange('gameover', 'Opponent Wins!');
        this.state.gameOverTimerId = setTimeout(() => {
          this.callbacks.onMatchOver(false, pScored, oScored);
        }, 900);
        return;
      }

      let keepTurn = false;
      const ownType = activeActor === 'player' ? 'player' : 'opp';
      const pottedOwn = pocketed.some(t => t === ownType);
      const pottedQueen = pocketed.some(t => t === 'queen');
      const strikerFoul = this.state.striker.pocketed;

      if (strikerFoul) {
        this.callbacks.onBannerChange('Foul! Striker pocketed!');
        const returned = this.state.pucks.find(p => p.pocketed && p.type === ownType);
        if (returned) {
          returned.pocketed = false;
          returned.x = this.size / 2;
          returned.y = this.size / 2;
          returned.vx = 0;
          returned.vy = 0;
        }
        if (this.state.queenPendingCover) {
          const q = this.state.pucks.find(p => p.type === 'queen');
          if (q) { q.pocketed = false; q.x = this.size / 2; q.y = this.size / 2; }
          this.state.queenPendingCover = false;
        }
      } else if (pottedQueen) {
        if (pottedOwn) {
          this.callbacks.onBannerChange('Queen Covered! Extra turn!');
          this.state.queenPendingCover = false;
          keepTurn = true;
        } else {
          this.callbacks.onBannerChange('Queen potted! Cover it on next shot!');
          this.state.queenPendingCover = true;
          keepTurn = true;
        }
      } else if (this.state.queenPendingCover) {
        if (pottedOwn) {
          this.callbacks.onBannerChange('Queen Covered!');
          this.state.queenPendingCover = false;
          keepTurn = true;
        } else {
          this.callbacks.onBannerChange('Failed to cover Queen! Queen returned.');
          const q = this.state.pucks.find(p => p.type === 'queen');
          if (q) { q.pocketed = false; q.x = this.size / 2; q.y = this.size / 2; }
          this.state.queenPendingCover = false;
        }
      } else if (pottedOwn) {
        this.callbacks.onBannerChange(activeActor === 'player' ? 'Nice shot! Shoot again!' : 'Opponent scored! Shoots again.');
        keepTurn = true;
      }

      const nextTurn = keepTurn ? activeActor : (activeActor === 'player' ? 'ai' : 'player');
      this.state.turn = nextTurn;
      this.state.striker.pocketed = false;
      this.state.striker.vx = 0;
      this.state.striker.vy = 0;

      if (nextTurn === 'player') {
        this.state.striker.x = this.size / 2;
        this.state.striker.y = this.baselineYPlayer;
        this.callbacks.onTurnChange('player', "It's your turn! Drag striker to aim");
      } else {
        this.state.striker.x = this.size / 2;
        this.state.striker.y = this.baselineYAI;
        this.callbacks.onTurnChange('ai', 'Kusal Mendis is aiming...');
        this.state.aiTimerId = setTimeout(() => this.triggerAITurn(), 1100);
      }
    }

    _stepPhysics() {
      if (this.state.turn !== 'moving') return;

      const allBodies = [this.state.striker, ...this.state.pucks].filter(b => !b.pocketed);
      const friction = 0.985;
      const minWall = this.borderW + 2;
      const maxWall = this.size - this.borderW - 2;

      for (let step = 0; step < 3; step++) {
        for (const b of allBodies) {
          if (b.pocketed) continue;
          b.x += b.vx / 3;
          b.y += b.vy / 3;

          if (b.x - b.r < minWall) {
            b.x = minWall + b.r;
            b.vx = Math.abs(b.vx) * 0.84;
            if (Math.abs(b.vx) > 1.2 && this.sound && this.sound.playCollision) {
              this.sound.playCollision(Math.abs(b.vx) / 18);
            }
          } else if (b.x + b.r > maxWall) {
            b.x = maxWall - b.r;
            b.vx = -Math.abs(b.vx) * 0.84;
            if (Math.abs(b.vx) > 1.2 && this.sound && this.sound.playCollision) {
              this.sound.playCollision(Math.abs(b.vx) / 18);
            }
          }

          if (b.y - b.r < minWall) {
            b.y = minWall + b.r;
            b.vy = Math.abs(b.vy) * 0.84;
            if (Math.abs(b.vy) > 1.2 && this.sound && this.sound.playCollision) {
              this.sound.playCollision(Math.abs(b.vy) / 18);
            }
          } else if (b.y + b.r > maxWall) {
            b.y = maxWall - b.r;
            b.vy = -Math.abs(b.vy) * 0.84;
            if (Math.abs(b.vy) > 1.2 && this.sound && this.sound.playCollision) {
              this.sound.playCollision(Math.abs(b.vy) / 18);
            }
          }

          for (const pk of this.pockets) {
            if (Math.hypot(b.x - pk.x, b.y - pk.y) < this.pocketR - 3) {
              b.pocketed = true;
              b.vx = 0;
              b.vy = 0;
              if (this.sound && this.sound.playPocket) this.sound.playPocket();
              if (b !== this.state.striker) {
                this.state.pocketedThisTurn.push(b.type);
              }
              break;
            }
          }
        }

        for (let i = 0; i < allBodies.length; i++) {
          for (let j = i + 1; j < allBodies.length; j++) {
            const a = allBodies[i];
            const b = allBodies[j];
            if (a.pocketed || b.pocketed) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.r + b.r;
            if (dist > 0 && dist < minDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = minDist - dist;
              const massA = a === this.state.striker ? 1.45 : 1.0;
              const massB = b === this.state.striker ? 1.45 : 1.0;
              const totalM = massA + massB;

              a.x -= nx * overlap * (massB / totalM);
              a.y -= ny * overlap * (massB / totalM);
              b.x += nx * overlap * (massA / totalM);
              b.y += ny * overlap * (massA / totalM);

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const restitution = 0.91;
                const imp = (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);
                a.vx -= (imp / massA) * nx;
                a.vy -= (imp / massA) * ny;
                b.vx += (imp / massB) * nx;
                b.vy += (imp / massB) * ny;
                if (Math.abs(velAlongNormal) > 0.8 && this.sound && this.sound.playCollision) {
                  this.sound.playCollision(Math.min(1, Math.abs(velAlongNormal) / 14));
                }
              }
            }
          }
        }
      }

      let anyMoving = false;
      for (const b of allBodies) {
        if (b.pocketed) continue;
        b.vx *= friction;
        b.vy *= friction;
        if (Math.hypot(b.vx, b.vy) < 0.14) {
          b.vx = 0;
          b.vy = 0;
        } else {
          anyMoving = true;
        }
      }

      if (!anyMoving) {
        this._resolveTurnEnd();
      }
    }

    _render() {
      const ctx = this.ctx;
      const S = this.size;
      const bw = this.borderW;

      ctx.clearRect(0, 0, S, S);

      // Mahogany Outer Frame
      ctx.fillStyle = '#3b1708';
      ctx.beginPath();
      ctx.roundRect(0, 0, S, S, 24);
      ctx.fill();

      ctx.strokeStyle = '#6d3115';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(2, 2, S - 4, S - 4, 22);
      ctx.stroke();

      // Corner Bumpers
      ctx.fillStyle = '#f97316';
      const bSize = 36;
      ctx.beginPath(); ctx.roundRect(4, 4, bSize, bSize, [20, 4, 4, 4]); ctx.fill();
      ctx.beginPath(); ctx.roundRect(S - 4 - bSize, 4, bSize, bSize, [4, 20, 4, 4]); ctx.fill();
      ctx.beginPath(); ctx.roundRect(4, S - 4 - bSize, bSize, bSize, [4, 4, 4, 20]); ctx.fill();
      ctx.beginPath(); ctx.roundRect(S - 4 - bSize, S - 4 - bSize, bSize, bSize, [4, 4, 20, 4]); ctx.fill();

      // Playing Surface
      const playS = S - bw * 2;
      const surfGrad = ctx.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, 240);
      surfGrad.addColorStop(0, '#e6ba8a');
      surfGrad.addColorStop(1, '#d19b63');
      ctx.fillStyle = surfGrad;
      ctx.beginPath();
      ctx.roundRect(bw, bw, playS, playS, 10);
      ctx.fill();

      // Center Markings
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, 54, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, 13, 0, Math.PI * 2);
      ctx.fill();

      // Baselines
      const drawBaseline = (x1, y1, x2, y2, perpX, perpY) => {
        ctx.strokeStyle = '#5c2810';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.moveTo(x1 + perpX * 16, y1 + perpY * 16);
        ctx.lineTo(x2 + perpX * 16, y2 + perpY * 16);
        ctx.stroke();

        [{ x: x1 + perpX * 8, y: y1 + perpY * 8 }, { x: x2 + perpX * 8, y: y2 + perpY * 8 }].forEach(pt => {
          ctx.fillStyle = '#E07A16';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#5c2810';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        });
      };

      drawBaseline(95, 310, 305, 310, 0, 1);
      drawBaseline(95, 74, 305, 74, 0, 1);
      drawBaseline(74, 95, 74, 305, 1, 0);
      drawBaseline(310, 95, 310, 305, 1, 0);

      // Pockets
      for (const pk of this.pockets) {
        ctx.fillStyle = '#090504';
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, this.pocketR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Pucks
      for (const p of this.state.pucks) {
        if (p.pocketed) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(p.x + 2, p.y + 3, p.r, 0, Math.PI * 2);
        ctx.fill();

        if (p.type === 'player') {
          ctx.fillStyle = this.puckSpec.primary;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = this.puckSpec.secondary;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.62, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'opp') {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.65, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Aiming Guide
      if (this.state.isDraggingAim && this.state.turn === 'player') {
        const dx = this.state.striker.x - this.state.dragCurrent.x;
        const dy = this.state.striker.y - this.state.dragCurrent.y;
        const pullDist = Math.min(115, Math.hypot(dx, dy));
        if (pullDist > 10) {
          const nx = dx / Math.hypot(dx, dy);
          const ny = dy / Math.hypot(dx, dy);
          const aimLen = 65 + (pullDist / 115) * (120 + (this.strikerSpec.aim || 7) * 14);

          ctx.strokeStyle = 'rgba(255, 225, 65, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(this.state.striker.x, this.state.striker.y, 18 + pullDist * 0.38, 0, Math.PI * 2);
          ctx.stroke();

          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(this.state.striker.x + nx * 18, this.state.striker.y + ny * 18);
          ctx.lineTo(this.state.striker.x + nx * aimLen, this.state.striker.y + ny * aimLen);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Striker
      if (!this.state.striker.pocketed) {
        const st = this.state.striker;
        const stGrad = ctx.createRadialGradient(st.x - 4, st.y - 4, 2, st.x, st.y, st.r);
        stGrad.addColorStop(0, this.strikerSpec.color2);
        stGrad.addColorStop(0.65, this.strikerSpec.color1);
        stGrad.addColorStop(1, this.strikerSpec.core);
        ctx.fillStyle = stGrad;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r - 1, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    startLoop() {
      const tick = () => {
        this._stepPhysics();
        this._render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this._clearTimers();
      this.canvas.removeEventListener('mousedown', this._onPointerDown);
      this.canvas.removeEventListener('mousemove', this._onPointerMove);
      window.removeEventListener('mouseup', this._onPointerUp);
      this.canvas.removeEventListener('touchstart', this._onPointerDown);
      this.canvas.removeEventListener('touchmove', this._onPointerMove);
      window.removeEventListener('touchend', this._onPointerUp);
    }
  }

  global.CarromArena = CarromArena;
})(window);
