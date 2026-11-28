function getSafeAvatarSrc(avatarValue) {
  if (!avatarValue) {
    return "data:image/svg+xml;utf8," + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#78350f"/>
          </linearGradient>
        </defs>
        <rect width="80" height="80" rx="14" fill="url(#bg)"/>
        <circle cx="40" cy="30" r="14" fill="#fde68a"/>
        <path d="M16 72c2-15 12-23 24-23s22 8 24 23" fill="#1e293b"/>
        <path d="M18 24l22-12 22 12-22 6z" fill="#111827"/>
      </svg>
    `);
  }

  const trimmed = String(avatarValue).trim();
  if (trimmed.startsWith("<svg")) {
    return "data:image/svg+xml;utf8," + encodeURIComponent(trimmed);
  }
  return trimmed.replace(/"/g, "&quot;");
}

function escapeHtmlText(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const CarromGame = {
  canvas: null,
  ctx: null,
  animId: null,
  arena: null,
  mode: "Disc Pool",

  // Multiplayer metadata
  isMultiplayer: false,
  myUid: null,
  opponentUid: null,
  roomId: null,

  // Logical coordinate system
  size: 360,
  frameWidth: 24,
  pocketRadius: 19.5,
  puckRadius: 10.5,
  strikerRadius: 14,
  minBaselineX: 76,
  maxBaselineX: 284,

  // Balanced speed & controlled post-hit slide tuning
  maxPullDist: 95,
  powerMultiplier: 0.125,
  maxStrikerSpeed: 13.5,
  impactDamping: 0.76,
  surfaceFriction: 0.942,
  lowSpeedDrag: 0.86,
  wallRestitution: 0.56,
  puckRestitution: 0.52,
  stopSpeedThreshold: 0.24,

  pucks: [],
  striker: null,
  particles: [],
  floatingTexts: [],
  turn: "player", // 'player' or 'ai'
  isMoving: false,
  isAiming: false,
  draggingSlider: false,
  aimStart: null,
  aimCurrent: null,
  playerScore: 0,
  aiScore: 0,
  targetCount: 6,
  isBreakShot: true,
  pocketedThisTurn: [],
  foulCommitted: false,
  queenPocketedBy: null,
  queenNeedsCover: false,
  queenCovered: false,
  gameOver: false,
  tick: 0,

  _onWindowMove: null,
  _onWindowUp: null,
  _onCanvasDown: null,
  _onResize: null,

  start(container, arena, mode) {
    this.cleanupEvents();

    this.arena = arena || { name: "Arena", prizeCoins: 500, puckCount: 6, opponent: { name: "Opponent" } };
    this.mode = mode || "Disc Pool";
    this.targetCount = this.arena.puckCount || 6;
    this.isMultiplayer = false;
    this.myUid = null;
    this.opponentUid = null;
    this.roomId = null;

    this.playerScore = 0;
    this.aiScore = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.turn = "player";
    this.isMoving = false;
    this.isAiming = false;
    this.draggingSlider = false;
    this.gameOver = false;
    this.isBreakShot = true;
    this.queenPocketedBy = null;
    this.queenNeedsCover = false;
    this.queenCovered = false;
    this.tick = 0;

    const playerNameEscaped = escapeHtmlText(GameData?.player?.name || "wasana");
    const opponentNameEscaped = escapeHtmlText(this.arena?.opponent?.name || "Opponent");
    const modeEscaped = escapeHtmlText(this.mode);
    const prizeCoinsFormatted = Number(this.arena?.prizeCoins || 0).toLocaleString();

    container.innerHTML = `
      <div class="relative flex-1 w-full crimson-bg flex flex-col justify-between py-2.5 px-3 select-none overflow-hidden">

        <!-- Top Match HUD -->
        <div class="w-full max-w-xl mx-auto flex items-center justify-between z-20 shrink-0 gap-1.5">
          <!-- Player HUD -->
          <div class="flex items-center space-x-1.5 min-w-0 flex-1">
            <div id="hud-player-box" class="relative w-11 h-11 rounded-xl p-0.5 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-800 ring-2 ring-emerald-400 shadow-[0_4px_12px_rgba(16,185,129,0.45)] shrink-0">
              <div id="hud-player-avatar-slot" class="w-full h-full rounded-[10px] overflow-hidden bg-amber-900"></div>
              <span class="absolute -bottom-1 -left-1 text-[11px] leading-none drop-shadow">🎃</span>
              <span id="queen-badge-player" class="hidden absolute -top-1.5 -right-1.5 px-1 py-0.2 rounded-full bg-rose-600 text-[9px] font-black text-white border border-amber-200 shadow">👑Q</span>
            </div>
            <div class="min-w-0">
              <div class="text-[11px] font-extrabold text-white drop-shadow truncate">${playerNameEscaped}</div>
              <div class="flex items-center space-x-1 mt-0.5">
                <span id="hud-player-score" class="text-base font-black text-white leading-none drop-shadow">0</span>
                <span class="w-3.5 h-3.5 rounded-full bg-gradient-to-r from-sky-500 via-amber-300 to-sky-500 border border-white inline-block shadow shrink-0"></span>
                <span id="hud-player-rem" class="text-[9px] font-bold text-amber-200/85 whitespace-nowrap"></span>
              </div>
            </div>
          </div>

          <!-- Pot & Mode Pill -->
          <div class="flex flex-col items-center shrink-0 bg-black/45 backdrop-blur-sm px-2.5 py-1 rounded-2xl border border-amber-400/35 shadow-inner">
            <div class="flex items-center space-x-1">
              <span class="text-base leading-none drop-shadow">🪙</span>
              <span class="text-sm font-black text-amber-300 tracking-wide drop-shadow whitespace-nowrap">${prizeCoinsFormatted}</span>
            </div>
            <div class="text-[9px] font-extrabold text-amber-100/90 uppercase tracking-wider whitespace-nowrap">${modeEscaped}</div>
          </div>

          <!-- Opponent HUD -->
          <div class="flex items-center justify-end space-x-1.5 min-w-0 flex-1">
            <div class="text-right min-w-0">
              <div class="text-[11px] font-extrabold text-white drop-shadow truncate">${opponentNameEscaped}</div>
              <div class="flex items-center justify-end space-x-1 mt-0.5">
                <span id="hud-ai-rem" class="text-[9px] font-bold text-amber-200/85 whitespace-nowrap"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-gradient-to-b from-slate-600 to-slate-950 border border-slate-300 inline-block shadow shrink-0"></span>
                <span id="hud-ai-score" class="text-base font-black text-white leading-none drop-shadow">0</span>
              </div>
            </div>
            <div id="hud-ai-box" class="relative w-11 h-11 rounded-xl p-0.5 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-800 shadow-lg shrink-0">
              <div class="w-full h-full rounded-[10px] bg-gradient-to-tr from-amber-800 to-yellow-500 flex items-center justify-center text-xl overflow-hidden">🧑🏽‍🎤</div>
              <span id="queen-badge-ai" class="hidden absolute -top-1.5 -left-1.5 px-1 py-0.2 rounded-full bg-rose-600 text-[9px] font-black text-white border border-amber-200 shadow">👑Q</span>
            </div>
          </div>
        </div>

        <!-- Top Rule Toast -->
        <div id="game-rule-banner" class="mx-auto my-1 bg-gradient-to-r from-black/85 via-stone-900/90 to-black/85 text-amber-100 text-xs font-bold px-4 py-1.5 rounded-full border border-amber-400/30 shadow-lg z-20 transition-opacity duration-500 shrink-0 text-center">
          ${this.getModeRuleHint()}
        </div>

        <!-- Responsive Carrom Board Canvas -->
        <div id="board-wrapper" class="relative mx-auto my-auto flex items-center justify-center w-full flex-1 min-h-0">
          <canvas id="carrom-canvas" class="rounded-[24px] shadow-[0_20px_42px_rgba(0,0,0,0.92)] touch-none max-w-full max-h-full aspect-square"></canvas>
          <div id="chat-bubble" class="hidden absolute top-2 left-4 bg-gradient-to-b from-white to-amber-50 text-gray-900 font-extrabold text-xs px-3.5 py-1.5 rounded-2xl shadow-xl border-2 border-amber-400 animate-bounce z-30"></div>
        </div>

        <!-- Striker Horizontal Slider -->
        <div class="w-full max-w-[320px] mx-auto my-1.5 z-20 shrink-0">
          <div id="striker-slider-track" class="relative h-8 rounded-full bg-gradient-to-b from-[#3b1c0c] via-[#5c2f16] to-[#3b1c0c] border-2 border-amber-500/60 shadow-[inset_0_3px_8px_rgba(0,0,0,0.8)] flex items-center px-1 cursor-pointer touch-none">
            <div id="striker-slider-knob" class="w-7 h-7 rounded-full bg-gradient-to-tr from-[#ff2e4c] via-[#ff9f1a] to-[#fff5c0] border-2 border-white shadow-[0_0_10px_rgba(255,159,26,0.85)] flex items-center justify-center pointer-events-none transition-transform duration-75" style="transform: translateX(0px);">
              <div class="w-3.5 h-3.5 rounded-full bg-slate-900 border border-amber-200 flex items-center justify-center">
                <div class="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom Action Bar -->
        <div class="w-full max-w-xl mx-auto flex items-center justify-between z-20 pt-1 shrink-0 gap-2">
          <button type="button" onclick="CarromGame.toggleChatMenu()" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#fff0b3] via-[#f6b93b] to-[#d97706] border-2 border-white shadow-[0_0_16px_rgba(246,185,59,0.65)] flex items-center justify-center text-[#4a2305] font-black text-lg active:scale-90 transition shrink-0">
            💬
          </button>

          <div id="turn-status-pill" class="bg-black/85 text-white text-xs font-bold px-4 py-2 rounded-full border border-white/15 shadow-lg text-center truncate">
            You go first, it's your turn
          </div>

          <button type="button" onclick="CarromGame.openMatchMenu()" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#fff0b3] via-[#f6b93b] to-[#d97706] border-2 border-white shadow-[0_0_16px_rgba(246,185,59,0.65)] flex items-center justify-center text-[#4a2305] font-black text-xl active:scale-90 transition shrink-0">
            ≡
          </button>
        </div>

        <!-- Chat Drawer -->
        <div id="chat-drawer" class="hidden absolute bottom-16 left-3 bg-[#3d1e0d]/95 backdrop-blur-md border-2 border-amber-400 rounded-2xl p-2.5 grid grid-cols-2 gap-1.5 z-30 shadow-2xl">
          ${["Well played!", "Nice shot! 🔥", "Oops! 😅", "Good luck!", "Cover Queen! 👑", "Thanks! 🙌"].map(msg => `
            <button type="button" onclick="CarromGame.sendChat('${escapeHtmlText(msg)}')" class="bg-[#5c3018] hover:bg-[#7a4222] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg text-left transition">${escapeHtmlText(msg)}</button>
          `).join('')}
        </div>

      </div>
    `;

    // Safe DOM mount for avatar
    const avatarSlot = document.getElementById("hud-player-avatar-slot");
    if (avatarSlot) {
      const img = document.createElement("img");
      img.src = getSafeAvatarSrc(GameData?.player?.avatarSvg);
      img.alt = GameData?.player?.name || "wasana";
      img.className = "w-full h-full rounded-[10px] object-cover block";
      avatarSlot.innerHTML = "";
      avatarSlot.appendChild(img);
    }

    this.canvas = document.getElementById("carrom-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.fitCanvasToScreen();

    this._onResize = () => this.fitCanvasToScreen();
    window.addEventListener("resize", this._onResize);

    this.setupBoardPucks();
    this.updateScoreHUD();
    this.resetStriker("player");
    this.bindControls();

    setTimeout(() => {
      const banner = document.getElementById("game-rule-banner");
      if (banner) banner.style.opacity = "0";
    }, 4000);

    if (this.animId) cancelAnimationFrame(this.animId);
    this.loop();
  },

  getModeRuleHint() {
    if (this.mode === "Carrom") {
      return "International Carrom: Pot your pucks & cover the Red Queen!";
    }
    if (this.mode === "Freestyle") {
      return "Freestyle: Pot any puck — Queen gives +3 bonus points!";
    }
    return "Disc Pool: Pot all your pucks to win the match!";
  },

  cleanupEvents() {
    if (this._onWindowMove) window.removeEventListener("pointermove", this._onWindowMove);
    if (this._onWindowUp) window.removeEventListener("pointerup", this._onWindowUp);
    if (this._onWindowUp) window.removeEventListener("pointercancel", this._onWindowUp);
    if (this._onResize) window.removeEventListener("resize", this._onResize);
    if (this.canvas && this._onCanvasDown) this.canvas.removeEventListener("pointerdown", this._onCanvasDown);
    if (this.isMultiplayer && typeof FirebaseFriendsMP !== "undefined") {
      FirebaseFriendsMP.detachRoomListener();
    }
  },

  fitCanvasToScreen() {
    const wrapper = document.getElementById("board-wrapper");
    if (!wrapper || !this.canvas) return;
    const minSide = Math.min(wrapper.clientWidth - 8, wrapper.clientHeight - 8, 540);
    if (minSide > 160) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.canvas.style.width = `${minSide}px`;
      this.canvas.style.height = `${minSide}px`;
      this.canvas.width = Math.round(this.size * dpr);
      this.canvas.height = Math.round(this.size * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  },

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
  },

  spawnFloatingText(x, y, text, color = "#ffd32a") {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1,
      vy: -0.85
    });
  },

  setupBoardPucks() {
    this.pucks = [];
    const cx = this.size / 2;
    const cy = this.size / 2;
    const ring1R = this.puckRadius * 2.12;
    const ring2R = ring1R * 1.96;

    if (this.mode !== "Disc Pool") {
      this.pucks.push({
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        type: "queen",
        active: true,
        spin: 0
      });
    }

    const totalPerSide = this.targetCount;
    const totalPucks = totalPerSide * 2;
    const innerCount = Math.min(6, totalPucks);

    for (let i = 0; i < innerCount; i++) {
      const angle = (i * Math.PI * 2) / innerCount;
      const type = i % 2 === 0 ? "player" : "ai";
      this.pucks.push({
        x: cx + Math.cos(angle) * ring1R,
        y: cy + Math.sin(angle) * ring1R,
        vx: 0,
        vy: 0,
        type,
        active: true,
        spin: Math.random() * Math.PI * 2
      });
    }

    const outerCount = Math.max(0, totalPucks - innerCount);
    for (let i = 0; i < outerCount; i++) {
      const angle = (i * Math.PI * 2) / outerCount + 0.25;
      const type = i % 2 === 0 ? "player" : "ai";
      this.pucks.push({
        x: cx + Math.cos(angle) * ring2R,
        y: cy + Math.sin(angle) * ring2R,
        vx: 0,
        vy: 0,
        type,
        active: true,
        spin: Math.random() * Math.PI * 2
      });
    }
  },

  resetStriker(who) {
    this.turn = who;
    this.pocketedThisTurn = [];
    this.foulCommitted = false;
    this.isAiming = false;

    const yPos = who === "player" ? this.size - 62 : 62;
    let startX = this.size / 2;
    if (!this.canPlaceStrikerAt(startX, yPos)) {
      for (let offset = 10; offset <= 100; offset += 10) {
        if (this.canPlaceStrikerAt(startX + offset, yPos)) { startX += offset; break; }
        if (this.canPlaceStrikerAt(startX - offset, yPos)) { startX -= offset; break; }
      }
    }

    this.striker = {
      x: startX,
      y: yPos,
      vx: 0,
      vy: 0,
      active: true,
      angle: 0
    };

    this.syncSliderToStriker();

    const pBox = document.getElementById("hud-player-box");
    const aBox = document.getElementById("hud-ai-box");
    const statusPill = document.getElementById("turn-status-pill");

    if (who === "player") {
      if (pBox) pBox.classList.add("ring-2", "ring-emerald-400");
      if (aBox) aBox.classList.remove("ring-2", "ring-emerald-400");
      if (statusPill) {
        statusPill.textContent = this.queenNeedsCover && this.queenPocketedBy === "player"
          ? "Cover the Queen! Pot a puck now"
          : "Your turn — Drag striker to shoot";
      }
    } else {
      if (aBox) aBox.classList.add("ring-2", "ring-emerald-400");
      if (pBox) pBox.classList.remove("ring-2", "ring-emerald-400");
      if (statusPill) statusPill.textContent = `${this.arena.opponent.name}'s turn...`;

      if (!this.isMultiplayer) {
        setTimeout(() => this.executeAITurn(), 1050);
      }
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
      if (Math.hypot(p.x - x, p.y - y) < this.puckRadius + this.strikerRadius + 1.5) {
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
      if (dist <= 42) {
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
        const clampedPull = Math.min(pullDist, this.maxPullDist);
        const power = Math.min(clampedPull * this.powerMultiplier, this.maxStrikerSpeed);
        const angle = Math.atan2(dy, dx);
        this.striker.vx = Math.cos(angle) * power;
        this.striker.vy = Math.sin(angle) * power;
        this.isMoving = true;
        this.isBreakShot = false;
        this.spawnEffect(this.striker.x, this.striker.y, "#ffa502", 8);
        if (typeof App !== "undefined" && typeof App.playSound === "function") {
          App.playSound("strike");
        }
        if (this.isMultiplayer && typeof FirebaseFriendsMP !== "undefined") {
          FirebaseFriendsMP.sendShotToRoom({
            strikerX: this.striker.x,
            strikerY: this.striker.y,
            vx: this.striker.vx,
            vy: this.striker.vy
          });
        }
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
    if (this.isMultiplayer || this.turn !== "ai" || this.gameOver) return;

    const targets = this.pucks.filter(p => p.active && (p.type === "ai" || (p.type === "queen" && this.mode !== "Disc Pool")));
    const target = targets.length > 0 ? targets[Math.floor(Math.random() * targets.length)] : this.pucks.find(p => p.active);
    if (!target) return;

    const desiredX = Math.max(this.minBaselineX, Math.min(this.maxBaselineX, target.x + (Math.random() * 32 - 16)));
    if (this.canPlaceStrikerAt(desiredX, 62)) {
      this.striker.x = desiredX;
    }
    this.striker.y = 62;
    this.syncSliderToStriker();

    const dx = target.x - this.striker.x;
    const dy = target.y - this.striker.y;
    const angle = Math.atan2(dy, dx) + (Math.random() * 0.055 - 0.0275);
    const power = Math.min(9.8 + Math.random() * 2.4, this.maxStrikerSpeed);

    this.striker.vx = Math.cos(angle) * power;
    this.striker.vy = Math.sin(angle) * power;
    this.isMoving = true;
    this.isBreakShot = false;
    this.spawnEffect(this.striker.x, this.striker.y, "#ff4757", 8);
    if (typeof App !== "undefined" && typeof App.playSound === "function") {
      App.playSound("strike");
    }
  },

  updateParticles() {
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
  },

  updatePhysics() {
    this.tick++;
    this.updateParticles();

    if (!this.isMoving) return;

    const minBound = this.frameWidth;
    const maxBound = this.size - this.frameWidth;
    const subSteps = 3;
    const stepFriction = Math.pow(this.surfaceFriction, 1 / subSteps);
    const stepLowDrag = Math.pow(this.lowSpeedDrag, 1 / subSteps);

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
      allBodies.forEach(b => {
        if (!b.obj.active) return;

        if (b.isStriker) {
          const curSpd = Math.hypot(b.obj.vx, b.obj.vy);
          if (curSpd > this.maxStrikerSpeed) {
            const scale = this.maxStrikerSpeed / curSpd;
            b.obj.vx *= scale;
            b.obj.vy *= scale;
          }
        }

        b.obj.x += b.obj.vx / subSteps;
        b.obj.y += b.obj.vy / subSteps;

        const speed = Math.hypot(b.obj.vx, b.obj.vy);
        const drag = speed < 2.2 ? stepLowDrag : stepFriction;
        b.obj.vx *= drag;
        b.obj.vy *= drag;

        if (!b.isStriker) {
          b.obj.spin = (b.obj.spin || 0) + speed * 0.012;
        }

        if (b.obj.x - b.r < minBound) {
          b.obj.x = minBound + b.r;
          b.obj.vx = Math.abs(b.obj.vx) * this.wallRestitution;
        } else if (b.obj.x + b.r > maxBound) {
          b.obj.x = maxBound - b.r;
          b.obj.vx = -Math.abs(b.obj.vx) * this.wallRestitution;
        }

        if (b.obj.y - b.r < minBound) {
          b.obj.y = minBound + b.r;
          b.obj.vy = Math.abs(b.obj.vy) * this.wallRestitution;
        } else if (b.obj.y + b.r > maxBound) {
          b.obj.y = maxBound - b.r;
          b.obj.vy = -Math.abs(b.obj.vy) * this.wallRestitution;
        }
      });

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
              const massA = A.isStriker ? 1.45 : 1.15;
              const massB = B.isStriker ? 1.45 : 1.15;
              const impulse = (-(1 + this.puckRestitution) * velAlongNormal) / (1 / massA + 1 / massB);

              A.obj.vx -= ((impulse / massA) * nx) * this.impactDamping;
              A.obj.vy -= ((impulse / massA) * ny) * this.impactDamping;
              B.obj.vx += ((impulse / massB) * nx) * this.impactDamping;
              B.obj.vy += ((impulse / massB) * ny) * this.impactDamping;

              const midX = (A.obj.x + B.obj.x) / 2;
              const midY = (A.obj.y + B.obj.y) / 2;
              this.spawnEffect(midX, midY, "#fff3b0", 4);
              if (typeof App !== "undefined" && typeof App.playSound === "function") {
                App.playSound("hit");
              }
            }
          }
        }
      }

      pockets.forEach(pk => {
        if (this.striker.active && Math.hypot(this.striker.x - pk.x, this.striker.y - pk.y) < this.pocketRadius) {
          this.striker.active = false;
          this.striker.vx = 0;
          this.striker.vy = 0;
          this.foulCommitted = true;
          this.spawnEffect(pk.x, pk.y, "#ff4757", 10);
          this.spawnFloatingText(pk.x, pk.y - 10, "FOUL!", "#ff4757");
          if (typeof App !== "undefined" && typeof App.playSound === "function") {
            App.playSound("pocket");
          }
        }

        this.pucks.forEach(p => {
          if (p.active && Math.hypot(p.x - pk.x, p.y - pk.y) < this.pocketRadius) {
            p.active = false;
            p.vx = 0;
            p.vy = 0;
            this.pocketedThisTurn.push(p.type);
            const pColor = p.type === "queen" ? "#ff6b81" : p.type === "player" ? "#ffd32a" : "#70a1ff";
            const label = p.type === "queen" ? "QUEEN!" : "+1";
            this.spawnEffect(pk.x, pk.y, pColor, 10);
            this.spawnFloatingText(pk.x, pk.y - 10, label, pColor);
            if (typeof App !== "undefined" && typeof App.playSound === "function") {
              App.playSound("pocket");
            }
          }
        });
      });
    }

    allBodies.forEach(b => {
      if (b.obj.active && Math.hypot(b.obj.vx, b.obj.vy) < this.stopSpeedThreshold) {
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

  returnPuckToCenter(puck) {
    const cx = this.size / 2;
    const cy = this.size / 2;
    const step = 8;
    for (let radius = 0; radius <= 70; radius += step) {
      for (let ang = 0; ang < Math.PI * 2; ang += Math.PI / 4) {
        const tx = cx + Math.cos(ang) * radius;
        const ty = cy + Math.sin(ang) * radius;
        const blocked = this.pucks.some(other => other !== puck && other.active && Math.hypot(other.x - tx, other.y - ty) < this.puckRadius * 2.1);
        if (!blocked) {
          puck.active = true;
          puck.x = tx;
          puck.y = ty;
          puck.vx = 0;
          puck.vy = 0;
          return;
        }
      }
    }
    puck.active = true;
    puck.x = cx;
    puck.y = cy;
    puck.vx = 0;
    puck.vy = 0;
  },

  evaluateTurnRules() {
    let keepTurn = false;
    const currentTurn = this.turn;

    if (this.foulCommitted) {
      if (typeof App !== "undefined" && typeof App.showToast === "function") {
        App.showToast("FOUL! Striker pocketed — Penalty puck returned.");
      }
      const pocketedOwn = this.pucks.find(p => !p.active && p.type === currentTurn);
      if (pocketedOwn) {
        this.returnPuckToCenter(pocketedOwn);
      }
      if (this.pocketedThisTurn.includes("queen") || (this.queenNeedsCover && this.queenPocketedBy === currentTurn)) {
        const q = this.pucks.find(p => p.type === "queen");
        if (q) this.returnPuckToCenter(q);
        this.queenNeedsCover = false;
        this.queenPocketedBy = null;
      }
      keepTurn = false;
    } else {
      const pocketedOwnPuck = this.mode === "Freestyle"
        ? this.pocketedThisTurn.some(t => t === "player" || t === "ai")
        : this.pocketedThisTurn.includes(currentTurn);

      const pocketedQueen = this.pocketedThisTurn.includes("queen") && this.mode !== "Disc Pool";

      if (pocketedQueen) {
        this.queenPocketedBy = currentTurn;
        if (pocketedOwnPuck) {
          this.queenNeedsCover = false;
          this.queenCovered = true;
          keepTurn = true;
          if (typeof App !== "undefined" && typeof App.showToast === "function") {
            App.showToast("Queen Pocketed & Covered! 👑");
          }
        } else {
          this.queenNeedsCover = true;
          this.queenCovered = false;
          keepTurn = true;
          if (typeof App !== "undefined" && typeof App.showToast === "function") {
            App.showToast("Queen Pocketed! Pot a puck to cover it!");
          }
        }
      } else if (pocketedOwnPuck) {
        keepTurn = true;
        if (this.queenNeedsCover && this.queenPocketedBy === currentTurn) {
          this.queenNeedsCover = false;
          this.queenCovered = true;
          if (typeof App !== "undefined" && typeof App.showToast === "function") {
            App.showToast("Queen Covered! 👑");
          }
        }
      } else {
        if (this.queenNeedsCover && this.queenPocketedBy === currentTurn) {
          const q = this.pucks.find(p => p.type === "queen");
          if (q) this.returnPuckToCenter(q);
          this.queenNeedsCover = false;
          this.queenCovered = false;
          if (typeof App !== "undefined" && typeof App.showToast === "function") {
            App.showToast("Failed to cover Queen — returned to center.");
          }
        }
        keepTurn = false;
      }
    }

    this.updateScoreHUD();

    const playerRemaining = this.pucks.filter(p => p.active && p.type === "player").length;
    const aiRemaining = this.pucks.filter(p => p.active && p.type === "ai").length;

    if (this.mode === "Freestyle") {
      const totalRemaining = playerRemaining + aiRemaining;
      if (totalRemaining === 0 && !this.queenNeedsCover) {
        this.endMatch(this.playerScore >= this.aiScore);
        return;
      }
    } else {
      if (playerRemaining === 0 && !this.queenNeedsCover) {
        this.endMatch(true);
        return;
      }
      if (aiRemaining === 0 && !this.queenNeedsCover) {
        this.endMatch(false);
        return;
      }
    }

    const nextTurn = keepTurn ? currentTurn : (currentTurn === "player" ? "ai" : "player");

    if (this.isMultiplayer && typeof FirebaseFriendsMP !== "undefined") {
      const nextUid = nextTurn === "player" ? this.myUid : this.opponentUid;
      FirebaseFriendsMP.syncBoardStateToRoom(nextUid, this.pucks);
    }

    this.resetStriker(nextTurn);
  },

  updateScoreHUD() {
    const playerRemaining = this.pucks.filter(p => p.active && p.type === "player").length;
    const aiRemaining = this.pucks.filter(p => p.active && p.type === "ai").length;
    const queenPuck = this.pucks.find(p => p.type === "queen");
    const queenPocketed = queenPuck && !queenPuck.active && this.queenCovered;

    if (this.mode === "Freestyle") {
      const pocketedPlayer = this.pucks.filter(p => !p.active && p.type === "player").length;
      const pocketedAi = this.pucks.filter(p => !p.active && p.type === "ai").length;
      this.playerScore = pocketedPlayer + pocketedAi + (queenPocketed && this.queenPocketedBy === "player" ? 3 : 0);
      this.aiScore = queenPocketed && this.queenPocketedBy === "ai" ? 3 : 0;
    } else {
      this.playerScore = Math.max(0, this.targetCount - playerRemaining) + (queenPocketed && this.queenPocketedBy === "player" ? 1 : 0);
      this.aiScore = Math.max(0, this.targetCount - aiRemaining) + (queenPocketed && this.queenPocketedBy === "ai" ? 1 : 0);
    }

    const pScoreEl = document.getElementById("hud-player-score");
    const aScoreEl = document.getElementById("hud-ai-score");
    const pRemEl = document.getElementById("hud-player-rem");
    const aRemEl = document.getElementById("hud-ai-rem");
    const qPlayer = document.getElementById("queen-badge-player");
    const qAi = document.getElementById("queen-badge-ai");

    if (pScoreEl) pScoreEl.textContent = this.playerScore;
    if (aScoreEl) aScoreEl.textContent = this.aiScore;
    if (pRemEl) pRemEl.textContent = this.mode === "Freestyle" ? "" : `(${playerRemaining} left)`;
    if (aRemEl) aRemEl.textContent = this.mode === "Freestyle" ? "" : `(${aiRemaining} left)`;

    if (qPlayer) qPlayer.classList.toggle("hidden", !(queenPocketed && this.queenPocketedBy === "player"));
    if (qAi) qAi.classList.toggle("hidden", !(queenPocketed && this.queenPocketedBy === "ai"));
  },

  endMatch(playerWon) {
    this.gameOver = true;
    this.cleanupEvents();

    if (playerWon && GameData?.player) {
      GameData.player.coins = Number(GameData.player.coins || 0) + Number(this.arena?.prizeCoins || 0);
      GameData.player.gamesWon = Number(GameData.player.gamesWon || 0) + 1;
      if (typeof App !== "undefined" && typeof App.updateCurrencyUI === "function") {
        App.updateCurrencyUI();
      }
    }

    if (typeof FirebaseGameAuth !== "undefined" && GameData?.player) {
      FirebaseGameAuth.updateProfile({
        coins: GameData.player.coins,
        gamesWon: GameData.player.gamesWon
      });
    }

    if (typeof App !== "undefined" && typeof App.openModalHtml === "function") {
      App.openModalHtml(`
        <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-6 text-center shadow-2xl">
          <div class="text-5xl mb-2">${playerWon ? "🏆" : "💔"}</div>
          <h2 class="font-lilita text-3xl ${playerWon ? "text-amber-300" : "text-red-400"} tracking-wide">
            ${playerWon ? "VICTORY!" : "DEFEAT"}
          </h2>
          <p class="text-sm text-gray-200 mt-1">${playerWon ? `You defeated ${escapeHtmlText(this.arena.opponent.name)}!` : `${escapeHtmlText(this.arena.opponent.name)} won the match.`}</p>
          <div class="my-4 bg-black/40 rounded-2xl py-3 px-4 border border-amber-400/30">
            <div class="text-xs text-gray-300">Match Prize</div>
            <div class="text-2xl font-black text-amber-300 mt-0.5">
              ${playerWon ? `+${Number(this.arena?.prizeCoins || 0).toLocaleString()} 🪙` : "0 🪙"}
            </div>
          </div>
          <button type="button" onclick="App.closeModal(); App.navigate('lobby');" class="w-full py-3 rounded-xl gold-banner-btn font-extrabold text-[#4a2305] text-base">
            Back to Lobby
          </button>
        </div>
      `);
    }
  },

  drawBoard() {
    const ctx = this.ctx;
    if (!ctx) return;
    const S = this.size;
    const F = this.frameWidth;

    ctx.clearRect(0, 0, S, S);

    const frameGrad = ctx.createLinearGradient(0, 0, S, S);
    frameGrad.addColorStop(0, "#4d230d");
    frameGrad.addColorStop(0.5, "#2d1306");
    frameGrad.addColorStop(1, "#180802");
    ctx.fillStyle = frameGrad;
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = "rgba(255, 210, 155, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, S - 2, S - 2);

    const bumperSize = 38;
    const corners = [
      [0, 0],
      [S - bumperSize, 0],
      [0, S - bumperSize],
      [S - bumperSize, S - bumperSize]
    ];
    corners.forEach(([bx, by]) => {
      const bGrad = ctx.createLinearGradient(bx, by, bx + bumperSize, by + bumperSize);
      bGrad.addColorStop(0, "#ffb129");
      bGrad.addColorStop(0.5, "#ff7b00");
      bGrad.addColorStop(1, "#b84300");
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx, by, bumperSize, bumperSize);
    });

    const woodGrad = ctx.createRadialGradient(S / 2, S / 2, 12, S / 2, S / 2, S * 0.72);
    woodGrad.addColorStop(0, "#f5deb9");
    woodGrad.addColorStop(0.62, "#e1ba8d");
    woodGrad.addColorStop(1, "#bf8c5d");
    ctx.fillStyle = woodGrad;
    ctx.fillRect(F, F, S - F * 2, S - F * 2);

    ctx.strokeStyle = "rgba(25, 10, 3, 0.5)";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(F + 1, F + 1, S - F * 2 - 2, S - F * 2 - 2);

    ctx.strokeStyle = "rgba(115, 65, 25, 0.08)";
    ctx.lineWidth = 1;
    for (let y = F + 4; y < S - F; y += 6) {
      ctx.beginPath();
      ctx.moveTo(F, y);
      ctx.lineTo(S - F, y);
      ctx.stroke();
    }

    const pockets = [
      { x: F + 11, y: F + 11 },
      { x: S - F - 11, y: F + 11 },
      { x: F + 11, y: S - F - 11 },
      { x: S - F - 11, y: S - F - 11 }
    ];
    pockets.forEach(pk => {
      const pGrad = ctx.createRadialGradient(pk.x - 3, pk.y - 3, 2, pk.x, pk.y, this.pocketRadius);
      pGrad.addColorStop(0, "#2b2b2b");
      pGrad.addColorStop(0.7, "#0c0c0c");
      pGrad.addColorStop(1, "#000000");
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, this.pocketRadius, 0, Math.PI * 2);
      ctx.fillStyle = pGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#5c2e12";
      ctx.stroke();
    });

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

    const drawBaseline = (x1, y1, x2, y2, horizontal) => {
      ctx.strokeStyle = "#6e3b1e";
      ctx.lineWidth = 1.4;
      const offset = 11;
      ctx.beginPath();
      if (horizontal) {
        ctx.moveTo(x1, y1 - offset); ctx.lineTo(x2, y1 - offset);
        ctx.moveTo(x1, y1 + offset); ctx.lineTo(x2, y1 + offset);
      } else {
        ctx.moveTo(x1 - offset, y1); ctx.lineTo(x1 - offset, y2);
        ctx.moveTo(x1 + offset, y1); ctx.lineTo(x1 + offset, y2);
      }
      ctx.stroke();

      [{ x: x1, y: y1 }, { x: x2, y: y2 }].forEach(pt => {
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

    drawBaseline(this.minBaselineX, 62, this.maxBaselineX, 62, true);
    drawBaseline(this.minBaselineX, S - 62, this.maxBaselineX, S - 62, true);
    drawBaseline(62, this.minBaselineX, 62, this.maxBaselineX, false);
    drawBaseline(S - 62, this.minBaselineX, S - 62, this.maxBaselineX, false);

    this.pucks.forEach(p => {
      if (!p.active) return;
      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.beginPath();
      ctx.arc(1.8, 2.6, this.puckRadius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, this.puckRadius, 0, Math.PI * 2);
      ctx.clip();
      ctx.rotate(p.spin || 0);

      if (p.type === "player") {
        ctx.fillStyle = "#1e90ff";
        ctx.fillRect(-this.puckRadius, -this.puckRadius, this.puckRadius * 2, this.puckRadius * 2);
        const stripeGrad = ctx.createLinearGradient(-5, 0, 5, 0);
        stripeGrad.addColorStop(0, "#f59e0b");
        stripeGrad.addColorStop(0.5, "#fde047");
        stripeGrad.addColorStop(1, "#d97706");
        ctx.fillStyle = stripeGrad;
        ctx.fillRect(-5, -this.puckRadius, 10, this.puckRadius * 2);
      } else if (p.type === "ai") {
        const g = ctx.createRadialGradient(-3.5, -3.5, 1.5, 0, 0, this.puckRadius);
        g.addColorStop(0, "#64748b");
        g.addColorStop(0.55, "#1e293b");
        g.addColorStop(1, "#090d16");
        ctx.fillStyle = g;
        ctx.fillRect(-this.puckRadius, -this.puckRadius, this.puckRadius * 2, this.puckRadius * 2);
      } else {
        const g = ctx.createRadialGradient(-3.5, -3.5, 1.5, 0, 0, this.puckRadius);
        g.addColorStop(0, "#ff8595");
        g.addColorStop(0.55, "#e11d48");
        g.addColorStop(1, "#6e091f");
        ctx.fillStyle = g;
        ctx.fillRect(-this.puckRadius, -this.puckRadius, this.puckRadius * 2, this.puckRadius * 2);
      }

      ctx.beginPath();
      ctx.arc(-3.2, -3.2, this.puckRadius * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, this.puckRadius, 0, Math.PI * 2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = p.type === "player" ? "#0c2461" : p.type === "queen" ? "#4c0519" : "#000";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, this.puckRadius * 0.52, 0, Math.PI * 2);
      ctx.strokeStyle = p.type === "queen" ? "rgba(253, 224, 71, 0.75)" : "rgba(255,255,255,0.48)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.restore();
    });

    if (this.isAiming && this.aimStart && this.aimCurrent && this.striker.active) {
      const dx = this.aimStart.x - this.aimCurrent.x;
      const dy = this.aimStart.y - this.aimCurrent.y;
      const pull = Math.min(Math.hypot(dx, dy), this.maxPullDist);
      const ratio = pull / this.maxPullDist;
      const angle = Math.atan2(dy, dx);

      const gaugeColor = ratio < 0.4 ? "#2ecc71" : ratio < 0.75 ? "#f1c40f" : "#ff4757";

      ctx.beginPath();
      ctx.arc(this.striker.x, this.striker.y, 23, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.strokeStyle = gaugeColor;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -(this.tick * 0.85);
      ctx.beginPath();
      ctx.moveTo(this.striker.x, this.striker.y);
      ctx.lineTo(
        this.striker.x + Math.cos(angle) * (pull * 2.1),
        this.striker.y + Math.sin(angle) * (pull * 2.1)
      );
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    if (this.striker && this.striker.active) {
      ctx.save();
      ctx.translate(this.striker.x, this.striker.y);

      const pulse = 1 + Math.sin(this.tick * 0.14) * 0.09;
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, (this.strikerRadius + 7) * pulse);
      aura.addColorStop(0, "rgba(255, 56, 96, 0.9)");
      aura.addColorStop(0.55, "rgba(255, 165, 2, 0.5)");
      aura.addColorStop(1, "rgba(255, 165, 2, 0)");
      ctx.beginPath();
      ctx.arc(0, 0, (this.strikerRadius + 7) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = aura;
      ctx.fill();

      const sGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, this.strikerRadius);
      sGrad.addColorStop(0, "#ffffff");
      sGrad.addColorStop(0.7, "#ffeaa7");
      sGrad.addColorStop(1, "#fdcb6e");
      ctx.beginPath();
      ctx.arc(0, 0, this.strikerRadius, 0, Math.PI * 2);
      ctx.fillStyle = sGrad;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = "#ff2e4c";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, this.strikerRadius * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = "#1e272e";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, this.strikerRadius * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = "#ffa502";
      ctx.fill();

      ctx.restore();
    }

    this.particles.forEach(pt => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
      ctx.restore();
    });

    this.floatingTexts.forEach(ft => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });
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
        <button type="button" onclick="App.closeModal()" class="w-full py-2.5 rounded-xl bg-green-600 font-bold text-white">Resume Match</button>
        <button type="button" onclick="CarromGame.cleanupEvents(); App.closeModal(); App.navigate('lobby');" class="w-full py-2.5 rounded-xl bg-red-600 font-bold text-white">Leave Match</button>
      </div>
    `);
  }
};
