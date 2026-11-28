const LobbyView = {
  selectedMode: "Disc Pool",

  renderHome(container) {
    container.innerHTML = `
      <div class="relative flex-1 skyline-bg flex flex-col justify-between px-2.5 py-2 overflow-y-auto no-scrollbar">
        
        <!-- Night City Silhouette SVG -->
        <svg class="absolute inset-x-0 bottom-0 w-full h-72 opacity-35 pointer-events-none" viewBox="0 0 400 220" preserveAspectRatio="none">
          <!-- Colosseum Left -->
          <path d="M10 220 L10 130 Q65 115 120 135 L120 220 Z" fill="#031033"/>
          <rect x="22" y="145" width="12" height="18" rx="6" fill="#1d56c9"/>
          <rect x="44" y="145" width="12" height="18" rx="6" fill="#1d56c9"/>
          <rect x="66" y="145" width="12" height="18" rx="6" fill="#1d56c9"/>
          <rect x="88" y="148" width="12" height="18" rx="6" fill="#1d56c9"/>
          <!-- Eiffel Tower Right -->
          <path d="M320 220 L342 120 L348 40 L352 40 L358 120 L380 220 L365 220 L350 165 L335 220 Z" fill="#031033"/>
          <line x1="350" y1="20" x2="350" y2="45" stroke="#4885ed" stroke-width="2"/>
        </svg>

        <!-- Sub-header 3 Cards -->
        <div class="relative z-10 grid grid-cols-3 gap-1.5">
          <button onclick="App.claimFreeReward()" class="wood-mini-card rounded-xl p-1.5 flex flex-col items-center justify-center relative active:scale-95 transition">
            <span class="absolute -top-1.5 -right-1 bg-[#e84118] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-white shadow">5</span>
            <div class="text-sm leading-none mb-0.5">🪙💎</div>
            <span class="text-[10px] font-bold text-[#ffeaa7] leading-tight text-center">Free Rewards</span>
            <span class="text-[9px] text-white/90">Collect Now!</span>
          </button>

          <button onclick="App.openModal('luckyshot')" class="wood-mini-card rounded-xl p-1.5 flex flex-col items-center justify-center active:scale-95 transition">
            <div class="text-sm leading-none mb-0.5">🎯</div>
            <span class="text-[10px] font-bold text-[#ffeaa7] leading-tight text-center">Lucky Shot</span>
            <span class="text-[9px] text-white/90">in 05h 13m 56s</span>
          </button>

          <button onclick="App.openModal('leaderboard')" class="wood-mini-card rounded-xl p-1.5 flex flex-col items-center justify-center active:scale-95 transition">
            <div class="text-sm leading-none mb-0.5">📊</div>
            <span class="text-[10px] font-bold text-[#ffeaa7] leading-tight text-center">Leaderboards</span>
            <span class="text-[9px] text-white/90">Ends in: 2d 17h</span>
          </button>
        </div>

        <!-- Middle Area: Left Sidebar + Center Mode Buttons + Right Sidebar -->
        <div class="relative z-10 flex items-center justify-between my-auto py-1">
          
          <!-- Left Event Icons -->
          <div class="flex flex-col space-y-2 w-14">
            <button onclick="App.claimFreeReward()" class="relative flex flex-col items-center active:scale-90 transition">
              <span class="absolute -top-1 right-1 bg-[#44bd32] text-white text-[9px] font-bold px-1 rounded-full border border-white">11</span>
              <span class="text-2xl drop-shadow">🎁</span>
            </button>

            <button onclick="App.showToast('Prize Shop: 1410 Tokens Available')" class="flex flex-col items-center bg-black/40 border border-amber-400/50 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="text-[9px] font-black text-amber-300 leading-none">PRIZE</span>
              <span class="text-[9px] font-black text-white leading-none">SHOP</span>
              <span class="text-[8px] font-bold text-cyan-300 mt-0.5">1410</span>
            </button>

            <button onclick="App.showToast('Strikers Fever Event Active!')" class="relative flex flex-col items-center bg-[#5c1911]/80 border border-orange-400 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="absolute -top-1 -right-1 bg-[#e84118] text-white text-[8px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">1</span>
              <span class="text-[8px] font-bold text-yellow-300 leading-tight text-center">STRIKERS<br>Fever</span>
              <span class="text-[7px] text-white/80">3d 11h</span>
            </button>

            <button onclick="App.showToast('Sticker Rush: 7 Packs Ready')" class="relative flex flex-col items-center bg-[#1e3799]/80 border border-cyan-400 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="absolute -top-1 -right-1 bg-[#e84118] text-white text-[8px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">7</span>
              <span class="text-[8px] font-bold text-cyan-200 leading-tight text-center">STICKER<br>RUSH</span>
              <span class="text-[7px] text-white/80">3d 11h</span>
            </button>

            <button onclick="App.showToast('Cinema Party Rewards')" class="relative flex flex-col items-center bg-[#6a1b9a]/80 border border-pink-400 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="absolute -top-1 -right-1 bg-[#e84118] text-white text-[8px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">5</span>
              <span class="text-[8px] font-bold text-pink-200 leading-tight text-center">CINEMA<br>Party</span>
              <span class="text-[7px] text-white/80">3d 11h</span>
            </button>
          </div>

          <!-- Center Collect Banner & 3 Mode Buttons -->
          <div class="flex-1 px-2 flex flex-col space-y-2.5">
            <!-- Collect Rewards Gold Button -->
            <button onclick="App.claimFreeReward()" class="gold-banner-btn w-full py-2 px-3 rounded-xl flex items-center justify-center space-x-2 active:translate-y-0.5 transition">
              <span class="w-6 h-6 rounded-md bg-[#4834d4] border border-white flex items-center justify-center text-xs shadow">🛡️</span>
              <span class="font-bold text-sm text-[#4a2305] drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]">Collect Rewards</span>
            </button>

            <!-- 1. Play Disc Pool -->
            <button onclick="LobbyView.openStages('Disc Pool')" class="mode-btn-frame w-full text-left active:scale-95 transition">
              <div class="mode-btn-blue rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <div class="text-base font-extrabold text-white drop-shadow leading-tight">Play</div>
                  <div class="text-lg font-extrabold text-white drop-shadow leading-tight">Disc Pool</div>
                </div>
                <!-- Mini 3D Board Icon -->
                <div class="w-14 h-12 rounded-lg bg-[#d4a373] border-2 border-[#5c3219] transform -rotate-6 shadow-md flex items-center justify-center relative">
                  <div class="w-3.5 h-3.5 rounded-full bg-red-500 border border-white absolute top-1 left-2"></div>
                  <div class="w-4 h-4 rounded-full bg-green-500 border border-white absolute bottom-1.5 right-2"></div>
                  <div class="w-3 h-3 rounded-full bg-white border border-gray-400"></div>
                </div>
              </div>
            </button>

            <!-- 2. Play Carrom -->
            <button onclick="LobbyView.openStages('Carrom')" class="mode-btn-frame w-full text-left active:scale-95 transition">
              <div class="mode-btn-green rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <div class="text-base font-extrabold text-white drop-shadow leading-tight">Play</div>
                  <div class="text-lg font-extrabold text-white drop-shadow leading-tight">Carrom</div>
                </div>
                <div class="w-14 h-12 rounded-lg bg-[#d4a373] border-2 border-[#5c3219] transform -rotate-6 shadow-md flex items-center justify-center relative">
                  <div class="w-3.5 h-3.5 rounded-full bg-purple-500 border border-white absolute top-1 left-2"></div>
                  <div class="w-4 h-4 rounded-full bg-amber-400 border border-white absolute bottom-1.5 right-2"></div>
                  <div class="w-3 h-3 rounded-full bg-red-600 border border-white"></div>
                </div>
              </div>
            </button>

            <!-- 3. Play Freestyle -->
            <button onclick="LobbyView.openStages('Freestyle')" class="mode-btn-frame w-full text-left active:scale-95 transition">
              <div class="mode-btn-gold rounded-xl px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <div class="text-base font-extrabold text-white drop-shadow leading-tight">Play</div>
                  <div class="text-lg font-extrabold text-white drop-shadow leading-tight">Freestyle</div>
                </div>
                <div class="w-14 h-12 rounded-lg bg-[#d4a373] border-2 border-[#5c3219] transform -rotate-6 shadow-md flex items-center justify-center relative">
                  <span class="bg-green-600 text-white text-[9px] font-black px-1 rounded border border-white mr-0.5">8</span>
                  <span class="bg-red-600 text-white text-[9px] font-black px-1 rounded border border-white">2</span>
                </div>
              </div>
            </button>
          </div>

          <!-- Right Event Icons -->
          <div class="flex flex-col space-y-2 w-14">
            <button onclick="App.openModal('spin')" class="flex flex-col items-center active:scale-90 transition">
              <div class="w-10 h-10 rounded-full bg-gradient-to-tr from-green-500 via-yellow-400 to-red-500 border-2 border-white flex items-center justify-center shadow">🎡</div>
              <span class="bg-red-600 text-white text-[8px] font-black px-1.5 rounded -mt-1 border border-white">SPIN</span>
            </button>

            <button onclick="App.navigate('shop')" class="flex flex-col items-center bg-black/40 border border-amber-400/50 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="text-sm">💠</span>
              <span class="text-[7px] font-bold text-amber-200 leading-tight text-center">ULTIMATE<br>BAZAAR</span>
            </button>

            <button onclick="App.showToast('Strikers Fever Challenge')" class="flex flex-col items-center bg-[#5c1911]/80 border border-orange-400 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="text-[8px] font-bold text-yellow-300 leading-tight text-center">STRIKERS<br>Fever</span>
            </button>

            <button onclick="App.showToast('Join a Club to unlock Club Chests!')" class="flex flex-col items-center bg-[#1e3799]/80 border border-amber-400 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="text-sm">🦅</span>
              <span class="bg-red-700 text-white text-[8px] font-black px-1.5 rounded">CLUB</span>
            </button>

            <button onclick="App.showToast('Season Album: 42/90 Stickers')" class="relative flex flex-col items-center bg-[#4a148c]/80 border border-purple-300 rounded-lg py-1 px-0.5 active:scale-90">
              <span class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-600 border border-white"></span>
              <span class="text-sm">⭐</span>
              <span class="bg-red-600 text-white text-[8px] font-black px-1 rounded">ALBUM</span>
            </button>
          </div>
        </div>

        <!-- Bottom 4 Treasure Chest Slots -->
        <div class="relative z-10 grid grid-cols-4 gap-1.5 pt-1">
          ${GameData.chests.map(chest => `
            <button onclick="App.openChest(${chest.id})" class="chest-slot rounded-xl overflow-hidden flex flex-col items-center active:scale-95 transition">
              <div class="w-full bg-gradient-to-b from-[#2980b9] to-[#1c5980] py-1 text-center border-b border-[#74b9ff]">
                <div class="text-[9px] font-extrabold text-white leading-tight">Tap to<br>Unlock</div>
              </div>
              <div class="py-2 flex items-center justify-center">
                <div class="w-11 h-8 rounded bg-gradient-to-b ${chest.color} border-2 border-[#f6b93b] shadow-md flex items-center justify-center">
                  <div class="w-2.5 h-3 bg-[#2f3640] rounded-xs border border-amber-300"></div>
                </div>
              </div>
              <div class="pb-1.5 text-[10px] font-bold text-gray-200">${chest.time}</div>
            </button>
          `).join('')}
        </div>

      </div>
    `;
  },

  openStages(mode) {
    this.selectedMode = mode;
    App.navigate('stages');
  },

  renderStages(container) {
    container.innerHTML = `
      <div class="relative flex-1 crimson-bg flex flex-col justify-between py-3 overflow-hidden">
        
        <!-- Daily Goal Pill -->
        <div class="px-4">
          <div class="w-full rounded-2xl bg-gradient-to-r from-[#3c1e8c] via-[#5a28b8] to-[#3c1e8c] border-2 border-[#8c64e6] px-3 py-2 flex items-center justify-between shadow-lg">
            <div class="flex-1 pr-3">
              <div class="flex justify-between text-xs font-bold text-white mb-1">
                <span>Daily Goal</span>
                <span class="text-amber-300">10 / 100</span>
              </div>
              <div class="w-full h-3 rounded-full bg-black/50 p-0.5 border border-white/20">
                <div class="h-full w-[15%] rounded-full bg-gradient-to-r from-amber-300 to-orange-500"></div>
              </div>
            </div>
            <div class="flex items-center space-x-1 bg-black/30 px-2.5 py-1 rounded-xl border border-amber-400/50">
              <span class="text-lg">🎟️</span>
              <span class="text-xs font-extrabold text-amber-300">x15</span>
            </div>
          </div>

          <!-- Prize Shop Mini Pill -->
          <div class="mt-2 inline-flex flex-col items-center bg-black/45 border border-amber-400/60 rounded-lg px-2 py-0.5">
            <span class="text-[9px] font-black text-amber-300 leading-none">PRIZE SHOP</span>
            <span class="text-[9px] font-bold text-cyan-300">1440</span>
          </div>
        </div>

        <!-- Horizontal Swipeable Arena Cards -->
        <div class="flex-1 flex items-center overflow-x-auto no-scrollbar px-6 space-x-4 snap-x snap-mandatory py-2">
          ${GameData.arenas.map(arena => `
            <div onclick="App.startMatch('${arena.id}', '${this.selectedMode}')" class="snap-center shrink-0 w-[275px] rounded-2xl bg-gradient-to-b ${arena.theme} border-[3px] ${arena.border} shadow-[0_12px_25px_rgba(0,0,0,0.75)] flex flex-col items-center pt-3 pb-0 relative cursor-pointer active:scale-95 transition">
              
              <!-- Landmark Emblem -->
              <div class="text-5xl -mt-7 mb-1 drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]">${arena.landmark}</div>
              
              <!-- Title Ribbon -->
              <div class="px-6 py-1.5 rounded-xl bg-gradient-to-b ${arena.badgeBg} border-2 border-[#f6b93b] shadow-md text-center mb-2">
                <div class="font-lilita text-2xl tracking-wider text-white leading-none">${arena.name}</div>
                <div class="text-xs font-extrabold text-amber-300 uppercase tracking-widest">${arena.subtitle}</div>
              </div>

              <!-- Rewards Strip -->
              <div class="w-full bg-black/30 py-1 text-center text-xs font-bold text-amber-200 border-y border-white/15">
                Rewards (${this.selectedMode})
              </div>

              <div class="grid grid-cols-4 gap-2 w-full px-3 py-2.5 text-center">
                <div class="flex flex-col items-center">
                  <span class="text-base">🪙</span>
                  <span class="text-[11px] font-extrabold text-white">${arena.prizeCoins.toLocaleString()}</span>
                </div>
                <div class="flex flex-col items-center">
                  <span class="text-base">🛡️</span>
                  <span class="text-[11px] font-extrabold text-white">${arena.cp}</span>
                </div>
                <div class="flex flex-col items-center">
                  <span class="text-base">🎯</span>
                  <span class="text-[11px] font-extrabold text-white">+10</span>
                </div>
                <div class="flex flex-col items-center">
                  <span class="text-base">💠</span>
                  <span class="text-[11px] font-extrabold text-white">+10</span>
                </div>
              </div>

              <!-- Pack & Tickets Info -->
              <div class="w-full px-3 py-1.5 bg-black/25 text-center space-y-1 border-t border-white/10">
                <p class="text-[10px] text-gray-200">50% Chance To receive a pack! 🎴</p>
                <p class="text-[11px] font-bold text-amber-300">Play & Earn Jackpot Tickets! 🎟️</p>
              </div>

              <!-- Entry Fee & Rules -->
              <div class="w-full py-2.5 px-3 text-center">
                <div class="text-sm font-extrabold text-white">Entry fee: <span class="text-amber-300">${arena.entryFee.toLocaleString()}</span> 🪙</div>
                <div class="text-[11px] text-gray-200 mt-0.5">Rules: ${arena.puckCount} pieces ${this.selectedMode}</div>
              </div>

              <!-- Bottom Yellow x2 CP Banner -->
              <div class="w-4/5 -mb-3 py-1 px-3 rounded-b-xl bg-gradient-to-b from-[#ffeaa7] to-[#f39c12] text-[#4a2305] text-center shadow-md border border-white">
                <div class="text-[11px] font-black leading-tight">Get x2 CP</div>
                <div class="text-[9px] font-bold">Ends in: 3d 11h</div>
              </div>
            </div>
          `).join('')}
        </div>

        <!-- Bottom Left Wooden Back Button -->
        <div class="px-4 pt-2 flex items-center justify-between">
          <button onclick="App.navigate('lobby')" class="w-12 h-10 rounded-xl wood-circle-btn flex items-center justify-center text-white text-xl font-black shadow-lg active:scale-90 transition">
            ⬅
          </button>
          <span class="text-xs text-amber-200/80 font-semibold">Tap an Arena card to Play</span>
        </div>

      </div>
    `;
  }
};
