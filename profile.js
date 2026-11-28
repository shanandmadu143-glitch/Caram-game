const ProfileViews = {
  render(container) {
    this.renderProfile(container);
  },

  renderProfile(container) {
    const p = window.GameData?.player || {};
    const xp = Number(p.xp ?? 9289);
    const maxXp = Math.max(1, Number(p.maxXp ?? 10623));
    const xpPct = Math.min(100, Math.max(5, Math.round((xp / maxXp) * 100)));

    container.innerHTML = `
      <div class="relative flex-1 w-full bg-[#421c10] flex flex-col justify-between overflow-y-auto no-scrollbar">
        <div class="wood-header px-4 py-3 border-b-2 border-[#2b1106] shrink-0">
          <h2 class="text-xl font-extrabold text-white drop-shadow max-w-xl mx-auto">Profile</h2>
        </div>

        <div class="p-3 space-y-2.5 flex-1 w-full max-w-xl mx-auto">
          <div class="rounded-2xl bg-[#5c2818] border border-[#8f4932] p-3 flex items-center space-x-3 shadow-md">
            <div class="relative w-16 h-16 rounded-xl bg-gradient-to-b from-amber-300 to-red-700 p-0.5 shrink-0">
              <img src="${typeof getSafeAvatarSrc === "function" ? getSafeAvatarSrc(p.avatarSvg) : p.avatarSvg}" alt="Avatar" class="w-full h-full rounded-lg object-cover" />
              <span class="absolute -bottom-1 -left-1 text-sm">🎃</span>
            </div>
            <div class="flex-1">
              <div class="flex items-center justify-between">
                <div class="flex items-center space-x-1.5">
                  <span class="text-sm">🇱🇰</span>
                  <span class="font-extrabold text-base text-white">${App.escapeHtml(p.name)}</span>
                </div>
                <button type="button" onclick="if(window.FirebaseGameAuth) FirebaseGameAuth.openProfileEditorModal();" class="bg-[#2980b9] text-white text-xs px-2 py-1 rounded-md">✏️</button>
              </div>
              <div class="text-xs text-gray-300">ID: ${App.escapeHtml(p.id || p.uid || "shan_40910")}</div>
              <div class="text-xs font-bold text-amber-300">Rank: ${App.escapeHtml(p.rank || "Guru")}</div>
              <div class="mt-1.5 flex items-center space-x-2">
                <div class="flex-1 h-3 bg-black/50 rounded-full overflow-hidden p-0.5">
                  <div class="h-full bg-gradient-to-r from-amber-300 to-orange-500 rounded-full" style="width: ${xpPct}%"></div>
                </div>
                <span class="text-xs font-black text-amber-300">⭐ ${p.level || 23}</span>
              </div>
              <div class="text-[10px] text-gray-300 mt-0.5">${xp}/${maxXp}</div>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-1.5">
            <div class="bg-[#784227] border-t-2 border-amber-300 text-white font-bold text-xs py-2 rounded-t-xl text-center">Info</div>
            <div onclick="App.showToast('14 Avatars Unlocked')" class="bg-[#3b1c0e] text-gray-300 font-bold text-xs py-2 rounded-t-xl text-center cursor-pointer">Avatars</div>
            <div onclick="App.showToast('6 Frames Unlocked')" class="bg-[#3b1c0e] text-gray-300 font-bold text-xs py-2 rounded-t-xl text-center cursor-pointer">Frames</div>
          </div>

          <div class="bg-[#38190d] border border-[#6b3620] rounded-xl px-3 py-2 flex items-center space-x-3">
            <div class="w-8 h-8 rounded-full border-2 border-dashed border-gray-500"></div>
            <span class="text-xs font-bold text-gray-200">${App.escapeHtml(p.club || "No Club")}</span>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div class="bg-[#38190d] border border-[#6b3620] rounded-xl p-2.5">
              <div class="text-center">
                <div class="text-xs font-extrabold text-white">Redline</div>
                <div class="text-[10px] font-black text-amber-400">LEGENDARY</div>
              </div>
              <div class="flex items-center space-x-2 mt-2">
                <div class="w-12 h-12 rounded-full bg-gradient-to-tr from-red-600 via-amber-400 to-yellow-200 border-2 border-white flex items-center justify-center shrink-0 shadow">
                  <div class="w-6 h-6 rounded-full bg-gray-900 border border-cyan-300"></div>
                </div>
                <div class="flex-1 space-y-1 text-[10px]">
                  <div>Force <span class="text-green-400 font-black">■■■■■■■■</span></div>
                  <div>Aim <span class="text-green-400 font-black">■■■■■■■■■</span></div>
                  <div>Time <span class="text-green-400 font-black">■■■■■■■■</span></div>
                </div>
              </div>
            </div>

            <div class="bg-[#38190d] border border-[#6b3620] rounded-xl p-2.5 flex flex-col items-center justify-between">
              <div class="text-center">
                <div class="text-xs font-extrabold text-white">Candy</div>
                <div class="text-[10px] font-black text-purple-400">EPIC</div>
              </div>
              <div class="grid grid-cols-3 gap-1 my-1">
                ${Array(6).fill('<span class="w-5 h-5 rounded-full bg-gradient-to-r from-blue-500 via-yellow-300 to-blue-500 border border-white inline-block"></span>').join('')}
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div class="bg-[#38190d] border border-[#6b3620] rounded-xl p-2.5 flex flex-col items-center">
              <span class="text-xs font-bold text-gray-200 mb-2">Medals</span>
              <span class="text-3xl opacity-40">🚫</span>
            </div>
            <div class="bg-[#38190d] border border-[#6b3620] rounded-xl p-2.5 flex flex-col items-center">
              <span class="text-xs font-bold text-gray-200 mb-1">Album Tokens</span>
              <div class="w-12 h-12 rounded-full bg-gradient-to-b from-amber-300 to-orange-600 border-2 border-yellow-100 flex items-center justify-center text-2xl shadow">🎃</div>
            </div>
          </div>

          <div class="bg-[#38190d] border border-[#6b3620] rounded-xl py-2 text-center text-xs font-extrabold text-white">
            Total Winnings: <span class="text-amber-300">${p.totalWinnings || "5.4M"}</span> 🪙
          </div>
          <div class="bg-[#38190d] border border-[#6b3620] rounded-xl py-2 text-center text-xs font-extrabold text-white">
            Daily Streak: <span class="text-orange-400">${p.dailyStreak || 7}</span> 🔥
          </div>

          <div class="bg-[#38190d] border border-[#6b3620] rounded-xl p-3 text-xs space-y-1 text-gray-200 font-semibold">
            <div>Games Won: <span class="text-white font-bold">${p.gamesWon || 0} out of ${p.gamesPlayed || 784}</span></div>
            <div>Win Rate: <span class="text-white font-bold">${p.winRate || 58}%</span></div>
            <div>Current Win Streak: <span class="text-white font-bold">${p.currentStreak || 7}</span></div>
            <div>Best Win Streak: <span class="text-white font-bold">${p.bestStreak || 9}</span></div>
            <div>World Rank Record: <span class="text-amber-300 font-bold">${p.worldRank || "#674132"}</span></div>
            <div>Country Rank Record: <span class="text-amber-300 font-bold">${p.countryRank || "#11772"}</span></div>
          </div>

          <div class="bg-[#2c1208] border border-[#6b3620] rounded-xl py-2 text-center text-xs font-extrabold text-amber-200">
            🎬 Ads are Currently Active!
          </div>
        </div>

        <div class="p-3 pt-1 w-full max-w-xl mx-auto">
          <button type="button" onclick="App.navigate('lobby')" class="w-12 h-10 rounded-xl wood-circle-btn flex items-center justify-center text-white text-xl font-black shadow-lg active:scale-90">
            ⬅
          </button>
        </div>
      </div>
    `;
  },

  renderFriends(container) {
    const friends = Array.isArray(window.GameData?.friends) ? window.GameData.friends : [];
    container.innerHTML = `
      <div class="relative flex-1 w-full bg-[#3d1c0e] flex flex-col p-3 space-y-3 overflow-y-auto no-scrollbar">
        <div class="w-full max-w-xl mx-auto space-y-3">
          <div class="grid grid-cols-3 gap-1.5 bg-[#291107] p-1 rounded-xl border border-[#6b3620]">
            <button type="button" class="bg-[#784227] text-white font-extrabold text-xs py-2 rounded-lg shadow">Challenge</button>
            <button type="button" onclick="App.showToast('2 Free Friend Gifts Collected!')" class="text-gray-300 font-bold text-xs py-2 rounded-lg">Gifts</button>
            <button type="button" onclick="App.showToast('1 Challenge Request in Inbox')" class="relative text-gray-300 font-bold text-xs py-2 rounded-lg">
              Inbox
              <span class="absolute top-1 right-3 w-2 h-2 rounded-full bg-red-500"></span>
            </button>
          </div>

          <div class="bg-[#2e1409] border border-[#6b3620] rounded-xl p-2.5 flex items-center justify-between space-x-2">
            <span class="text-[11px] font-bold text-gray-200 leading-tight">Private room with<br>up to 4 friends</span>
            <button type="button" onclick="App.showToast('Room Code: #88412 Created!')" class="bg-gradient-to-b from-[#6ab04c] to-[#44bd32] border border-lime-200 text-white font-extrabold text-xs px-3 py-2 rounded-xl shadow active:scale-95">Create Room</button>
            <button type="button" onclick="App.showToast('Enter 5-digit Room Code')" class="bg-gradient-to-b from-[#f9ca24] to-[#e67e22] border border-yellow-200 text-[#4a2305] font-extrabold text-xs px-3 py-2 rounded-xl shadow active:scale-95">Join Room</button>
          </div>

          <div class="flex items-center space-x-2">
            <input type="text" placeholder="🔍 Search list..." class="flex-1 bg-[#240e05] border border-[#6b3620] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-400 focus:outline-none" />
            <button type="button" onclick="App.showToast('Invite Link Copied!')" class="bg-[#2980b9] text-white text-[10px] font-bold px-2.5 py-2 rounded-xl">👥 Invite</button>
          </div>

          <div class="space-y-2">
            ${friends.map((f, idx) => `
              <div class="bg-[#542715] border border-[#8c4b2e] rounded-xl p-2.5 flex items-center justify-between shadow">
                <div onclick="ProfileViews.openFriendPopup(${idx})" class="flex items-center space-x-2.5 cursor-pointer">
                  <div class="relative w-11 h-11 rounded-lg bg-gradient-to-b from-amber-300 to-purple-700 p-0.5">
                    <div class="w-full h-full rounded-md bg-[#1e272e] flex items-center justify-center text-xl">🏆</div>
                    <span class="absolute -bottom-1 -right-1 bg-blue-600 text-white text-[9px] font-black px-1 rounded">${f.level}</span>
                  </div>
                  <div>
                    <div class="text-sm font-extrabold text-white underline decoration-amber-400/50">${App.escapeHtml(f.name)}</div>
                    <div class="text-[10px] ${f.online ? "text-green-400" : "text-gray-400"} font-bold">${f.online ? "● Online" : "○ Offline"} • Tap to view</div>
                  </div>
                </div>

                <div class="flex items-center space-x-1.5">
                  <button type="button" onclick="App.showToast('Sent 100 Coins Gift to ${App.escapeHtml(f.name)}!')" class="w-9 h-9 rounded-lg bg-[#3b1a0c] border border-amber-500/40 flex items-center justify-center text-sm active:scale-90">🎁</button>
                  <button type="button" onclick="App.startMatch('paris', 'Disc Pool')" class="bg-gradient-to-b from-[#6ab04c] to-[#44bd32] border border-lime-200 text-white font-extrabold text-xs px-3.5 py-2 rounded-xl shadow active:scale-95">Challenge</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  },

  openFriendPopup(index) {
    const f = window.GameData?.friends?.[index];
    if (!f) return;
    App.openModalHtml(`
      <div class="relative rounded-2xl bg-[#4a2212] border-[3px] border-[#b56e45] p-3.5 text-white shadow-2xl space-y-2.5">
        <button type="button" onclick="App.closeModal()" class="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-red-600 border-2 border-white text-white font-black text-sm shadow-lg">✕</button>

        <div class="flex items-center space-x-3 bg-[#36160a] p-2.5 rounded-xl border border-[#733b22]">
          <div class="relative w-16 h-16 rounded-xl bg-gradient-to-b from-yellow-300 to-purple-600 p-0.5">
            <div class="w-full h-full rounded-lg bg-[#1e272e] flex items-center justify-center text-3xl">💀</div>
          </div>
          <div class="flex-1">
            <div class="flex items-center space-x-1.5">
              <span>🇮🇳</span>
              <span class="font-extrabold text-base">${App.escapeHtml(f.name)}</span>
            </div>
            <div class="text-[11px] text-gray-300">ID: ${App.escapeHtml(f.id)}</div>
            <div class="text-xs font-bold text-amber-300">Rank: ${App.escapeHtml(f.rank)}</div>
            <div class="mt-1 flex items-center space-x-2">
              <div class="flex-1 h-2.5 bg-black/60 rounded-full overflow-hidden">
                <div class="h-full w-1/2 bg-amber-400"></div>
              </div>
              <span class="text-xs font-black text-cyan-300">⭐ ${f.level}</span>
            </div>
            <div class="text-[10px] text-gray-400">${f.xp}</div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div class="bg-[#36160a] border border-[#733b22] rounded-xl p-2 text-center">
            <div class="text-xs font-extrabold">${App.escapeHtml(f.striker)}</div>
            <div class="text-[10px] font-black text-orange-400">${App.escapeHtml(f.strikerRarity)}</div>
            <div class="w-11 h-11 mx-auto my-1 rounded-full bg-gradient-to-tr from-purple-700 via-pink-500 to-amber-400 border-2 border-white flex items-center justify-center">🧭</div>
          </div>
          <div class="bg-[#36160a] border border-[#733b22] rounded-xl p-2 text-center">
            <div class="text-xs font-extrabold">${App.escapeHtml(f.puck)}</div>
            <div class="text-[10px] font-black text-cyan-400">${App.escapeHtml(f.puckRarity)}</div>
            <div class="grid grid-cols-3 gap-1 w-14 mx-auto my-2">
              ${Array(6).fill('<span class="w-3.5 h-3.5 rounded-full bg-blue-500 border border-cyan-200 inline-block"></span>').join('')}
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 text-center">
          <div class="bg-[#36160a] border border-[#733b22] rounded-xl p-2">
            <div class="text-[11px] font-bold">Medals</div>
            <div class="text-2xl mt-1">🌐</div>
          </div>
          <div class="bg-[#36160a] border border-[#733b22] rounded-xl p-2">
            <div class="text-[11px] font-bold">Album Tokens</div>
            <div class="text-2xl mt-1">✈️</div>
          </div>
        </div>

        <div class="bg-[#36160a] border border-[#733b22] rounded-xl py-1.5 text-center text-xs font-extrabold">
          Total Winnings: <span class="text-amber-300">${f.totalWinnings}</span> 🪙
        </div>
        <div class="bg-[#36160a] border border-[#733b22] rounded-xl py-1.5 text-center text-xs font-extrabold">
          Daily Streak: <span class="text-orange-400">${f.dailyStreak}</span> 🔥
        </div>
      </div>
    `);
  },

  renderEquipment(container) {
    const strikers = Array.isArray(window.GameData?.strikers) ? window.GameData.strikers : [];
    const equippedId = window.GameData?.player?.equippedStriker || "redline";
    container.innerHTML = `
      <div class="flex-1 w-full bg-[#3d1c0e] p-3 space-y-3 overflow-y-auto no-scrollbar">
        <div class="w-full max-w-xl mx-auto space-y-3">
          <h2 class="text-lg font-extrabold text-amber-300">Strikers & Pucks</h2>
          <div class="space-y-2">
            ${strikers.map(s => {
              const isEquipped = s.id === equippedId;
              return `
                <div class="bg-[#542715] border border-amber-400/50 rounded-2xl p-3 flex items-center justify-between">
                  <div class="flex items-center space-x-3">
                    <div class="w-12 h-12 rounded-full border-2 border-white shadow-lg" style="background: radial-gradient(${s.color2}, ${s.color1});"></div>
                    <div>
                      <div class="font-extrabold text-sm text-white">${App.escapeHtml(s.name)}</div>
                      <div class="text-[10px] font-black text-amber-300">${App.escapeHtml(s.rarity)}</div>
                      <div class="text-[10px] text-gray-300">Force ${s.force}/10 • Aim ${s.aim}/10</div>
                    </div>
                  </div>
                  <button type="button" onclick="window.GameData.player.equippedStriker='${s.id}'; ProfileViews.renderEquipment(document.getElementById('main-viewport')); App.showToast('${App.escapeHtml(s.name)} Striker Equipped!');" class="${isEquipped ? "bg-green-600 border-lime-300" : "bg-amber-500 text-[#3b1c0b] border-amber-200"} text-white text-xs font-extrabold px-3.5 py-2 rounded-xl border">
                    ${isEquipped ? "Equipped" : "Equip"}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  },

  renderShop(container) {
    container.innerHTML = `
      <div class="flex-1 w-full bg-[#3d1c0e] p-3 space-y-3 overflow-y-auto no-scrollbar">
        <div class="w-full max-w-xl mx-auto space-y-3">
          <h2 class="text-lg font-extrabold text-amber-300">Carrom Shop</h2>
          <div class="grid grid-cols-2 gap-2.5">
            <div class="bg-[#542715] border border-amber-400 rounded-2xl p-3 text-center space-y-2">
              <div class="text-3xl">👑</div>
              <div class="text-xs font-extrabold">Supreme Chest</div>
              <button type="button" onclick="App.buyItem(50, 'Supreme Chest', 15000)" class="w-full py-1.5 rounded-xl bg-green-600 text-xs font-extrabold">50 💎</button>
            </div>
            <div class="bg-[#542715] border border-amber-400 rounded-2xl p-3 text-center space-y-2">
              <div class="text-3xl">💰</div>
              <div class="text-xs font-extrabold">50,000 Coins</div>
              <button type="button" onclick="App.buyItem(120, '50,000 Coins', 50000)" class="w-full py-1.5 rounded-xl bg-green-600 text-xs font-extrabold">120 💎</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
};
