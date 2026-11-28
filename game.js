const CarromGame = {
  canvas: null,
  ctx: null,
  animId: null,
  arena: null,
  mode: "Disc Pool",

  // Logical coordinate system
  size: 360,
  frameWidth: 24,
  pocketRadius: 19.5,
  puckRadius: 10.5,
  strikerRadius: 14,
  minBaselineX: 76,
  maxBaselineX: 284,

  pucks: [],
  striker: null,
  turn: "player", // 'player' or 'ai'
  isMoving: false,
  isAiming: false,
  draggingSlider: false,
  aimStart: null,
  aimCurrent: null,
  playerScore: 0,
  aiScore: 0,
  targetCount: 6,
  pocketedThisTurn: [],
  foulCommitted: false,
  queenPocketedBy: null,
  queenNeedsCover: false,
  gameOver: false,

  // Bound event handlers for clean removal
  _onWindowMove: null,
  _onWindowUp: null,
  _onCanvasDown: null,

  start(container, arena, mode) {
    this.cleanupEvents();

    this.arena = arena;
    this.mode = mode;
    this.targetCount = arena.puckCount;
    this.playerScore = 0;
    this.aiScore = 0;
    this.turn = "player";
    this.isMoving = false;
    this.isAiming = false;
    this.draggingSlider = false;
    this.gameOver = false;
    this.queenPocketedBy = null;
    this.queenNeedsCover = false;

    container.innerHTML = `
      <div class="relative flex-1 w-full crimson-bg flex flex-col justify-between py-2.5 px-3 select-none overflow-hidden">
        
        <!-- Top Match HUD -->
        <div class="w-full max-w-xl mx-auto flex items-start justify-between z-20 shrink-0">
          <!-- Player HUD -->
          <div class="flex flex-col items-start">
            <div class="flex items-center space-x-2">
              <div id="hud-player-box" class="relative w-12 h-12 rounded-xl p-0.5 bg-gradient-to-b from-amber-300 to-amber-600 ring-2 ring-green-400 shadow-lg">
                <img src="${GameData.player.avatarSvg}" class="w-full h-full rounded-lg object-cover" />
                <span class="absolute -bottom-1 -left-1 text-xs">🎃</span>
              </div>
              <div>
                <div class="text-xs font-extrabold text-white drop-shadow">${GameData.player.name}</div>
                <div class="flex items-center space-x-1.5 mt-0.5">
                  <span id="hud-player-score" class="text-lg font-black text-white leading-none">0</span>
                  <span class="w-4 h-4 rounded-full bg-gradient-to-r from-blue-500 via-yellow-400 to-blue-500 border border-white inline-block shadow"></span>
                </div>
              </div>
            </div>
          </div>

          <!-- Pot Coins -->
          <div class="flex flex-col items-center">
            <div class="text-2xl leading-none drop-shadow">🪙</div>
            <div class="text-base font-black text-white tracking-wide drop-shadow">${arena.prizeCoins.toLocaleString()}</div>
            <div class="text-[10px] font-bold text-amber-200/90 uppercase tracking-wider">${mode}</div>
          </div>

          <!-- Opponent HUD -->
          <div class="flex flex-col items-end">
            <div class="flex items-center space-x-2">
              <div class="text-right">
                <div class="text-xs font-extrabold text-white drop-shadow">${arena.opponent.name}</div>
                <div class="flex items-center justify-end space-x-1.5 mt-0.5">
                  <span class="w-4 h-4 rounded-full bg-gradient-to-b from-gray-600 to-black border border-gray-400 inline-block shadow"></span>
                  <span id="hud-ai-score" class="text-lg font-black text-white leading-none">0</span>
                </div>
              </div>
              <div id="hud-ai-box" class="w-12 h-12 rounded-xl p-0.5 bg-gradient-to-b from-amber-300 to-amber-600 shadow-lg overflow-hidden">
                <div class="w-full h-full rounded-lg bg-gradient-to-tr from-amber-700 to-yellow-500 flex items-center justify-center text-2xl">🧑🏽‍🎤</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Top Rule Toast -->
        <div id="game-rule-banner" class="mx-auto my-1 bg-black/80 text-white text-xs font-bold px-4 py-1.5 rounded-full border border-white/15 shadow-lg z-20 transition-opacity duration-500 shrink-0">
          Pot all your pucks to win the match
        </div>

        <!-- Responsive Carrom Board Canvas -->
        <div id="board-wrapper" class="relative mx-auto my-auto flex items-center justify-center w-full flex-1 min-h-0">
          <canvas id="carrom-canvas" width="360" height="360" class="rounded-[24px] shadow-[0_14px_30px_rgba(0,0,0,0.85)] touch-none max-w-full max-h-full aspect-square"></canvas>
          <div id="chat-bubble" class="hidden absolute top-2 left-4 bg-white text-gray-900 font-bold text-xs px-3 py-1.5 rounded-2xl shadow-lg border-2 border-amber-400 animate-bounce z-30"></div>
        </div>

        <!-- Striker Horizontal Slider -->
        <div class="w-full max-w-[320px] mx-auto my-1.5 z-20 shrink-0">
          <div id="striker-slider-track" class="relative h-8 rounded-full bg-gradient-to-b from-[#4a2511] to-[#6e3b1e] border-2 border-[#9e623c] shadow-inner flex items-center px-1 cursor-pointer touch-none">
            <div id="striker-slider-knob" class="w-7 h-7 rounded-full bg-gradient-to-tr from-[#ff4757] via-[#ffa502] to-[#fff] border-2 border-white shadow-md flex items-center justify-center pointer-events-none" style="transform: translateX(0px);">
              <div class="w-3.5 h-3.5 rounded-full bg-[#1e272e] border border-cyan-300"></div>
            </div>
          </div>
        </div>

        <!-- Bottom Action Bar -->
        <div class="w-full max-w-xl mx-auto flex items-center justify-between z-20 pt-1 shrink-0">
          <button onclick="CarromGame.toggleChatMenu()" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#ffeaa7] via-[#f6b93b] to-[#e58e26] border-2 border-white shadow-[0_0_15px_rgba(246,185,59,0.6)] flex items-center justify-center text-[#4a2305] font-black text-lg active:scale-90">
            💬
          </button>

          <div id="turn-status-pill" class="bg-black/80 text-white text-xs font-bold px-4 py-2 rounded-full border border-white/15 shadow text-center">
            You go first, it's your turn
          </div>

          <button onclick="CarromGame.openMatchMenu()" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#ffeaa7] via-[#f6b93b] to-[#e58e26] border-2 border-white shadow-[0_0_15px_rgba(246,185,59,0.6)] flex items-center justify-center text-[#4a2305] font-black text-xl active:scale-90">
            ≡
          </button>
        </div>

        <!-- Chat Drawer -->
        <div id="chat-drawer" class="hidden absolute bottom-16 left-3 bg-[#3d1e0d]/95 border-2 border-amber-400 rounded-2xl p-2.5 grid grid-cols-2 gap-1.5 z-30 shadow-2xl">
          ${["Well played!", "Nice shot! 🔥", "Oops! 😅", "Good luck!", "Hurry up! ⏱️", "Thanks! 🙌"].map(msg => `
            <button onclick="CarromGame.sendChat('${msg}')" class="bg-[#5c3018] hover:bg-[#7a4222] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg text-left">${msg}</button>
          `).join('')}
        </div>

      </div>
    `;

    this.canvas = document.getElementById("carrom-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.fitCanvasToScreen();

    this.setupBoardPucks();
    this.resetStriker("player");
    this.bindControls();

    setTimeout(() => {
      const banner = document.getElementById("game-rule-banner");
      if (banner) banner.style.opacity = "0";
    }, 3500);

    if (this.animId) cancelAnimationFrame(this.animId);
    this.loop();
  },

  cleanupEvents() {
    if (this._onWindowMove) window.removeEventListener("pointermove", this._onWindowMove);
    if (this._onWindowUp) window.removeEventListener("pointerup", this._onWindowUp);
    if (this._onWindowUp) window.removeEventListener("pointercancel", this._onWindowUp);
    if (this.canvas && this._onCanvasDown) this.canvas.removeEventListener("pointerdown", this._onCanvasDown);
  },

  fitCanvasToScreen() {
    const wrapper = document.getElementById("board-wrapper");
    if (!wrapper || !this.canvas) return;
    const minSide = Math.min(wrapper.clientWidth - 8, wrapper.clientHeight - 8, 540);
    if (minSide > 160) {
      this.canvas.style.width = `${minSide}px`;
      this.canvas.style.height = `${minSide}px`;
    }
  },

  setupBoardPucks() {
    this.pucks = [];
    const cx = this.size / 2;
    const cy = this.size / 2;
    const r = this.puckRadius * 2.08;

    if (this.mode !== "Disc Pool") {
      this.pucks.push({ x: cx, y: cy, vx: 0, vy: 0, type: "queen", active: true });
    }

    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const type = i % 2 === 0 ? "player" : "ai";
      this.pucks.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        vx: 0,
        vy: 0,
        type,
        active: true
      });
    }

    const remaining = Math.max(0, this.targetCount * 2 - 6);
    for (let i = 0; i < remaining; i++) {
      const angle = (i * 2 * Math.PI) / remaining + 0.25;
      const type = i % 2 === 0 ? "player" : "ai";
      this.pucks.push({
        x: cx + Math.cos(angle) * (r * 1.95),
        y: cy + Math.sin(angle) * (r * 1.95),
        vx: 0,
        vy: 0,
        type,
        active: true
      });
    }
  },

  resetStriker(who) {
    this.turn = who;
    this.pocketedThisTurn = [];
    this.foulCommitted = false;
    this.isAiming = false;

    const yPos = who === "player" ? this.size - 62 : 62;
    this.striker = {
      x: this.size / 2,
      y: yPos,
      vx: 0,
      vy: 0,
      active: true
    };

    this.syncSliderToStriker();

    const pBox = document.getElementById("hud-player-box");
    const aBox = document.getElementById("hud-ai-box");
    const statusPill = document.getElementById("turn-status-pill");

    if (who === "player") {
      if (pBox) pBox.classList.add("ring-2", "ring-green-400");
      if (aBox) aBox.classList.remove("ring-2", "ring-green-400");
      if (statusPill) statusPill.textContent = "Your turn — Drag striker to shoot";
    } else {
      if (aBox) aBox.classList.add("ring-2", "ring-green-400");
      if (pBox) pBox.classList.remove("ring-2", "ring-green-400");
      if (statusPill) statusPill.textContent = `${this.arena.opponent.name}'s turn...`;
      setTimeout(() => this.executeAITurn(), 1050);
    }
  },

  syncSliderToStriker() {
    const track = document.getElementById("striker-slider-track");
    const knob = document.getElementById("striker-slider-knob");
    if (!track || !knob || !this.striker) return;

    const maxKnobX = Math.max(0, track.clientWidth - 36);
    const ratio = (this.striker.x - this.minBaselineX) / (this.maxBaselineX - this.minBaselineX);
    const knobX = Math.max(0, Math.min(maxKnobX, ratio * maxKnobX));
    knob.style.transform = `translateX(${knobX}px)`;
  },

  canPlaceStrikerAt(x, y) {
    for (const p of this.pucks) {
      if (!p.active) continue;
      if (Math.hypot(p.x - x, p.y - y) < this.puckRadius + this.strikerRadius + 1) {
        return false;
      }
    }
    return true;
  },

  bindControls() {
    const track = document.getElementById("striker-slider-track");

    const setStrikerFromSlider = (clientX) => {
      if (this.turn !== "player" || this.isMoving || this.gameOver || !track) return;
      const rect = track.getBoundingClientRect();
      const maxKnobX = Math.max(1, rect.width - 36);
      let relX = clientX - rect.left - 18;
      relX = Math.max(0, Math.min(maxKnobX, relX));

      const ratio = relX / maxKnobX;
      const candidateX = this.minBaselineX + ratio * (this.maxBaselineX - this.minBaselineX);

      if (this.canPlaceStrikerAt(candidateX, this.striker.y)) {
        this.striker.x = candidateX;
        this.syncSliderToStriker();
      }
    };

    if (track) {
      track.addEventListener("pointerdown", (e) => {
        if (this.turn !== "player" || this.isMoving || this.gameOver) return;
        this.draggingSlider = true;
        setStrikerFromSlider(e.clientX);
      });
    }

    this._onCanvasDown = (e) => {
      if (this.turn !== "player" || this.isMoving || this.gameOver || !this.striker.active) return;
      const pos = this.getCanvasPos(e);
      const dist = Math.hypot(pos.x - this.striker.x, pos.y - this.striker.y);
      if (dist <= 40) {
        this.isAiming = true;
        this.aimStart = { x: this.striker.x, y: this.striker.y };
        this.aimCurrent = pos;
      }
    };
    this.canvas.addEventListener("pointerdown", this._onCanvasDown);

    this._onWindowMove = (e) => {
      if (this.draggingSlider) {
        setStrikerFromSlider(e.clientX);
      }
      if (this.isAiming) {
        this.aimCurrent = this.getCanvasPos(e);
      }
    };

    this._onWindowUp = () => {
      this.draggingSlider = false;
      if (!this.isAiming) return;
      this.isAiming = false;

      if (!this.aimStart || !this.aimCurrent) return;
      const dx = this.aimStart.x - this.aimCurrent.x;
      const dy = this.aimStart.y - this.aimCurrent.y;
      const pullDist = Math.hypot(dx, dy);

      if (pullDist > 12) {
        const power = Math.min(pullDist, 115) * 0.21;
        const angle = Math.atan2(dy, dx);
        this.striker.vx = Math.cos(angle) * power;
        this.striker.vy = Math.sin(angle) * power;
        this.isMoving = true;
        App.playSound("strike");
      }
    };

    window.addEventListener("pointermove", this._onWindowMove);
    window.addEventListener("pointerup", this._onWindowUp);
    window.addEventListener("pointercancel", this._onWindowUp);
  },

  getCanvasPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.size / rect.width;
    const scaleY = this.size / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  },

  executeAITurn() {
    if (this.turn !== "ai" || this.gameOver) return;

    const targets = this.pucks.filter(p => p.active && (p.type === "ai" || p.type === "queen"));
    const target = targets.length > 0 ? targets[Math.floor(Math.random() * targets.length)] : this.pucks.find(p => p.active);
    if (!target) return;

    const desiredX = Math.max(this.minBaselineX, Math.min(this.maxBaselineX, target.x + (Math.random() * 34 - 17)));
    if (this.canPlaceStrikerAt(desiredX, 62)) {
      this.striker.x = desiredX;
    }
    this.striker.y = 62;
    this.syncSliderToStriker();

    const dx = target.x - this.striker.x;
    const dy = target.y - this.striker.y;
    const angle = Math.atan2(dy, dx) + (Math.random() * 0.06 - 0.03);
    const power = 15.5 + Math.random() * 4.5;

    this.striker.vx = Math.cos(angle) * power;
    this.striker.vy = Math.sin(angle) * power;
    this.isMoving = true;
    App.playSound("strike");
  },

  updatePhysics() {
    if (!this.isMoving) return;

    const minBound = this.frameWidth;
    const maxBound = this.size - this.frameWidth;
    const subSteps = 3;
    const stepFriction = Math.pow(0.982, 1 / subSteps);

    const allBodies = [
      ...(this.striker.active ? [{ obj: this.striker, r: this.strikerRadius, isStriker: true }] : []),
      ...this.pucks.filter(p => p.active).map(p => ({ obj: p, r: this.puckRadius, isStriker: false }))
    ];

    const pockets = [
      { x: minBound + 11, y: minBound + 11 },
      { x: maxBound - 11, y: minBound + 11 },
      { x: minBound + 11, y: maxBound - 11 },
      { x: maxBound - 11, y: maxBound - 11 }
    ];

    for (let step = 0; step < subSteps; step++) {
      // 1. Integrate & Wall Collisions
      allBodies.forEach(b => {
        if (!b.obj.active) return;
        b.obj.x += b.obj.vx / subSteps;
        b.obj.y += b.obj.vy / subSteps;
        b.obj.vx *= stepFriction;
        b.obj.vy *= stepFriction;

        if (b.obj.x - b.r < minBound) {
          b.obj.x = minBound + b.r;
          b.obj.vx = Math.abs(b.obj.vx) * 0.85;
        } else if (b.obj.x + b.r > maxBound) {
          b.obj.x = maxBound - b.r;
          b.obj.vx = -Math.abs(b.obj.vx) * 0.85;
        }

        if (b.obj.y - b.r < minBound) {
          b.obj.y = minBound + b.r;
          b.obj.vy = Math.abs(b.obj.vy) * 0.85;
        } else if (b.obj.y + b.r > maxBound) {
          b.obj.y = maxBound - b.r;
          b.obj.vy = -Math.abs(b.obj.vy) * 0.85;
        }
      });

      // 2. Circle-Circle Collisions
      for (let i = 0; i < allBodies.length; i++) {
        for (let j = i + 1; j < allBodies.length; j++) {
          const A = allBodies[i];
          const B = allBodies[j];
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
              const restitution = 0.9;
              const massA = A.isStriker ? 1.45 : 1;
              const massB = B.isStriker ? 1.45 : 1;
              const impulse = (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);

              A.obj.vx -= (impulse / massA) * nx;
              A.obj.vy -= (impulse / massA) * ny;
              B.obj.vx += (impulse / massB) * nx;
              B.obj.vy += (impulse / massB) * ny;
              App.playSound("hit");
            }
          }
        }
      }

      // 3. Pocket Detection
      pockets.forEach(pk => {
        if (this.striker.active && Math.hypot(this.striker.x - pk.x, this.striker.y - pk.y) < this.pocketRadius) {
          this.striker.active = false;
          this.striker.vx = 0;
          this.striker.vy = 0;
          this.foulCommitted = true;
          App.playSound("pocket");
        }

        this.pucks.forEach(p => {
          if (p.active && Math.hypot(p.x - pk.x, p.y - pk.y) < this.pocketRadius) {
            p.active = false;
            p.vx = 0;
            p.vy = 0;
            this.pocketedThisTurn.push(p.type);
            App.playSound("pocket");
          }
        });
      });
    }

    // Stop tiny velocities
    allBodies.forEach(b => {
      if (b.obj.active && Math.hypot(b.obj.vx, b.obj.vy) < 0.09) {
        b.obj.vx = 0;
        b.obj.vy = 0;
      }
    });

    const anyMoving = allBodies.some(b => b.obj.active && (Math.abs(b.obj.vx) > 0 || Math.abs(b.obj.vy) > 0));
    if (!anyMoving) {
      this.isMoving = false;
      this.evaluateTurnRules();
    }
  },

  evaluateTurnRules() {
    let keepTurn = false;

    if (this.foulCommitted) {
      App.showToast("FOUL! Striker pocketed!");
      const returnType = this.turn;
      const pocketedPuck = this.pucks.find(p => !p.active && p.type === returnType);
      if (pocketedPuck) {
        pocketedPuck.active = true;
        pocketedPuck.x = this.size / 2;
        pocketedPuck.y = this.size / 2;
        pocketedPuck.vx = 0;
        pocketedPuck.vy = 0;
      }
      keepTurn = false;
    } else {
      if (this.pocketedThisTurn.includes("queen")) {
        this.queenPocketedBy = this.turn;
        this.queenNeedsCover = true;
        keepTurn = true;
        App.showToast("Queen Pocketed! Cover it now!");
      }

      if (this.pocketedThisTurn.includes(this.turn)) {
        keepTurn = true;
        if (this.queenNeedsCover && this.queenPocketedBy === this.turn) {
          this.queenNeedsCover = false;
          App.showToast("Queen Covered!");
        }
      } else if (this.queenNeedsCover && !this.pocketedThisTurn.includes("queen")) {
        const q = this.pucks.find(p => p.type === "queen");
        if (q) {
          q.active = true;
          q.x = this.size / 2;
          q.y = this.size / 2;
          q.vx = 0;
          q.vy = 0;
        }
        this.queenNeedsCover = false;
        this.queenPocketedBy = null;
        App.showToast("Queen returned to center!");
      }
    }

    const playerRemaining = this.pucks.filter(p => p.active && p.type === "player").length;
    const aiRemaining = this.pucks.filter(p => p.active && p.type === "ai").length;

    this.playerScore = Math.max(0, this.targetCount - playerRemaining);
    this.aiScore = Math.max(0, this.targetCount - aiRemaining);

    const pScoreEl = document.getElementById("hud-player-score");
    const aScoreEl = document.getElementById("hud-ai-score");
    if (pScoreEl) pScoreEl.textContent = this.playerScore;
    if (aScoreEl) aScoreEl.textContent = this.aiScore;

    if (playerRemaining === 0 && !this.queenNeedsCover) {
      this.endMatch(true);
      return;
    }
    if (aiRemaining === 0 && !this.queenNeedsCover) {
      this.endMatch(false);
      return;
    }

    const nextTurn = keepTurn ? this.turn : (this.turn === "player" ? "ai" : "player");
    this.resetStriker(nextTurn);
  },

  endMatch(playerWon) {
    this.gameOver = true;
    this.cleanupEvents();

    if (playerWon) {
      GameData.player.coins += this.arena.prizeCoins;
      GameData.player.gamesWon += 1;
      App.updateCurrencyUI();
    }

    App.openModalHtml(`
      <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-6 text-center shadow-2xl">
        <div class="text-5xl mb-2">${playerWon ? "🏆" : "💔"}</div>
        <h2 class="font-lilita text-3xl ${playerWon ? "text-amber-300" : "text-red-400"} tracking-wide">
          ${playerWon ? "VICTORY!" : "DEFEAT"}
        </h2>
        <p class="text-sm text-gray-200 mt-1">${playerWon ? `You defeated ${this.arena.opponent.name}!` : `${this.arena.opponent.name} won the match.`}</p>
        <div class="my-4 bg-black/40 rounded-2xl py-3 px-4 border border-amber-400/30">
          <div class="text-xs text-gray-300">Match Prize</div>
          <div class="text-2xl font-black text-amber-300 mt-0.5">
            ${playerWon ? `+${this.arena.prizeCoins.toLocaleString()} 🪙` : "0 🪙"}
          </div>
        </div>
        <button onclick="App.closeModal(); App.navigate('lobby');" class="w-full py-3 rounded-xl gold-banner-btn font-extrabold text-[#4a2305] text-base">
          Back to Lobby
        </button>
      </div>
    `);
  },

  drawBoard() {
    const ctx = this.ctx;
    if (!ctx) return;
    const S = this.size;
    const F = this.frameWidth;

    ctx.clearRect(0, 0, S, S);

    // Outer Wooden Frame
    ctx.fillStyle = "#2b1307";
    ctx.fillRect(0, 0, S, S);

    // Corner Bumpers
    ctx.fillStyle = "#ff7f00";
    const bumperSize = 38;
    ctx.fillRect(0, 0, bumperSize, bumperSize);
    ctx.fillRect(S - bumperSize, 0, bumperSize, bumperSize);
    ctx.fillRect(0, S - bumperSize, bumperSize, bumperSize);
    ctx.fillRect(S - bumperSize, S - bumperSize, bumperSize, bumperSize);

    // Playing Wood Surface
    const woodGrad = ctx.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S * 0.7);
    woodGrad.addColorStop(0, "#ebd0b0");
    woodGrad.addColorStop(0.7, "#d9b38c");
    woodGrad.addColorStop(1, "#c4966c");
    ctx.fillStyle = woodGrad;
    ctx.fillRect(F, F, S - F * 2, S - F * 2);

    // Wood Grain
    ctx.strokeStyle = "rgba(139, 90, 43, 0.08)";
    ctx.lineWidth = 1;
    for (let y = F; y < S - F; y += 6) {
      ctx.beginPath();
      ctx.moveTo(F, y);
      ctx.lineTo(S - F, y);
      ctx.stroke();
    }

    // 4 Corner Pockets
    const pockets = [
      { x: F + 11, y: F + 11 },
      { x: S - F - 11, y: F + 11 },
      { x: F + 11, y: S - F - 11 },
      { x: S - F - 11, y: S - F - 11 }
    ];
    pockets.forEach(pk => {
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, this.pocketRadius, 0, Math.PI * 2);
      ctx.fillStyle = "#111";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#4a2511";
      ctx.stroke();
    });

    // Center Circles
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 54, 0, Math.PI * 2);
    ctx.strokeStyle = "#7a4422";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 16, 0, Math.PI * 2);
    ctx.strokeStyle = "#c0392b";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Baselines
    const drawBaseline = (x1, y1, x2, y2, horizontal) => {
      ctx.strokeStyle = "#6e3b1e";
      ctx.lineWidth = 1.4;
      const offset = 11;
      ctx.beginPath();
      if (horizontal) {
        ctx.moveTo(x1, y1 - offset); ctx.lineTo(x2, y2 - offset);
        ctx.moveTo(x1, y1 + offset); ctx.lineTo(x2, y2 + offset);
      } else {
        ctx.moveTo(x1 - offset, y1); ctx.lineTo(x2 - offset, y2);
        ctx.moveTo(x1 + offset, y1); ctx.lineTo(x2 + offset, y2);
      }
      ctx.stroke();

      [{ x: x1, y: y1 }, { x: x2, y: y2 }].forEach(pt => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, offset, 0, Math.PI * 2);
        ctx.fillStyle = "#e67e22";
        ctx.fill();
        ctx.strokeStyle = "#5c2c0c";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    };

    drawBaseline(this.minBaselineX, 62, this.maxBaselineX, 62, true);
    drawBaseline(this.minBaselineX, S - 62, this.maxBaselineX, S - 62, true);
    drawBaseline(62, this.minBaselineX, 62, this.maxBaselineX, false);
    drawBaseline(S - 62, this.minBaselineX, S - 62, this.maxBaselineX, false);

    // Pucks
    this.pucks.forEach(p => {
      if (!p.active) return;
      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.beginPath();
      ctx.arc(1.5, 2, this.puckRadius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, this.puckRadius, 0, Math.PI * 2);

      if (p.type === "player") {
        ctx.fillStyle = "#1e90ff";
        ctx.fill();
        ctx.fillStyle = "#ffd32a";
        ctx.fillRect(-4.5, -this.puckRadius + 1, 9, (this.puckRadius - 1) * 2);
        ctx.strokeStyle = "#0c2461";
      } else if (p.type === "ai") {
        const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, this.puckRadius);
        g.addColorStop(0, "#57606f");
        g.addColorStop(1, "#1e272e");
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = "#000";
      } else {
        const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, this.puckRadius);
        g.addColorStop(0, "#ff6b81");
        g.addColorStop(1, "#b33939");
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = "#6f1e51";
      }

      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, this.puckRadius * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    });

    // Aim Line & Power Ring
    if (this.isAiming && this.aimStart && this.aimCurrent && this.striker.active) {
      const dx = this.aimStart.x - this.aimCurrent.x;
      const dy = this.aimStart.y - this.aimCurrent.y;
      const pull = Math.min(Math.hypot(dx, dy), 115);
      const angle = Math.atan2(dy, dx);

      ctx.beginPath();
      ctx.arc(this.striker.x, this.striker.y, 18 + pull * 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 165, 2, 0.75)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(this.striker.x, this.striker.y);
      ctx.lineTo(
        this.striker.x + Math.cos(angle) * (pull * 2.2),
        this.striker.y + Math.sin(angle) * (pull * 2.2)
      );
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Striker
    if (this.striker && this.striker.active) {
      ctx.save();
      ctx.translate(this.striker.x, this.striker.y);

      const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, this.strikerRadius + 5);
      aura.addColorStop(0, "#ff4757");
      aura.addColorStop(0.7, "#ffa502");
      aura.addColorStop(1, "rgba(255,165,2,0)");
      ctx.beginPath();
      ctx.arc(0, 0, this.strikerRadius + 5, 0, Math.PI * 2);
      ctx.fillStyle = aura;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, this.strikerRadius, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#ff4757";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, this.strikerRadius * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = "#1e272e";
      ctx.fill();

      ctx.restore();
    }
  },

  loop() {
    this.updatePhysics();
    this.drawBoard();
    this.animId = requestAnimationFrame(() => this.loop());
  },

  toggleChatMenu() {
    const drawer = document.getElementById("chat-drawer");
    if (drawer) drawer.classList.toggle("hidden");
  },

  sendChat(msg) {
    this.toggleChatMenu();
    const bubble = document.getElementById("chat-bubble");
    if (bubble) {
      bubble.textContent = msg;
      bubble.classList.remove("hidden");
      setTimeout(() => bubble.classList.add("hidden"), 2500);
    }
  },

  openMatchMenu() {
    App.openModalHtml(`
      <div class="rounded-2xl bg-[#4a2511] border-2 border-amber-400 p-5 text-center space-y-3">
        <h3 class="text-lg font-extrabold text-amber-300">Match Menu</h3>
        <button onclick="App.closeModal()" class="w-full py-2.5 rounded-xl bg-green-600 font-bold text-white">Resume Match</button>
        <button onclick="CarromGame.cleanupEvents(); App.closeModal(); App.navigate('lobby');" class="w-full py-2.5 rounded-xl bg-red-600 font-bold text-white">Leave Match</button>
      </div>
    `);
  }
};
