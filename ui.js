// ui.js — renderGameHud replacement matching reference image layout
renderGameHud(container, { myMeta, oppMeta, mode = "Carrom", prizeCoins = 400 }) {
  const myAvatar = getSafeAvatarSrc(myMeta?.avatarSvg, myMeta?.name || "wasana");
  const oppAvatar = getSafeAvatarSrc(oppMeta?.avatarSvg, oppMeta?.name || "Ramesh");

  container.innerHTML = `
    <div
      class="relative w-full h-full min-h-[100dvh] flex flex-col justify-between px-3 py-2.5 select-none overflow-hidden"
      style="background: radial-gradient(circle at 50% 42%, #7c1810 0%, #460b07 58%, #220403 100%);"
    >
      <!-- Top Player & Coins HUD -->
      <div class="w-full max-w-[440px] mx-auto flex items-start justify-between gap-2 z-20 pt-1">
        <!-- Left Player (wasana / p1) -->
        <div class="flex flex-col items-start min-w-0">
          <div id="hud-p1-frame" class="relative w-14 h-14 rounded-2xl p-0.5 bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 shadow-lg">
            <img
              id="hud-p1-avatar"
              src="${escapeHtml(myAvatar)}"
              alt="${escapeHtml(myMeta?.name || "Player 1")}"
              class="w-full h-full object-cover rounded-[14px] bg-[#2a1408]"
            />
            <span class="absolute -bottom-1 -left-1 w-5 h-5 rounded-full bg-amber-400 border border-amber-900 flex items-center justify-center text-[10px] font-black text-amber-950">
              ★
            </span>
          </div>
          <div id="hud-p1-name" class="text-xs font-bold text-white/95 truncate max-w-[92px] mt-1">
            ${escapeHtml(myMeta?.name || "wasana")}
          </div>
          <div class="flex items-center gap-1.5 mt-0.5">
            <span id="hud-my-score" class="text-base font-extrabold text-white leading-none">0</span>
            <span class="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-red-500 to-red-800 border border-red-300/60 inline-block"></span>
            <span id="hud-my-rem" class="text-[10px] text-amber-200/80"></span>
            <span id="queen-badge-me" class="hidden px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-black text-white">Q</span>
          </div>
        </div>

        <!-- Center Coins Pot -->
        <div class="flex flex-col items-center pt-1">
          <div class="flex items-center gap-1">
            <span class="text-2xl drop-shadow">🪙</span>
            <span class="text-2xl drop-shadow -ml-2">🪙</span>
          </div>
          <div class="text-xl font-black text-white tracking-wide drop-shadow mt-0.5">
            ${formatSpacedNumber(prizeCoins)}
          </div>
          <div id="turn-status-pill" class="mt-1 px-2.5 py-0.5 rounded-full bg-black/35 border border-amber-300/20 text-[10px] font-semibold text-amber-100/90">
            Your turn — Slide & drag striker
          </div>
        </div>

        <!-- Right Player (Ramesh / p2) -->
        <div class="flex flex-col items-end min-w-0">
          <div id="hud-p2-frame" class="relative w-14 h-14 rounded-2xl p-0.5 bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 shadow-lg">
            <img
              id="hud-p2-avatar"
              src="${escapeHtml(oppAvatar)}"
              alt="${escapeHtml(oppMeta?.name || "Ramesh")}"
              class="w-full h-full object-cover rounded-[14px] bg-[#1a222c]"
            />
          </div>
          <div id="hud-p2-name" class="text-xs font-bold text-white/95 truncate max-w-[92px] mt-1">
            ${escapeHtml(oppMeta?.name || "Ramesh")}
          </div>
          <div class="flex items-center gap-1.5 mt-0.5">
            <span id="queen-badge-opp" class="hidden px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-black text-white">Q</span>
            <span id="hud-opp-rem" class="text-[10px] text-sky-200/80"></span>
            <span class="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-sky-300 to-blue-600 border border-sky-200/70 inline-block"></span>
            <span id="hud-opp-score" class="text-base font-extrabold text-white leading-none">0</span>
          </div>
        </div>
      </div>

      <!-- Center Carrom Board -->
      <div id="board-wrapper" class="relative w-full max-w-[410px] aspect-square mx-auto flex items-center justify-center my-auto">
        <canvas id="carrom-canvas" class="block touch-none"></canvas>

        <!-- Quick Chat Bubble -->
        <div
          id="chat-bubble"
          class="hidden absolute top-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-amber-400 text-[#3b1c0b] font-extrabold text-xs shadow-xl z-30"
        ></div>

        <!-- Quick Chat Drawer -->
        <div
          id="chat-drawer"
          class="hidden absolute bottom-3 left-3 z-30 rounded-2xl bg-[#4a230e]/95 border-2 border-amber-400 p-2 space-y-1 shadow-2xl"
        >
          <button type="button" data-chat="Nice shot! 🎯" class="quick-chat-item block w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold text-amber-100 hover:bg-amber-400/20">Nice shot! 🎯</button>
          <button type="button" data-chat="Good luck! 🍀" class="quick-chat-item block w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold text-amber-100 hover:bg-amber-400/20">Good luck! 🍀</button>
          <button type="button" data-chat="Oops! 😅" class="quick-chat-item block w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold text-amber-100 hover:bg-amber-400/20">Oops! 😅</button>
          <button type="button" data-chat="Well played! 👏" class="quick-chat-item block w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold text-amber-100 hover:bg-amber-400/20">Well played! 👏</button>
        </div>
      </div>

      <!-- Striker Slider + Bottom Chat & Menu Controls -->
      <div class="w-full max-w-[420px] mx-auto pb-1 z-20 space-y-2">
        <div
          id="striker-slider-track"
          class="relative w-[78%] mx-auto h-8 rounded-full bg-black/45 border border-amber-200/20 shadow-inner flex items-center px-0.5 touch-none cursor-pointer"
        >
          <div
            id="striker-slider-knob"
            class="w-7 h-7 rounded-full bg-gradient-to-br from-amber-200 via-amber-500 to-orange-700 border-2 border-amber-100 shadow-md transition-transform duration-75"
          ></div>
        </div>

        <div class="flex items-center justify-between px-1">
          <button
            id="btn-game-chat"
            type="button"
            class="w-12 h-12 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 p-1 shadow-xl active:scale-95"
            aria-label="Chat"
          >
            <span class="w-full h-full rounded-full bg-[#3a1608] flex items-center justify-center text-amber-300 font-black text-base tracking-widest">
              •••
            </span>
          </button>

          <button
            id="btn-game-menu"
            type="button"
            class="w-12 h-12 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 p-1 shadow-xl active:scale-95"
            aria-label="Menu"
          >
            <span class="w-full h-full rounded-full bg-[#3a1608] flex items-center justify-center text-amber-300 font-black text-lg">
              ≡
            </span>
          </button>
        </div>
      </div>
    </div>
  `;
}
