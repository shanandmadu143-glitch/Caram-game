const CarromGame = {
  canvas: null,
  ctx: null,
  animId: null,
  arena: null,
  mode: "Disc Pool",

  // Board Geometry (Logical 360x360 coordinates scaled cleanly to screen)
  size: 360,
  frameWidth: 24,
  pocketRadius: 19,
  puckRadius: 10.5,
  strikerRadius: 14,

  // Match State
  pucks: [],
  striker: null,
  turn: "player", // 'player' or 'ai'
  isMoving: false,
  isAiming: false,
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

  start(container, arena, mode) {
    this.arena = arena;
    this.mode = mode;
    this.targetCount = arena.puckCount;
    this.playerScore = 0;
    this.aiScore = 0;
    this.turn = "player";
    this.isMoving = false;
    this.isAiming = false;
    this.gameOver = false;
    this.queenPocketedBy = null;
    this.queenNeedsCover = false;

    container.innerHTML = `
      <div class="relative flex-1 crimson-bg flex flex-col justify-between py-2.5 px-3 select-none overflow-hidden">
        
        <!-- Top Match HUD -->
        <div class="flex items-start justify-between z-20">
          <!-- Left: Player (wasana) -->
          <div class="flex flex-col items-start">
            <div class="flex items-center space-x-2">
              <div id="hud-player-box" class="relative w-12 h-12 rounded-xl p-0.5 bg-gradient-to-b from-amber-300 to-amber-600 ring-2 ring-green-400 shadow-lg">
                <img src="${GameData.player.avatarSvg}" class="w-full h-full rounded-lg object-cover" />
                <span class="absolute -bottom-1 -left-1 text-xs">🎃</span>
              </div>
              <div>
                <div class="text-xs font-extrabold text-white drop-shadow">${GameData.player.name}</div>
                <div class="flex items-center space-x-1.5 mt-0.5">
                  <span id="hud-player-score" class="text-lg font-black text-white">0</span>
                  <span class="w-4 h-4 rounded-full bg-gradient-to-r from-blue-500 via-yellow-400 to-blue-500 border border-white inline-block shadow"></span>
                </div>
              </div>
            </div>
          </div>

          <!-- Center: Prize Pot -->
          <div class="flex flex-col items-center">
            <div class="text-2xl leading-none drop-shadow">🪙</div>
            <div class="text-base font-black text-white tracking-wide drop-shadow">${arena.prizeCoins.toLocaleString()}</div>
          </div>

          <!-- Right: Opponent -->
          <div class="flex flex-col items-end">
            <div class="flex items-center space-x-2">
              <div class="text-right">
                <div class="text-xs font-extrabold text-white drop-shadow">${arena.opponent.name}</div>
                <div class="flex items-center justify-end space-x-1.5 mt-0.5">
                  <span class="w-4 h-4 rounded-full bg-gradient-to-b from-gray-600 to-black border border-gray-400 inline-block shadow"></span>
                  <span id="hud-ai-score" class="text-lg font-black text-white">0</span>
                </div>
              </div>
              <div id="hud-ai-box" class="w-12 h-12 rounded-xl p-0.5 bg-gradient-to-b from-amber-300 to-amber-600 shadow-lg overflow-hidden">
                <div class="w-full h-full rounded-lg bg-gradient-to-tr from-amber-700 to-yellow-500 flex items-center justify-center text-2xl">🧑🏽‍🎤</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Top Rule Toast -->
        <div id="game-rule-banner" class="mx-auto bg-black/80 text-white text-xs font-bold px-4 py-1.5 rounded-full border border-white/15 shadow-lg z-20 transition-opacity duration-500">
          Pot all your pucks to win the match
        </div>

        <!-- Center 2D Carrom Board Canvas -->
        <div class="relative mx-auto my-auto flex items-center justify-center">
          <canvas id="carrom-canvas" width="360" height="360" class="rounded-[24px] shadow-[0_14px_30px_rgba(0,0,0,0.85)] touch-none"></canvas>
          
          <!-- Quick Chat Bubble -->
          <div id="chat-bubble" class="hidden absolute top-2 left-4 bg-white text-gray-900 font-bold text-xs px-3 py-1.5 rounded-2xl shadow-lg border-2 border-amber-400 animate-bounce"></div>
        </div>

        <!-- Striker Horizontal Slider Track -->
        <div class="w-full max-w-[280px] mx-auto my-1 z-20">
          <div id="striker-slider-track" class="relative h-8 rounded-full bg-gradient-to-b from-[#4a2511] to-[#6e3b1e] border-2 border-[#9e623c] shadow-inner flex items-center px-2 cursor-pointer">
            <div id="striker-slider-knob" class="w-7 h-7 rounded-full bg-gradient-to-tr from-[#ff4757] via-[#ffa502] to-[#fff] border-2 border-white shadow-md flex items-center justify-center transition-transform duration-75" style="transform: translateX(114px);">
              <div class="w-3.5 h-3.5 rounded-full bg-[#1e272e] border border-cyan-300"></div>
            </div>
          </div>
        </div>

        <!-- Bottom Bar: Chat Button + Turn Status Pill + Menu Button -->
        <div class="flex items-center justify-between z-20 pt-1">
          <button onclick="CarromGame.toggleChatMenu()" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#ffeaa7] via-[#f6b93b] to-[#e58e26] border-2 border-white shadow-[0_0_15px_rgba(246,185,59,0.6)] flex items-center justify-center text-[#4a2305] font-black text-lg active:scale-90">
            💬
          </button>

          <div id="turn-status-pill" class="bg-black/80 text-white text-xs font-bold px-4 py-2 rounded-full border border-white/15 shadow">
            You go first, it's your turn
          </div>

          <button onclick="CarromGame.openMatchMenu()" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#ffeaa7] via-[#f6b93b] to-[#e58e26] border-2 border-white shadow-[0_0_15px_rgba(246,185,59,0.6)] flex items-center justify-center text-[#4a2305] font-black text-xl active:scale-90">
            ≡
          </button>
        </div>

        <!-- Quick Chat Emotes Drawer -->
        <div id="chat-drawer" class="hidden absolute bottom-16 left-3 bg-[#3d1e0d]/95 border-2 border-amber-400 rounded-2xl p-2.5 grid grid-cols-2 gap-1.5 z-30 shadow-2xl">
          ${["Well played!", "Nice shot! 🔥", "Oops! 😅", "Good luck!", "Hurry up! ⏱️", "Thanks! 🙌"].map(msg => `
            <button onclick="CarromGame.sendChat('${msg}')" class="bg-[#5c3018] hover:bg-[#7a4222] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg text-left">${msg}</button>
          `).join('')}
        </div>

      </div>
    `;

    this.canvas = document.getElementById("carrom-canvas");
    this.ctx = this.canvas.getContext("2d");

    this.setupBoardPucks();
    this.resetStriker("player");
    this.bindControls();
    this.bindSlider();

    setTimeout(() => {
      const banner = document.getElementById("game-rule-banner");
      if (banner) banner.style.opacity = "0";
    }, 3500);

    if (this.animId) cancelAnimationFrame(this.animId);
    this.loop();
  },

  setupBoardPucks() {
    this.pucks = [];
    const cx = this.size / 2;
    const cy = this.size / 2;
    const r = this.puckRadius * 2.08;

    // Include Red Queen in Carrom / Freestyle modes
    if (this.mode !== "Disc Pool") {
      this.pucks.push({ x: cx, y: cy, vx: 0, vy: 0, type: "queen", active: true });
    }

    // Inner ring (6 pucks alternating player & ai)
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

    // Outer ring if 6 or 9 pieces
    const remaining = this.targetCount * 2 - 6;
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

    const yPos = who === "player" ? this.size - 62 : 62;
    this.striker = {
      x: this.size / 2,
      y: yPos,
      vx: 0,
      vy: 0,
      active: true
    };

    // Update Slider Knob to center
    const knob = document.getElementById("striker-slider-knob");
    if (knob) knob.style.transform = `translateX(114px)`;

    // Update Turn HUD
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
      setTimeout(() => this.executeAITurn(), 1100);
    }
  },

  bindSlider() {
    const track = document.getElementById("striker-slider-track");
    const knob = document.getElementById("striker-slider-knob");
    if (!track || !knob) return;

    const minBoardX = 76;
    const maxBoardX = this.size - 76;

    const handleSlide = (clientX) => {
      if (this.turn !== "player" || this.isMoving || this.gameOver) return;
      const rect = track.getBoundingClientRect();
      const maxKnobX = rect.width - 36;
      let relX = clientX - rect.left - 18;
      relX = Math.max(0, Math.min(maxKnobX, relX));
      knob.style.transform = `translateX(${relX}px)`;

      const ratio = relX / maxKnobX;
      this.striker.x = minBoardX + ratio * (maxBoardX - minBoardX);
    };

    let draggingSlider = false;
    track.addEventListener("pointerdown", (e) => {
      draggingSlider = true;
      handleSlide(e.clientX);
    });
    window.addEventListener("pointermove", (e) => {
      if (draggingSlider) handleSlide(e.clientX);
    });
    window.addEventListener("pointerup", () => {
      draggingSlider = false;
    });
  },

  bindControls() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.size / rect.width;
      const scaleY = this.size / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.turn !== "player" || this.isMoving || this.gameOver) return;
      const pos = getPos(e);
      const dist = Math.hypot(pos.x - this.striker.x, pos.y - this.striker.y);
      if (dist <= 36) {
        this.isAiming = true;
        this.aimStart = { x: this.striker.x, y: this.striker.y };
        this.aimCurrent = pos;
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isAiming) return;
      this.aimCurrent = getPos(e);
    });

    window.addEventListener("pointerup", () => {
      if (!this.isAiming) return;
      this.isAiming = false;

      const dx = this.aimStart.x - this.aimCurrent.x;
      const dy = this.aimStart.y - this.aimCurrent.y;
      const pullDist = Math.hypot(dx, dy);

      if (pullDist > 12) {
        const power = Math.min(pullDist, 110) * 0.21;
        const angle = Math.atan2(dy, dx);
        this.striker.vx = Math.cos(angle) * power;
        this.striker.vy = Math.sin(angle) * power;
        this.isMoving = true;
        App.playSound("strike");
      }
    });
  },

  executeAITurn() {
    if (this.turn !== "ai" || this.gameOver) return;

    // Pick an active AI puck or Queen
    const targets = this.pucks.filter(p => p.active && (p.type === "ai" || p.type === "queen"));
    const target = targets.length > 0 ? targets[Math.floor(Math.random() * targets.length)] : this.pucks.find(p => p.active);

    if (!target) return;

    // Position AI striker on top baseline
    this.striker.x = Math.max(80, Math.min(this.size - 80, target.x + (Math.random() * 40 - 20)));
    this.striker.y = 62;

    const dx = target.x - this.striker.x;
    const dy = target.y - this.striker.y;
    const angle = Math.atan2(dy, dx) + (Math.random() * 0.08 - 0.04);
    const power = 15 + Math.random() * 5;

    this.striker.vx = Math.cos(angle) * power;
    this.striker.vy = Math.sin(angle) * power;
    this.isMoving = true;
    App.playSound("strike");
  },

  updatePhysics() {
    if (!this.isMoving) return;

    const minBound = this.frameWidth;
    const maxBound = this.size - this.frameWidth;
    const friction = 0.982;

    const allBodies = [
      { obj: this.striker, r: this.strikerRadius, isStriker: true },
      ...this.pucks.filter(p => p.active).map(p => ({ obj: p, r: this.puckRadius, isStriker: false }))
    ];

    // Move & Wall Bounce
    allBodies.forEach(b => {
      b.obj.x += b.obj.vx;
      b.obj.y += b.obj.vy;
      b.obj.vx *= friction;
      b.obj.vy *= friction;

      if (Math.hypot(b.obj.vx, b.obj.vy) < 0.08) {
        b.obj.vx = 0;
        b.obj.vy = 0;
      }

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

    // Elastic Circle-Circle Collisions
    for (let i = 0; i < allBodies.length; i++) {
      for (let j = i + 1; j < allBodies.length; j++) {
        const A = allBodies[i];
        const B = allBodies[j];
        const dx = B.obj.x - A.obj.x;
        const dy = B.obj.y - A.obj.y;
        const dist = Math.hypot(dx, dy);
        const minDist = A.r + B.r;

        if (dist < minDist && dist > 0) {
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
            const impulse = -(1 + restitution) * velAlongNormal / 2;
            A.obj.vx -= impulse * nx;
            A.obj.vy -= impulse * ny;
            B.obj.vx += impulse * nx;
            B.obj.vy += impulse * ny;
            App.playSound("hit");
          }
        }
      }
    }

    // Pocket Detection
    const pockets = [
      { x: minBound + 11, y: minBound + 11 },
      { x: maxBound - 11, y: minBound + 11 },
      { x: minBound + 11, y: maxBound - 11 },
      { x: maxBound - 11, y: maxBound - 11 }
    ];

    pockets.forEach(pk => {
      // Check Striker Foul
      if (this.striker.active && Math.hypot(this.striker.x - pk.x, this.striker.y - pk.y) < this.pocketRadius) {
        this.striker.active = false;
        this.striker.vx = 0;
        this.striker.vy = 0;
        this.foulCommitted = true;
        App.playSound("pocket");
      }

      // Check Pucks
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

    // Check if everything stopped
    const anyMoving = allBodies.some(b => b.obj.active && (Math.abs(b.obj.vx) > 0 || Math.abs(b.obj.vy) > 0));
    if (!anyMoving) {
      this.isMoving = false;
      this.evaluateTurnRules();
    }
  },

  evaluateTurnRules() {
    let keepTurn = false;

    // Handle Foul (Striker potted)
    if (this.foulCommitted) {
      App.showToast("FOUL! Striker pocketed!");
      // Return one pocketed puck back to center
      const returnType = this.turn;
      const pocketedPuck = this.pucks.find(p => !p.active && p.type === returnType);
      if (pocketedPuck) {
        pocketedPuck.active = true;
        pocketedPuck.x = this.size / 2;
        pocketedPuck.y = this.size / 2;
      }
      keepTurn = false;
    } else {
      // Check Queen logic
      if (this.pocketedThisTurn.includes("queen")) {
        this.queenPocketedBy = this.turn;
        this.queenNeedsCover = true;
        keepTurn = true;
        App.showToast("Queen Pocketed! Cover it now!");
      }

      // Check if own puck was pocketed
      if (this.pocketedThisTurn.includes(this.turn)) {
        keepTurn = true;
        if (this.queenNeedsCover && this.queenPocketedBy === this.turn) {
          this.queenNeedsCover = false;
          App.showToast("Queen Covered! +3 Bonus!");
        }
      } else if (this.queenNeedsCover && !this.pocketedThisTurn.includes("queen")) {
        // Failed to cover queen -> return queen to center
        const q = this.pucks.find(p => p.type === "queen");
        if (q) {
          q.active = true;
          q.x = this.size / 2;
          q.y = this.size / 2;
        }
        this.queenNeedsCover = false;
        this.queenPocketedBy = null;
        App.showToast("Queen returned to center!");
      }
    }

    // Update Scores
    const playerRemaining = this.pucks.filter(p => p.active && p.type === "player").length;
    const aiRemaining = this.pucks.filter(p => p.active && p.type === "ai").length;

    this.playerScore = this.targetCount - playerRemaining;
    this.aiScore = this.targetCount - aiRemaining;

    document.getElementById("hud-player-score").textContent = this.playerScore;
    document.getElementById("hud-ai-score").textContent = this.aiScore;

    // Check Win Condition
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
    const S = this.size;
    const F = this.frameWidth;

    ctx.clearRect(0, 0, S, S);

    // 1. Dark Outer Wooden Frame
    ctx.fillStyle = "#2b1307";
    ctx.fillRect(0, 0, S, S);

    // 2. Bright Orange Corner Bumpers
    ctx.fillStyle = "#ff7f00";
    const bumperSize = 38;
    ctx.fillRect(0, 0, bumperSize, bumperSize);
    ctx.fillRect(S - bumperSize, 0, bumperSize, bumperSize);
    ctx.fillRect(0, S - bumperSize, bumperSize, bumperSize);
    ctx.fillRect(S - bumperSize, S - bumperSize, bumperSize, bumperSize);

    // 3. Light Wood Playing Surface
    const woodGrad = ctx.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S * 0.7);
    woodGrad.addColorStop(0, "#ebd0b0");
    woodGrad.addColorStop(0.7, "#d9b38c");
    woodGrad.addColorStop(1, "#c4966c");
    ctx.fillStyle = woodGrad;
    ctx.fillRect(F, F, S - F * 2, S - F * 2);

    // Subtle Wood Grain Lines
    ctx.strokeStyle = "rgba(139, 90, 43, 0.08)";
    ctx.lineWidth = 1;
    for (let y = F; y < S - F; y += 6) {
      ctx.beginPath();
      ctx.moveTo(F, y);
      ctx.lineTo(S - F, y);
      ctx.stroke();
    }

    // 4. Four Corner Pockets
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

    // 5. Center Decorative Circle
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

    // 6. Four Double Baselines with Orange Circles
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

      // End Orange Circles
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

    drawBaseline(76, 62, S - 76, 62, true);       // Top
    drawBaseline(76, S - 62, S - 76, S - 62, true); // Bottom
    drawBaseline(62, 76, 62, S - 76, false);      // Left
    drawBaseline(S - 62, 76, S - 62, S - 76, false);// Right

    // 7. Draw Pucks (Blue/Yellow Candy vs Black vs Red Queen)
    this.pucks.forEach(p => {
      if (!p.active) return;
      ctx.save();
      ctx.translate(p.x, p.y);

      // Shadow
      ctx.beginPath();
      ctx.arc(1.5, 2, this.puckRadius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, this.puckRadius, 0, Math.PI * 2);

      if (p.type === "player") {
        // Candy Blue & Yellow Striped Puck
        ctx.fillStyle = "#1e90ff";
        ctx.fill();
        ctx.fillStyle = "#ffd32a";
        ctx.fillRect(-4.5, -this.puckRadius + 1, 9, (this.puckRadius - 1) * 2);
        ctx.strokeStyle = "#0c2461";
      } else if (p.type === "ai") {
        // Glossy Black Puck
        const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, this.puckRadius);
        g.addColorStop(0, "#57606f");
        g.addColorStop(1, "#1e272e");
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = "#000";
      } else {
        // Red Queen
        const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, this.puckRadius);
        g.addColorStop(0, "#ff6b81");
        g.addColorStop(1, "#b33939");
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = "#6f1e51";
      }

      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Inner Ring
      ctx.beginPath();
      ctx.arc(0, 0, this.puckRadius * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    });

    // 8. Draw Aiming Trajectory & Power Circle
    if (this.isAiming && this.aimStart && this.aimCurrent) {
      const dx = this.aimStart.x - this.aimCurrent.x;
      const dy = this.aimStart.y - this.aimCurrent.y;
      const pull = Math.min(Math.hypot(dx, dy), 110);
      const angle = Math.atan2(dy, dx);

      // Power Ring around Striker
      ctx.beginPath();
      ctx.arc(this.striker.x, this.striker.y, 18 + pull * 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 165, 2, 0.75)";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Dotted Aim Line
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(this.striker.x, this.striker.y);
      ctx.lineTo(this.striker.x + Math.cos(angle) * (pull * 2.1), this.striker.y + Math.sin(angle) * (pull * 2.1));
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // 9. Draw Redline Glowing Striker
    if (this.striker && this.striker.active) {
      ctx.save();
      ctx.translate(this.striker.x, this.striker.y);

      // Fiery Aura
      const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, this.strikerRadius + 5);
      aura.addColorStop(0, "#ff4757");
      aura.addColorStop(0.7, "#ffa502");
      aura.addColorStop(1, "rgba(255,165,2,0)");
      ctx.beginPath();
      ctx.arc(0, 0, this.strikerRadius + 5, 0, Math.PI * 2);
      ctx.fillStyle = aura;
      ctx.fill();

      // Striker Core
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
        <button onclick="App.closeModal(); App.navigate('lobby');" class="w-full py-2.5 rounded-xl bg-red-600 font-bold text-white">Leave Match</button>
      </div>
    `);
  }
};
