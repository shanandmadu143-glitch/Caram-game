import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { auth, db } from "./firebase.js";
import {
  createDefaultProfile,
  loadOrCreateProfile,
  persistProfileUpdates,
  loginWithEmail,
  signupWithEmail,
  loginAnonymously,
  logoutUser
} from "./auth.js";
import {
  addFriendRelation,
  sendGameInvite,
  acceptGameInvite,
  declineGameInvite,
  createPrivateRoomCode,
  joinPrivateRoomCode,
  runQuickMatchmaking,
  subscribeToRoom,
  writeRoomUpdate
} from "./matchmaking.js";
import {
  BOARD_SIZE,
  BASELINE_Y_BOTTOM,
  BASELINE_Y_TOP,
  BASELINE_X_MIN,
  BASELINE_X_MAX,
  STRIKER_R,
  buildInitialRack,
  stepMatchPhysics,
  resolveShotOutcome
} from "./physics.js";
import { drawCarromBoard, toLocalCoord, toLogicalCoord } from "./renderer.js";
import {
  AVATARS,
  FRAMES,
  COUNTRIES,
  STRIKERS,
  PUCKS_CATALOG,
  STAGES,
  BOT_PROFILES,
  formatNumber,
  formatShortCoins,
  formatDuration,
  showScreen,
  openModal,
  closeModal
} from "./ui.js";

// ==================== SOUND ENGINE ====================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem("carrom_muted") === "true";
  }
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }
  playClick() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(620, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, this.ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.06);
  }
  playCollision(intensity = 0.7) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const vol = Math.min(0.45, Math.max(0.04, intensity * 0.4));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1100 + intensity * 750, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(280, this.ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.045);
  }
  playPocket() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(95, this.ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.32, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.22);
  }
  playWin(isWin = true) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const notes = isWin ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      const start = this.ctx.currentTime + idx * 0.11;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  }
}

const sfx = new SoundEngine();

// ==================== FULLSCREEN ====================
const canvas = document.getElementById("carrom-canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  const wrapper = document.getElementById("canvas-wrapper");
  if (!wrapper) return;
  const rect = wrapper.getBoundingClientRect();
  const size = Math.max(260, Math.min(rect.width - 8, rect.height - 8, 680));
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
}

function toggleFullScreen(forceEnter = false) {
  const el = document.documentElement;
  const isFs = document.fullscreenElement || document.webkitFullscreenElement;
  if (!isFs) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req) req.call(el).catch(() => {});
  } else if (!forceEnter) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (exit) exit.call(document).catch(() => {});
  }
  setTimeout(resizeCanvas, 150);
}

let autoFsAttempted = false;
window.addEventListener("pointerdown", () => {
  if (!autoFsAttempted && window.innerWidth <= 1024) {
    autoFsAttempted = true;
    toggleFullScreen(true);
  }
}, { passive: true });

window.addEventListener("resize", resizeCanvas);
window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 200));
document.addEventListener("fullscreenchange", () => setTimeout(resizeCanvas, 150));

// ==================== STATE ====================
const state = {
  user: null,
  profile: null,
  selectedMode: "disc",
  selectedStage: STAGES[0],
  allUsers: {},
  myFriendsIds: {},
  incomingInvites: [],
  friendsTab: "challenge",
  searchQuery: "",
  chests: [
    { id: 0, type: "Wooden", secondsLeft: 0, unlocked: true, rewardCoins: 350, rewardGems: 5 },
    { id: 1, type: "Silver", secondsLeft: 28800, unlocked: false, rewardCoins: 1200, rewardGems: 15 },
    { id: 2, type: "Wooden", secondsLeft: 5400, unlocked: false, rewardCoins: 400, rewardGems: 6 },
    { id: 3, type: "Wooden", secondsLeft: 5400, unlocked: false, rewardCoins: 400, rewardGems: 6 }
  ],
  match: null,
  roomSub: null,
  shownInviteIds: new Set(),
  cancelMatchmaking: null
};

let animFrameId = null;

async function updateMyProfile(updates) {
  if (!state.profile) return;
  Object.assign(state.profile, updates);
  syncAllUI();
  if (state.user) {
    await persistProfileUpdates(state.user.uid, updates);
  }
}

function syncAllUI() {
  const p = state.profile;
  if (!p) return;
  const av = AVATARS[p.avatar] || AVATARS.pirate;
  const fr = FRAMES[p.frame] || FRAMES.gold;

  document.getElementById("lobby-avatar-img").textContent = av.emoji;
  document.getElementById("lobby-avatar-frame").className = `w-11 h-11 rounded-xl p-0.5 bg-gradient-to-b ${fr.border} shadow-md`;
  document.getElementById("lobby-level").textContent = p.level;
  document.getElementById("lobby-gems").textContent = formatNumber(p.gems);
  document.getElementById("lobby-coins").textContent = formatNumber(p.coins);

  document.getElementById("stage-avatar-mini").textContent = av.emoji;
  document.getElementById("stage-gems").textContent = formatNumber(p.gems);
  document.getElementById("stage-coins").textContent = formatNumber(p.coins);

  document.getElementById("friends-gems").textContent = formatNumber(p.gems);
  document.getElementById("friends-coins").textContent = formatNumber(p.coins);
  document.getElementById("subpage-coins").textContent = formatNumber(p.coins);

  renderChests();
}

function updateInviteBadges() {
  const count = state.incomingInvites.length;
  ["lobby-invite-badge", "nav-friends-badge", "friends-inbox-badge"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (count > 0) {
      el.textContent = String(count);
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  });
}

// ==================== REAL-TIME LISTENERS ====================
function attachGlobalListeners(uid) {
  onValue(ref(db, "users"), (snap) => {
    state.allUsers = snap.val() || {};
    if (!document.getElementById("screen-friends").classList.contains("hidden")) {
      renderFriendsScreen();
    }
  });

  onValue(ref(db, `friends/${uid}`), (snap) => {
    state.myFriendsIds = snap.val() || {};
    if (!document.getElementById("screen-friends").classList.contains("hidden")) {
      renderFriendsScreen();
    }
  });

  onValue(ref(db, `invites/${uid}`), (snap) => {
    const raw = snap.val() || {};
    const list = Object.entries(raw)
      .map(([id, val]) => ({ id, ...val }))
      .filter((inv) => inv.status === "pending");
    state.incomingInvites = list;
    updateInviteBadges();

    const newest = list.find((inv) => !state.shownInviteIds.has(inv.id));
    if (newest) {
      state.shownInviteIds.add(newest.id);
      showInvitePopup(newest);
    }

    if (!document.getElementById("screen-friends").classList.contains("hidden")) {
      renderFriendsScreen();
    }
  });
}

function showInvitePopup(invite) {
  sfx.playClick();
  const av = AVATARS[invite.fromAvatar]?.emoji || "🏴‍☠️";
  openModal(`
    <div class="text-center space-y-3 py-2">
      <div class="text-xs font-black uppercase tracking-wider text-emerald-300">🎮 Multiplayer Challenge!</div>
      <div class="w-16 h-16 rounded-2xl bg-stone-900 border-2 border-amber-400 flex items-center justify-center text-3xl mx-auto shadow-lg">${av}</div>
      <div>
        <div class="font-game text-xl font-bold text-white">${invite.fromName}</div>
        <div class="text-xs text-amber-200/80 mt-0.5">
          Mode: <b class="uppercase text-amber-300">${invite.mode}</b> • Pot: <b class="text-amber-300">🪙 ${formatNumber(invite.reward || 400)}</b>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5 pt-1">
        <button id="btn-decline-invite" type="button" class="py-2.5 rounded-xl bg-red-800 border border-red-400 font-game font-bold text-sm">Decline</button>
        <button id="btn-accept-invite" type="button" class="py-2.5 rounded-xl btn-gloss-green font-game font-bold text-sm">Accept & Play</button>
      </div>
    </div>
  `);

  document.getElementById("btn-decline-invite").addEventListener("click", async () => {
    sfx.playClick();
    await declineGameInvite(state.user.uid, invite.id);
    closeModal();
  });

  document.getElementById("btn-accept-invite").addEventListener("click", async () => {
    sfx.playClick();
    await acceptGameInvite(invite, state.profile);
    closeModal();
    const stageObj = STAGES.find((s) => s.id === invite.stageId) || STAGES[0];
    launchMatch({
      roomId: invite.roomId,
      isBot: false,
      role: "p2",
      opponent: {
        uid: invite.fromUid,
        name: invite.fromName,
        avatar: invite.fromAvatar || "pirate",
        frame: invite.fromFrame || "gold",
        country: invite.fromCountry || "LK"
      },
      stage: stageObj,
      mode: invite.mode || "disc"
    });
  });
}

async function initiatePlayerChallenge(targetPlayer) {
  sfx.playClick();
  if (targetPlayer.isBot) {
    showScreen("lobby");
    launchMatch({
      roomId: "bot_room_" + Date.now(),
      isBot: true,
      role: "p1",
      opponent: targetPlayer,
      stage: state.selectedStage || STAGES[0],
      mode: state.selectedMode || "disc"
    });
    return;
  }

  const stage = state.selectedStage || STAGES[0];
  const mode = state.selectedMode || "disc";
  const { roomId } = await sendGameInvite({
    fromProfile: state.profile,
    targetPlayer,
    mode,
    stage
  });

  openModal(`
    <div class="text-center space-y-3 py-3">
      <div class="text-4xl animate-bounce">📨</div>
      <h3 class="font-game text-lg font-bold text-amber-300">Invite Sent to ${targetPlayer.name}!</h3>
      <p class="text-xs text-amber-100/80 animate-pulse">Waiting for ${targetPlayer.name} to accept...</p>
      <button id="btn-cancel-invite-wait" type="button" class="w-full py-2 rounded-xl bg-stone-800 border border-amber-400/40 text-xs font-bold">Cancel</button>
    </div>
  `);

  const sub = subscribeToRoom(roomId, (data) => {
    if (data.status === "playing" && data.p2Uid) {
      sub.unsubscribe();
      closeModal();
      launchMatch({
        roomId,
        isBot: false,
        role: "p1",
        opponent: {
          uid: data.p2Uid,
          name: data.p2Name || targetPlayer.name,
          avatar: data.p2Avatar || targetPlayer.avatar || "ace",
          frame: data.p2Frame || targetPlayer.frame || "gold"
        },
        stage,
        mode
      });
    }
  });

  document.getElementById("btn-cancel-invite-wait").addEventListener("click", () => {
    sub.unsubscribe();
    closeModal();
  });
}

// ==================== SPLASH & AUTH ====================
const splashTips = [
  "Tip: Win exclusive rewards with Carrom Pass",
  "Tip: Search friends by Name or ID and send live invites!",
  "Tip: In Carrom mode, cover the Red Queen with one of your pucks!",
  "Tip: Pull back further for high-speed Carrom powder breaks"
];
let tipIdx = 0;
setInterval(() => {
  tipIdx = (tipIdx + 1) % splashTips.length;
  const tipEl = document.getElementById("splash-tip");
  if (tipEl) tipEl.textContent = splashTips[tipIdx];
}, 2600);

let isSignupMode = false;
const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const signupExtra = document.getElementById("signup-extra");
const authSubmitBtn = document.getElementById("auth-submit-btn");

tabLogin.addEventListener("click", () => {
  sfx.playClick();
  isSignupMode = false;
  tabLogin.className = "py-2 rounded-lg font-bold text-xs uppercase tracking-wider bg-amber-500 text-stone-950 shadow";
  tabSignup.className = "py-2 rounded-lg font-bold text-xs uppercase tracking-wider text-amber-200 hover:bg-white/5";
  signupExtra.classList.add("hidden");
  authSubmitBtn.textContent = "Login & Play";
});

tabSignup.addEventListener("click", () => {
  sfx.playClick();
  isSignupMode = true;
  tabSignup.className = "py-2 rounded-lg font-bold text-xs uppercase tracking-wider bg-amber-500 text-stone-950 shadow";
  tabLogin.className = "py-2 rounded-lg font-bold text-xs uppercase tracking-wider text-amber-200 hover:bg-white/5";
  signupExtra.classList.remove("hidden");
  authSubmitBtn.textContent = "Create Account & Play";
});

document.getElementById("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  sfx.playClick();
  const errEl = document.getElementById("auth-error");
  errEl.classList.add("hidden");
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value;
  authSubmitBtn.disabled = true;
  authSubmitBtn.textContent = "Connecting...";

  try {
    if (isSignupMode) {
      const name = document.getElementById("auth-name").value.trim() || email.split("@")[0];
      const country = document.getElementById("auth-country").value;
      const avatar = document.getElementById("auth-avatar").value;
      const cred = await signupWithEmail(email, password);
      state.user = cred.user;
      state.profile = await loadOrCreateProfile(cred.user, { name, country, avatar });
    } else {
      const cred = await loginWithEmail(email, password);
      state.user = cred.user;
      state.profile = await loadOrCreateProfile(cred.user);
    }
    attachGlobalListeners(state.user.uid);
    syncAllUI();
    showScreen("lobby");
  } catch (err) {
    errEl.textContent = err.message.replace("Firebase:", "").trim();
    errEl.classList.remove("hidden");
  } finally {
    authSubmitBtn.disabled = false;
    authSubmitBtn.textContent = isSignupMode ? "Create Account & Play" : "Login & Play";
  }
});

document.getElementById("btn-guest-play").addEventListener("click", async () => {
  sfx.playClick();
  const btn = document.getElementById("btn-guest-play");
  btn.disabled = true;
  btn.textContent = "Entering Arena...";
  try {
    const cred = await loginAnonymously();
    state.user = cred.user;
    state.profile = await loadOrCreateProfile(cred.user, { name: "wasana", country: "LK", avatar: "pirate" });
    attachGlobalListeners(state.user.uid);
    syncAllUI();
    showScreen("lobby");
  } catch (_) {
    state.user = { uid: "local_" + Date.now() };
    state.profile = createDefaultProfile(state.user.uid, "wasana", "LK", "pirate");
    syncAllUI();
    showScreen("lobby");
  } finally {
    btn.disabled = false;
    btn.textContent = "⚡ Instant Guest Play";
  }
});

onAuthStateChanged(auth, async (user) => {
  setTimeout(async () => {
    if (user) {
      state.user = user;
      if (!state.profile) {
        state.profile = await loadOrCreateProfile(user);
      }
      attachGlobalListeners(user.uid);
      syncAllUI();
      showScreen("lobby");
    } else {
      showScreen("auth");
    }
  }, 1100);
});

// ==================== LOBBY, CHESTS & NAVIGATION ====================
document.getElementById("btn-modal-close").addEventListener("click", () => {
  sfx.playClick();
  closeModal();
});

function renderChests() {
  const row = document.getElementById("chest-slots-row");
  row.innerHTML = state.chests
    .map((c) => {
      const isSilver = c.type === "Silver";
      const ready = c.secondsLeft <= 0;
      return `
        <button data-chest="${c.id}" type="button" class="chest-btn wood-panel rounded-xl p-1.5 flex flex-col items-center text-center active:scale-95 transition">
          <span class="w-full py-0.5 rounded-md ${ready ? "bg-emerald-500 text-stone-950" : "bg-sky-500 text-white"} text-[9px] font-black leading-tight mb-1 shadow">
            ${ready ? "Open Now!" : "Tap to\nUnlock"}
          </span>
          <div class="text-2xl my-0.5 drop-shadow">${isSilver ? "🧰" : "📦"}</div>
          <span class="text-[10px] font-extrabold text-amber-100 mt-0.5">${formatDuration(c.secondsLeft)}</span>
        </button>
      `;
    })
    .join("");

  row.querySelectorAll(".chest-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      sfx.playClick();
      const chest = state.chests[Number(btn.dataset.chest)];
      if (chest.secondsLeft <= 0) {
        updateMyProfile({
          coins: state.profile.coins + chest.rewardCoins,
          gems: state.profile.gems + chest.rewardGems
        });
        chest.secondsLeft = chest.type === "Silver" ? 28800 : 5400;
        renderChests();
        openModal(`
          <div class="text-center py-2">
            <div class="text-4xl mb-2">${chest.type === "Silver" ? "🧰" : "📦"}</div>
            <h3 class="font-game text-xl font-bold text-amber-300">${chest.type} Chest Opened!</h3>
            <div class="flex justify-center gap-4 my-4">
              <div class="pill-dark px-3 py-2 rounded-xl font-extrabold text-amber-300">🪙 +${chest.rewardCoins}</div>
              <div class="pill-dark px-3 py-2 rounded-xl font-extrabold text-sky-300">💎 +${chest.rewardGems}</div>
            </div>
            <button id="btn-chest-ok" type="button" class="w-full py-2 rounded-xl btn-gloss-green font-game font-bold">Collect</button>
          </div>
        `);
        document.getElementById("btn-chest-ok").addEventListener("click", closeModal);
      } else {
        openModal(`
          <div class="text-center py-2">
            <div class="text-4xl mb-2">⏱️</div>
            <h3 class="font-game text-lg font-bold text-amber-200">${chest.type} Chest</h3>
            <p class="text-xs text-amber-100/80 my-2">Remaining time: <b>${formatDuration(chest.secondsLeft)}</b></p>
            <button id="btn-instant-open" type="button" class="w-full py-2.5 rounded-xl btn-gloss-gold font-game font-bold text-stone-950 mt-2">
              Unlock Now (💎 10 Gems)
            </button>
          </div>
        `);
        document.getElementById("btn-instant-open").addEventListener("click", () => {
          if (state.profile.gems >= 10) {
            chest.secondsLeft = 0;
            updateMyProfile({ gems: state.profile.gems - 10 });
            closeModal();
            renderChests();
          }
        });
      }
    });
  });
}

setInterval(() => {
  let changed = false;
  state.chests.forEach((c) => {
    if (c.secondsLeft > 0) {
      c.secondsLeft--;
      changed = true;
    }
  });
  if (changed && !document.getElementById("screen-lobby").classList.contains("hidden")) {
    renderChests();
  }
}, 1000);

document.getElementById("btn-open-profile").addEventListener("click", () => {
  sfx.playClick();
  renderProfileScreen(state.profile, true);
  showScreen("profile");
});

document.getElementById("btn-profile-back").addEventListener("click", () => {
  sfx.playClick();
  showScreen("lobby");
});

document.getElementById("btn-inbox").addEventListener("click", () => {
  sfx.playClick();
  state.friendsTab = "inbox";
  renderFriendsScreen();
  showScreen("friends");
});

document.getElementById("btn-logout").addEventListener("click", async () => {
  sfx.playClick();
  if (state.user) {
    await persistProfileUpdates(state.user.uid, { online: false });
  }
  await logoutUser().catch(() => {});
  state.user = null;
  state.profile = null;
  showScreen("auth");
});

document.getElementById("btn-settings").addEventListener("click", () => {
  sfx.playClick();
  openModal(`
    <div class="space-y-3">
      <h3 class="font-game text-xl font-bold text-amber-300 text-center">Settings</h3>
      <div class="flex items-center justify-between pill-dark px-3 py-2.5 rounded-xl">
        <span class="text-xs font-bold">Sound Effects</span>
        <button id="toggle-sfx" type="button" class="px-3 py-1 rounded-lg ${sfx.muted ? "bg-red-600" : "bg-emerald-500"} text-xs font-black">
          ${sfx.muted ? "MUTED" : "ON"}
        </button>
      </div>
      <div class="flex items-center justify-between pill-dark px-3 py-2.5 rounded-xl">
        <span class="text-xs font-bold">Full Screen Display</span>
        <button id="toggle-modal-fs" type="button" class="px-3 py-1 rounded-lg bg-amber-500 text-stone-950 text-xs font-black">⛶ Toggle</button>
      </div>
      <div class="pill-dark px-3 py-2 rounded-xl text-[11px] text-amber-100/80">
        Player ID: <b class="text-amber-300">${state.profile?.playerId || "Guest"}</b>
      </div>
    </div>
  `);
  document.getElementById("toggle-sfx").addEventListener("click", (e) => {
    sfx.muted = !sfx.muted;
    localStorage.setItem("carrom_muted", String(sfx.muted));
    e.target.textContent = sfx.muted ? "MUTED" : "ON";
    e.target.className = `px-3 py-1 rounded-lg ${sfx.muted ? "bg-red-600" : "bg-emerald-500"} text-xs font-black`;
  });
  document.getElementById("toggle-modal-fs").addEventListener("click", () => {
    sfx.playClick();
    toggleFullScreen();
  });
});

document.getElementById("btn-lobby-fs").addEventListener("click", () => { sfx.playClick(); toggleFullScreen(); });
document.getElementById("btn-splash-fs").addEventListener("click", () => { sfx.playClick(); toggleFullScreen(); });
document.getElementById("btn-game-fs").addEventListener("click", () => { sfx.playClick(); toggleFullScreen(); });

document.getElementById("btn-free-rewards").addEventListener("click", () => {
  sfx.playClick();
  updateMyProfile({ coins: state.profile.coins + 500, gems: state.profile.gems + 10 });
  openModal(`
    <div class="text-center py-2">
      <div class="text-4xl mb-2">🎁</div>
      <h3 class="font-game text-xl font-bold text-amber-300">Free Reward Claimed!</h3>
      <p class="text-xs text-amber-100/80 mt-1">You received <b>+500 Coins</b> & <b>+10 Gems</b></p>
    </div>
  `);
});

document.getElementById("btn-spin-wheel").addEventListener("click", () => {
  sfx.playClick();
  const prizes = [250, 500, 1000, 2500, 5000];
  const won = prizes[Math.floor(Math.random() * prizes.length)];
  updateMyProfile({ coins: state.profile.coins + won });
  openModal(`
    <div class="text-center py-2">
      <div class="text-5xl mb-2 animate-spin">🎡</div>
      <h3 class="font-game text-xl font-bold text-amber-300">Golden Spin!</h3>
      <p class="text-sm font-extrabold text-emerald-300 my-2">You won 🪙 +${formatNumber(won)} Coins!</p>
    </div>
  `);
});

document.getElementById("btn-lucky-shot").addEventListener("click", () => {
  sfx.playClick();
  updateMyProfile({ gems: state.profile.gems + 15 });
  openModal(`
    <div class="text-center py-2">
      <div class="text-4xl mb-2">🎯</div>
      <h3 class="font-game text-xl font-bold text-amber-300">Bullseye Lucky Shot!</h3>
      <p class="text-xs text-amber-100 mt-1">Bonus <b>💎 +15 Gems</b> added to your balance!</p>
    </div>
  `);
});

document.getElementById("btn-leaderboards").addEventListener("click", () => {
  sfx.playClick();
  const all = [...Object.values(state.allUsers), ...BOT_PROFILES, state.profile].filter(Boolean);
  const unique = Array.from(new Map(all.map((u) => [u.uid, u])).values());
  const rows = unique
    .sort((a, b) => (b.gamesWon || 0) - (a.gamesWon || 0))
    .slice(0, 8)
    .map(
      (u, idx) => `
      <div class="flex items-center justify-between pill-dark px-3 py-2 rounded-xl text-xs">
        <div class="flex items-center gap-2">
          <span class="font-black text-amber-400 w-4">#${idx + 1}</span>
          <span>${COUNTRIES[u.country]?.flag || "🇱🇰"}</span>
          <span class="font-bold">${u.name}</span>
        </div>
        <span class="font-extrabold text-emerald-300">${u.gamesWon || 0} Wins</span>
      </div>`
    )
    .join("");
  openModal(`
    <h3 class="font-game text-lg font-bold text-amber-300 text-center mb-3">🏆 Weekly Leaderboard</h3>
    <div class="space-y-1.5">${rows}</div>
  `);
});

document.querySelectorAll(".btn-add-currency").forEach((b) => {
  b.addEventListener("click", () => {
    sfx.playClick();
    if (b.dataset.add === "coins") updateMyProfile({ coins: state.profile.coins + 2000 });
    else updateMyProfile({ gems: state.profile.gems + 50 });
  });
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    sfx.playClick();
    const nav = btn.dataset.nav;
    if (nav === "home") showScreen("lobby");
    else if (nav === "friends") {
      state.friendsTab = "challenge";
      renderFriendsScreen();
      showScreen("friends");
    } else {
      renderSubpage(nav);
      showScreen("subpage");
    }
  });
});

document.getElementById("btn-subpage-back").addEventListener("click", () => {
  sfx.playClick();
  showScreen("lobby");
});

function renderSubpage(type) {
  const titleEl = document.getElementById("subpage-title");
  const contentEl = document.getElementById("subpage-content");
  if (type === "equipment") {
    titleEl.textContent = "Equipment";
    contentEl.innerHTML = `
      <h3 class="text-xs font-extrabold uppercase text-amber-300">Strikers</h3>
      <div class="grid grid-cols-2 gap-2.5">
        ${STRIKERS.map((s) => {
          const equipped = state.profile.striker === s.id;
          return `
            <div class="wood-panel rounded-xl p-2.5 flex flex-col items-center text-center">
              <div class="font-bold text-sm text-white">${s.name}</div>
              <div class="text-[9px] font-black text-amber-400 mb-2">${s.rarity}</div>
              <div class="w-12 h-12 rounded-full border-4 mb-2 shadow-lg" style="background:${s.color}; border-color:${s.ring}"></div>
              <div class="w-full text-[10px] space-y-0.5 text-left mb-2">
                <div>Force: ${"🟩".repeat(Math.ceil(s.force / 2))}</div>
                <div>Aim: ${"🟦".repeat(Math.ceil(s.aim / 2))}</div>
              </div>
              <button data-equip-striker="${s.id}" type="button" class="w-full py-1.5 rounded-lg ${equipped ? "bg-emerald-600" : "btn-gloss-gold text-stone-950"} text-xs font-black">
                ${equipped ? "EQUIPPED" : "EQUIP"}
              </button>
            </div>`;
        }).join("")}
      </div>
      <h3 class="text-xs font-extrabold uppercase text-amber-300 mt-3">Pucks</h3>
      <div class="grid grid-cols-3 gap-2">
        ${PUCKS_CATALOG.map((pk) => {
          const eq = state.profile.pucks === pk.id;
          return `
            <div class="wood-panel rounded-xl p-2 flex flex-col items-center text-center">
              <div class="font-bold text-xs">${pk.name}</div>
              <div class="text-[8px] font-black text-purple-300 mb-1.5">${pk.rarity}</div>
              <div class="w-9 h-9 rounded-full border-2 border-white mb-2" style="background:${pk.p1Primary}"></div>
              <button data-equip-puck="${pk.id}" type="button" class="w-full py-1 rounded-lg ${eq ? "bg-emerald-600" : "btn-gloss-gold text-stone-950"} text-[10px] font-black">
                ${eq ? "EQUIPPED" : "EQUIP"}
              </button>
            </div>`;
        }).join("")}
      </div>
    `;
    contentEl.querySelectorAll("[data-equip-striker]").forEach((b) => {
      b.addEventListener("click", () => {
        sfx.playClick();
        updateMyProfile({ striker: b.dataset.equipStriker });
        renderSubpage("equipment");
      });
    });
    contentEl.querySelectorAll("[data-equip-puck]").forEach((b) => {
      b.addEventListener("click", () => {
        sfx.playClick();
        updateMyProfile({ pucks: b.dataset.equipPuck });
        renderSubpage("equipment");
      });
    });
  } else if (type === "events") {
    titleEl.textContent = "Live Events";
    contentEl.innerHTML = `
      <div class="wood-panel rounded-2xl p-3.5 space-y-2">
        <div class="flex justify-between items-center">
          <span class="font-game font-bold text-base text-amber-300">🔥 Strikers Fever</span>
          <span class="text-[10px] bg-red-600 px-2 py-0.5 rounded-full font-bold">3d 11h</span>
        </div>
        <p class="text-xs text-amber-100/85">Win live multiplayer matches in Paris Stage or higher to earn bonus coins & XP!</p>
      </div>
      <div class="wood-panel rounded-2xl p-3.5 space-y-2">
        <div class="flex justify-between items-center">
          <span class="font-game font-bold text-base text-fuchsia-300">🃏 Sticker Rush</span>
          <span class="text-[10px] bg-purple-600 px-2 py-0.5 rounded-full font-bold">Active</span>
        </div>
        <p class="text-xs text-amber-100/85">50% bonus chance to receive collector packs after every multiplayer victory.</p>
      </div>
    `;
  } else {
    titleEl.textContent = "Carrom Shop";
    contentEl.innerHTML = `
      <div class="wood-panel rounded-2xl p-3.5 flex items-center justify-between">
        <div>
          <div class="font-game font-bold text-base text-amber-300">🪙 Sack of Coins</div>
          <div class="text-xs text-amber-100/80">+10,000 Coins</div>
        </div>
        <button id="buy-coins-pack" type="button" class="px-3.5 py-2 rounded-xl btn-gloss-green font-game font-bold text-xs">💎 50 Gems</button>
      </div>
      <div class="wood-panel rounded-2xl p-3.5 flex items-center justify-between">
        <div>
          <div class="font-game font-bold text-base text-sky-300">💎 Royal Gem Vault</div>
          <div class="text-xs text-amber-100/80">+250 Free Promo Gems</div>
        </div>
        <button id="buy-gems-pack" type="button" class="px-3.5 py-2 rounded-xl btn-gloss-gold font-game font-bold text-xs text-stone-950">Claim Free</button>
      </div>
    `;
    document.getElementById("buy-coins-pack").addEventListener("click", () => {
      if (state.profile.gems >= 50) {
        sfx.playClick();
        updateMyProfile({ gems: state.profile.gems - 50, coins: state.profile.coins + 10000 });
      }
    });
    document.getElementById("buy-gems-pack").addEventListener("click", () => {
      sfx.playClick();
      updateMyProfile({ gems: state.profile.gems + 250 });
    });
  }
}

// ==================== STAGE SELECTOR & MATCHMAKING ====================
document.querySelectorAll(".btn-select-mode").forEach((btn) => {
  btn.addEventListener("click", () => {
    sfx.playClick();
    state.selectedMode = btn.dataset.mode;
    renderStagesScreen();
    showScreen("stages");
  });
});

document.getElementById("btn-stages-back").addEventListener("click", () => {
  sfx.playClick();
  showScreen("lobby");
});

function renderStagesScreen() {
  const modeNames = { disc: "Disc Pool", carrom: "Carrom", freestyle: "Freestyle" };
  document.getElementById("stage-mode-title").textContent = modeNames[state.selectedMode] || "Disc Pool";
  const container = document.getElementById("stage-cards-container");

  container.innerHTML = STAGES.map((st) => {
    const piecesCount = state.selectedMode === "disc" ? st.piecesDisc : st.piecesCarrom;
    const ruleLabel =
      state.selectedMode === "disc"
        ? `${piecesCount} pieces Disc Pool`
        : state.selectedMode === "carrom"
        ? `${piecesCount} pieces Carrom + Queen`
        : "160 pts Freestyle";

    return `
      <div class="snap-center shrink-0 w-[265px] flex flex-col items-center">
        <div class="relative z-10 -mb-6 flex flex-col items-center">
          <div class="text-4xl drop-shadow-lg">${st.icon}</div>
          <div class="px-5 py-1 rounded-2xl bg-gradient-to-b ${st.bannerBg} border-[3px] border-amber-300 shadow-xl text-center">
            <div class="font-game font-black text-2xl tracking-wide text-white text-stroke-dark leading-none">${st.name}</div>
            <div class="font-game font-bold text-sm text-rose-200 text-stroke-dark leading-tight">${st.sub}</div>
          </div>
        </div>

        <div class="w-full pt-8 pb-4 px-3.5 rounded-2xl bg-gradient-to-b ${st.gradient} border-2 border-amber-300/80 shadow-2xl flex flex-col items-center text-center">
          <div class="w-full py-1 rounded-lg bg-black/35 text-xs font-extrabold text-amber-200 mb-2">Rewards</div>
          <div class="grid grid-cols-4 gap-2 w-full mb-3">
            <div class="flex flex-col items-center"><span class="text-lg">🪙</span><span class="text-[11px] font-black">${formatNumber(st.reward)}</span></div>
            <div class="flex flex-col items-center"><span class="text-lg">🏅</span><span class="text-[11px] font-black">${st.xp}</span></div>
            <div class="flex flex-col items-center"><span class="text-lg">🎯</span><span class="text-[11px] font-black text-emerald-300">+10</span></div>
            <div class="flex flex-col items-center"><span class="text-lg">💠</span><span class="text-[11px] font-black text-sky-300">+10</span></div>
          </div>

          <div class="w-full rounded-xl bg-black/35 p-2 mb-2.5 text-[10px] text-amber-100">
            <div class="font-bold">50% Chance To receive a pack! 🃏</div>
            <div class="text-amber-300 font-extrabold mt-0.5">Play & Earn Jackpot Tickets! 🎟️</div>
          </div>

          <button data-play-stage="${st.id}" type="button" class="w-full py-2.5 rounded-xl btn-gloss-green font-game font-bold text-base flex items-center justify-center gap-1.5 mb-2">
            <span>Entry fee: ${formatNumber(st.entry)}</span>
            <span>🪙</span>
          </button>

          <div class="text-[11px] font-bold text-amber-100/90">Rules: ${ruleLabel}</div>
        </div>

        <div class="-mt-2 px-5 py-1 rounded-b-xl bg-gradient-to-b from-yellow-300 to-amber-500 text-stone-950 text-center shadow-md">
          <div class="text-[11px] font-black leading-tight">Get x2 CP</div>
          <div class="text-[8px] font-bold">Ends in: 3d 11h</div>
        </div>
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-play-stage]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sfx.playClick();
      const st = STAGES.find((s) => s.id === btn.dataset.playStage) || STAGES[0];
      startStageMatch(st);
    });
  });
}

async function startStageMatch(stage) {
  if (state.profile.coins < stage.entry) {
    openModal(`
      <div class="text-center space-y-3 py-2">
        <div class="text-4xl">🪙</div>
        <h3 class="font-game text-lg font-bold text-amber-300">Not Enough Coins</h3>
        <p class="text-xs text-amber-100/85">
          You need <b>🪙 ${formatNumber(stage.entry)}</b> to enter <b>${stage.name} ${stage.sub}</b>.
          Claim Free Rewards, open a Chest, or visit the Shop!
        </p>
        <button id="btn-low-coins-shop" type="button" class="w-full py-2 rounded-xl btn-gloss-gold font-game font-bold text-xs text-stone-950">Go to Shop</button>
      </div>
    `);
    document.getElementById("btn-low-coins-shop").addEventListener("click", () => {
      closeModal();
      renderSubpage("shop");
      showScreen("subpage");
    });
    return;
  }

  state.selectedStage = stage;
  await updateMyProfile({ coins: state.profile.coins - stage.entry });

  openModal(`
    <div class="text-center py-4 space-y-3">
      <div class="font-game text-xl font-bold text-amber-300">${stage.name} ${stage.sub}</div>
      <div class="flex items-center justify-around my-3">
        <div class="flex flex-col items-center">
          <div class="w-14 h-14 rounded-2xl bg-stone-900 border-2 border-amber-400 flex items-center justify-center text-3xl">${AVATARS[state.profile.avatar]?.emoji || "🏴‍☠️"}</div>
          <span class="text-xs font-extrabold mt-1">${state.profile.name}</span>
        </div>
        <div class="font-game text-2xl font-black text-amber-400 animate-pulse">VS</div>
        <div class="flex flex-col items-center">
          <div id="mm-opp-avatar" class="w-14 h-14 rounded-2xl bg-stone-900 border-2 border-amber-400 flex items-center justify-center text-3xl animate-bounce">🎲</div>
          <span id="mm-opp-name" class="text-xs font-extrabold mt-1 text-amber-200">Finding rival...</span>
        </div>
      </div>
      <div class="text-[11px] font-bold text-amber-100/80">Matching online players in Firebase RTDB...</div>
      <button id="btn-cancel-mm" type="button" class="w-full py-2 rounded-xl bg-stone-800 border border-amber-400/40 text-xs font-bold">Cancel</button>
    </div>
  `);

  const mm = await runQuickMatchmaking({
    myProfile: state.profile,
    mode: state.selectedMode,
    stage,
    onMatched: ({ roomId, role, opponent }) => {
      const oppEl = document.getElementById("mm-opp-name");
      const avEl = document.getElementById("mm-opp-avatar");
      if (oppEl) oppEl.textContent = opponent.name;
      if (avEl) avEl.textContent = AVATARS[opponent.avatar]?.emoji || "🔥";
      setTimeout(() => {
        closeModal();
        launchMatch({
          roomId,
          isBot: false,
          role,
          opponent,
          stage,
          mode: state.selectedMode
        });
      }, 450);
    },
    onBotFallback: () => {
      const bot = BOT_PROFILES[Math.floor(Math.random() * BOT_PROFILES.length)];
      const oppEl = document.getElementById("mm-opp-name");
      const avEl = document.getElementById("mm-opp-avatar");
      if (oppEl) oppEl.textContent = bot.name;
      if (avEl) avEl.textContent = AVATARS[bot.avatar]?.emoji || "🔥";
      setTimeout(() => {
        closeModal();
        launchMatch({
          roomId: "solo_" + Date.now(),
          isBot: true,
          role: "p1",
          opponent: bot,
          stage,
          mode: state.selectedMode
        });
      }, 450);
    }
  });

  state.cancelMatchmaking = mm.cancel;
  document.getElementById("btn-cancel-mm")?.addEventListener("click", () => {
    mm.cancel();
    closeModal();
  });
}

// ==================== PROFILE & FRIENDS ====================
function renderProfileScreen(prof, isSelf = true) {
  const av = AVATARS[prof.avatar] || AVATARS.pirate;
  const fr = FRAMES[prof.frame] || FRAMES.gold;
  const country = COUNTRIES[prof.country] || COUNTRIES.LK;
  const striker = STRIKERS.find((s) => s.id === prof.striker) || STRIKERS[0];
  const pucks = PUCKS_CATALOG.find((pk) => pk.id === prof.pucks) || PUCKS_CATALOG[0];
  const winRate = prof.gamesPlayed ? Math.round((prof.gamesWon / prof.gamesPlayed) * 100) : 58;
  const xpPct = Math.min(100, Math.round(((prof.xp || 9289) / (prof.xpMax || 10623)) * 100));

  const body = document.getElementById("profile-body");
  body.innerHTML = `
    <div class="wood-panel rounded-2xl p-3 flex items-center gap-3 relative">
      <div class="w-16 h-16 rounded-2xl p-0.5 bg-gradient-to-b ${fr.border} shrink-0 relative">
        <div class="w-full h-full rounded-[14px] bg-stone-900 flex items-center justify-center text-3xl">${av.emoji}</div>
        <span class="absolute -bottom-1 -left-1 text-base">🎃</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-1.5">
          <span class="text-lg">${country.flag}</span>
          <span class="font-extrabold text-base text-white truncate">${prof.name}</span>
          ${isSelf ? `<button id="btn-edit-name" type="button" class="ml-auto px-2 py-0.5 rounded bg-sky-600 text-[10px] font-bold">✏️</button>` : ""}
        </div>
        <div class="text-[11px] font-bold text-amber-200/80">ID: ${prof.playerId}</div>
        <div class="text-xs font-extrabold text-amber-300 mt-0.5">Rank: ${prof.rank}</div>
        <div class="flex items-center gap-2 mt-1">
          <div class="flex-1 h-2.5 rounded-full bg-black/50 overflow-hidden border border-amber-400/30">
            <div class="h-full bg-gradient-to-r from-amber-400 to-yellow-200" style="width:${xpPct}%"></div>
          </div>
          <span class="w-6 h-6 rounded-full bg-amber-400 text-stone-950 font-black text-[10px] flex items-center justify-center">⭐${prof.level}</span>
        </div>
        <div class="text-[10px] font-bold text-amber-100/75 mt-0.5">${prof.xp}/${prof.xpMax}</div>
      </div>
    </div>

    <div class="grid grid-cols-3 gap-1.5 wood-panel rounded-xl p-1 text-xs font-extrabold">
      <button id="ptab-info" type="button" class="py-1.5 rounded-lg bg-amber-500 text-stone-950">Info</button>
      <button id="ptab-avatars" type="button" class="py-1.5 rounded-lg text-amber-200">Avatars</button>
      <button id="ptab-frames" type="button" class="py-1.5 rounded-lg text-amber-200">Frames</button>
    </div>

    <div id="profile-tab-content" class="space-y-2.5">
      <div class="wood-panel rounded-xl px-3.5 py-2.5 flex items-center gap-3">
        <div class="w-9 h-9 rounded-full border-2 border-dashed border-amber-300/50 flex items-center justify-center text-xs text-amber-200/60">+</div>
        <span class="font-extrabold text-xs text-amber-100">No Club</span>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div class="wood-panel rounded-xl p-2.5 flex flex-col items-center text-center">
          <div class="font-extrabold text-xs text-white">${striker.name}</div>
          <div class="text-[9px] font-black text-amber-400 mb-2">${striker.rarity}</div>
          <div class="flex items-center gap-2 w-full justify-center">
            <div class="w-12 h-12 rounded-full border-4 shrink-0 shadow-lg" style="background:${striker.color}; border-color:${striker.ring}"></div>
            <div class="text-[9px] text-left space-y-1 font-bold">
              <div>Force <span class="text-emerald-400">▮▮▮▮▮</span></div>
              <div>Aim <span class="text-sky-400">▮▮▮▮▮</span></div>
              <div>Time <span class="text-amber-400">▮▮▮▮</span></div>
            </div>
          </div>
        </div>

        <div class="wood-panel rounded-xl p-2.5 flex flex-col items-center text-center">
          <div class="font-extrabold text-xs text-white">${pucks.name}</div>
          <div class="text-[9px] font-black text-purple-300 mb-2">${pucks.rarity}</div>
          <div class="grid grid-cols-3 gap-1">
            ${Array(6).fill(0).map(() => `<span class="w-4 h-4 rounded-full border border-white inline-block" style="background:${pucks.p1Primary}"></span>`).join("")}
          </div>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div class="wood-panel rounded-xl p-2.5 flex flex-col items-center">
          <span class="text-[11px] font-extrabold text-amber-100 mb-1.5">Medals</span>
          <span class="text-2xl opacity-60">🏅</span>
        </div>
        <div class="wood-panel rounded-xl p-2.5 flex flex-col items-center">
          <span class="text-[11px] font-extrabold text-amber-100 mb-1.5">Album Tokens</span>
          <span class="text-2xl">🎃</span>
        </div>
      </div>

      <div class="wood-panel rounded-xl py-2 px-3 text-center font-extrabold text-xs text-amber-100">
        Total Winnings: <span class="text-amber-300">${typeof prof.totalWinnings === "number" ? formatShortCoins(prof.totalWinnings) : prof.totalWinnings}</span> 🪙
      </div>
      <div class="wood-panel rounded-xl py-2 px-3 text-center font-extrabold text-xs text-amber-100">
        Daily Streak: <span class="text-orange-400">${prof.dailyStreak}</span> 🔥
      </div>

      <div class="wood-panel rounded-xl p-3 text-[11px] font-bold text-amber-100/90 space-y-1">
        <div>Games Won: <span class="text-white">${prof.gamesWon} out of ${prof.gamesPlayed}</span></div>
        <div>Win Rate: <span class="text-emerald-300">${winRate}%</span></div>
        <div>Current Win Streak: <span class="text-amber-300">${prof.winStreak}</span></div>
        <div>Best Win Streak: <span class="text-amber-300">${prof.bestStreak}</span></div>
        <div>World Rank Record: <span class="text-sky-300">${prof.worldRank}</span></div>
        <div>Country Rank Record: <span class="text-sky-300">${prof.countryRank}</span></div>
      </div>
    </div>
  `;

  if (isSelf) {
    document.getElementById("btn-edit-name")?.addEventListener("click", () => {
      sfx.playClick();
      openModal(`
        <div class="space-y-3">
          <h3 class="font-game text-lg font-bold text-amber-300">Edit Profile</h3>
          <input id="edit-name-input" type="text" maxlength="16" value="${prof.name}" class="w-full px-3 py-2 rounded-xl bg-black/50 border border-amber-400/50 text-sm text-white" />
          <select id="edit-country-input" class="w-full px-3 py-2 rounded-xl bg-stone-900 border border-amber-400/50 text-xs text-white">
            ${Object.entries(COUNTRIES).map(([code, c]) => `<option value="${code}" ${code === prof.country ? "selected" : ""}>${c.flag} ${c.name}</option>`).join("")}
          </select>
          <button id="btn-save-profile-edit" type="button" class="w-full py-2 rounded-xl btn-gloss-green font-game font-bold text-sm">Save Changes</button>
        </div>
      `);
      document.getElementById("btn-save-profile-edit").addEventListener("click", () => {
        const newName = document.getElementById("edit-name-input").value.trim() || prof.name;
        const newCountry = document.getElementById("edit-country-input").value;
        updateMyProfile({ name: newName, country: newCountry });
        closeModal();
        renderProfileScreen(state.profile, true);
      });
    });

    document.getElementById("ptab-avatars")?.addEventListener("click", () => {
      sfx.playClick();
      document.getElementById("profile-tab-content").innerHTML = `
        <div class="grid grid-cols-3 gap-2.5">
          ${Object.entries(AVATARS).map(([key, a]) => `
            <button data-pick-avatar="${key}" type="button" class="wood-panel rounded-xl p-3 flex flex-col items-center ${prof.avatar === key ? "ring-2 ring-amber-300" : ""}">
              <span class="text-3xl mb-1">${a.emoji}</span>
              <span class="text-[10px] font-bold">${a.label}</span>
            </button>`).join("")}
        </div>`;
      document.querySelectorAll("[data-pick-avatar]").forEach((b) => {
        b.addEventListener("click", () => {
          sfx.playClick();
          updateMyProfile({ avatar: b.dataset.pickAvatar });
          renderProfileScreen(state.profile, true);
        });
      });
    });

    document.getElementById("ptab-frames")?.addEventListener("click", () => {
      sfx.playClick();
      document.getElementById("profile-tab-content").innerHTML = `
        <div class="grid grid-cols-2 gap-2.5">
          ${Object.entries(FRAMES).map(([key, f]) => `
            <button data-pick-frame="${key}" type="button" class="wood-panel rounded-xl p-3 flex flex-col items-center ${prof.frame === key ? "ring-2 ring-amber-300" : ""}">
              <div class="w-12 h-12 rounded-xl p-1 bg-gradient-to-b ${f.border} mb-1.5">
                <div class="w-full h-full rounded-lg bg-stone-900 flex items-center justify-center text-xl">${av.emoji}</div>
              </div>
              <span class="text-[11px] font-bold">${f.name}</span>
            </button>`).join("")}
        </div>`;
      document.querySelectorAll("[data-pick-frame]").forEach((b) => {
        b.addEventListener("click", () => {
          sfx.playClick();
          updateMyProfile({ frame: b.dataset.pickFrame });
          renderProfileScreen(state.profile, true);
        });
      });
    });

    document.getElementById("ptab-info")?.addEventListener("click", () => {
      sfx.playClick();
      renderProfileScreen(state.profile, true);
    });
  }
}

const ftabChallenge = document.getElementById("ftab-challenge");
const ftabSearch = document.getElementById("ftab-search");
const ftabInbox = document.getElementById("ftab-inbox");
const searchInput = document.getElementById("friend-search-input");

function setFriendsTabStyle(active) {
  ftabChallenge.className = `py-1.5 rounded-lg ${active === "challenge" ? "bg-amber-500 text-stone-950" : "text-amber-200"}`;
  ftabSearch.className = `py-1.5 rounded-lg ${active === "search" ? "bg-amber-500 text-stone-950" : "text-amber-200"}`;
  ftabInbox.className = `py-1.5 rounded-lg relative ${active === "inbox" ? "bg-amber-500 text-stone-950" : "text-amber-200"}`;
  document.getElementById("friends-search-bar").classList.toggle("hidden", active === "inbox");
}

ftabChallenge.addEventListener("click", () => {
  sfx.playClick();
  state.friendsTab = "challenge";
  renderFriendsScreen();
});

ftabSearch.addEventListener("click", () => {
  sfx.playClick();
  state.friendsTab = "search";
  renderFriendsScreen();
});

ftabInbox.addEventListener("click", () => {
  sfx.playClick();
  state.friendsTab = "inbox";
  renderFriendsScreen();
});

searchInput.addEventListener("input", (e) => {
  state.searchQuery = e.target.value.trim().toLowerCase();
  renderFriendsScreen();
});

document.getElementById("btn-friends-back").addEventListener("click", () => {
  sfx.playClick();
  showScreen("lobby");
});

function renderFriendsScreen() {
  setFriendsTabStyle(state.friendsTab);
  const container = document.getElementById("friends-list-container");
  const myUid = state.user?.uid;

  if (state.friendsTab === "inbox") {
    if (!state.incomingInvites.length) {
      container.innerHTML = `<div class="wood-panel rounded-xl p-6 text-center text-xs text-amber-200/80">No pending match invites right now.</div>`;
      return;
    }
    container.innerHTML = state.incomingInvites.map((inv) => {
      const av = AVATARS[inv.fromAvatar]?.emoji || "🏴‍☠️";
      return `
        <div class="wood-panel rounded-xl p-3 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-11 h-11 rounded-xl bg-stone-900 border-2 border-amber-400 flex items-center justify-center text-2xl">${av}</div>
            <div>
              <div class="font-extrabold text-sm text-white">${inv.fromName}</div>
              <div class="text-[10px] text-emerald-300 font-bold uppercase">Invited you • ${inv.mode}</div>
            </div>
          </div>
          <div class="flex gap-1.5">
            <button data-inv-accept="${inv.id}" type="button" class="px-3 py-1.5 rounded-xl btn-gloss-green font-game font-bold text-xs">Accept</button>
            <button data-inv-decline="${inv.id}" type="button" class="px-2.5 py-1.5 rounded-xl bg-red-800 border border-red-400 font-bold text-xs">✕</button>
          </div>
        </div>`;
    }).join("");

    container.querySelectorAll("[data-inv-accept]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inv = state.incomingInvites.find((x) => x.id === btn.dataset.invAccept);
        if (inv) showInvitePopup(inv);
      });
    });

    container.querySelectorAll("[data-inv-decline]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        sfx.playClick();
        await declineGameInvite(myUid, btn.dataset.invDecline);
      });
    });
    return;
  }

  const realUsers = Object.values(state.allUsers || {}).filter((u) => u && u.uid && u.uid !== myUid);
  const combined = [...realUsers, ...BOT_PROFILES];
  const uniquePlayers = Array.from(new Map(combined.map((p) => [p.uid, p])).values());

  const filtered = uniquePlayers.filter((p) => {
    const isAdded = Boolean(state.myFriendsIds && state.myFriendsIds[p.uid]);
    if (state.friendsTab === "challenge" && !state.searchQuery) {
      return isAdded || p.isBot;
    }
    if (!state.searchQuery) return true;
    return (
      (p.name || "").toLowerCase().includes(state.searchQuery) ||
      (p.playerId || "").toLowerCase().includes(state.searchQuery)
    );
  });

  if (!filtered.length) {
    container.innerHTML = `<div class="wood-panel rounded-xl p-5 text-center text-xs text-amber-200/80">No players found. Open "Search & Add" to find online players!</div>`;
    return;
  }

  container.innerHTML = filtered.map((f) => {
    const av = AVATARS[f.avatar] || AVATARS.ace;
    const fr = FRAMES[f.frame] || FRAMES.gold;
    const isAdded = Boolean(state.myFriendsIds && state.myFriendsIds[f.uid]);

    return `
      <div class="wood-panel rounded-xl p-2.5 flex items-center justify-between gap-2">
        <button data-inspect-player="${f.uid}" type="button" class="flex items-center gap-2.5 text-left flex-1 min-w-0">
          <div class="w-11 h-11 rounded-xl p-0.5 bg-gradient-to-b ${fr.border} shrink-0 relative">
            <div class="w-full h-full rounded-[10px] bg-stone-900 flex items-center justify-center text-xl">${av.emoji}</div>
            <span class="absolute -bottom-1 -right-1 px-1 rounded bg-sky-600 text-[9px] font-black">${f.level || 20}</span>
          </div>
          <div class="min-w-0">
            <div class="font-extrabold text-sm text-white truncate">${f.name}</div>
            <div class="text-[9px] text-amber-200/70 truncate">ID: ${f.playerId || f.uid.slice(0, 8)}</div>
            <div class="text-[10px] font-bold ${f.online !== false ? "text-emerald-300" : "text-amber-200/60"}">
              ${f.online !== false ? "● Online" : "○ Offline"} ${f.isBot ? "• AI" : "• Live"}
            </div>
          </div>
        </button>

        <div class="flex items-center gap-1.5 shrink-0">
          ${
            !isAdded && !f.isBot
              ? `<button data-add-friend="${f.uid}" type="button" class="px-2.5 py-2 rounded-xl bg-sky-600 border border-sky-300 font-extrabold text-[10px] active:scale-95">+ Add</button>`
              : ""
          }
          <button data-challenge-player="${f.uid}" type="button" class="px-3 py-2 rounded-xl btn-gloss-green font-game font-bold text-xs active:scale-95">
            Challenge
          </button>
        </div>
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-inspect-player]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sfx.playClick();
      const player = uniquePlayers.find((x) => x.uid === btn.dataset.inspectPlayer);
      if (player) openFriendProfilePopup(player);
    });
  });

  container.querySelectorAll("[data-add-friend]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      sfx.playClick();
      await addFriendRelation(myUid, btn.dataset.addFriend);
      renderFriendsScreen();
    });
  });

  container.querySelectorAll("[data-challenge-player]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const player = uniquePlayers.find((x) => x.uid === btn.dataset.challengePlayer);
      if (player) initiatePlayerChallenge(player);
    });
  });
}

function openFriendProfilePopup(friend) {
  const av = AVATARS[friend.avatar] || AVATARS.trophy;
  const fr = FRAMES[friend.frame] || FRAMES.mythic;
  const country = COUNTRIES[friend.country] || COUNTRIES.IN;
  const striker = STRIKERS.find((s) => s.id === friend.striker) || STRIKERS[1];
  const pucks = PUCKS_CATALOG.find((p) => p.id === friend.pucks) || PUCKS_CATALOG[1];

  openModal(`
    <div class="space-y-2.5">
      <div class="flex items-center gap-3">
        <div class="w-16 h-16 rounded-2xl p-0.5 bg-gradient-to-b ${fr.border} shrink-0">
          <div class="w-full h-full rounded-[14px] bg-stone-900 flex items-center justify-center text-3xl">${av.emoji}</div>
        </div>
        <div>
          <div class="flex items-center gap-1.5">
            <span class="text-base">${country.flag}</span>
            <span class="font-extrabold text-base text-white">${friend.name}</span>
          </div>
          <div class="text-[10px] text-amber-200/80">ID: ${friend.playerId || friend.uid}</div>
          <div class="text-xs font-extrabold text-amber-300">Rank: ${friend.rank || "Guru"} • ⭐${friend.level || 23}</div>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div class="pill-dark rounded-xl p-2 text-center">
          <div class="text-xs font-extrabold">${striker.name}</div>
          <div class="text-[9px] font-black text-amber-400 mb-1">${striker.rarity}</div>
          <div class="w-10 h-10 rounded-full border-4 mx-auto" style="background:${striker.color}; border-color:${striker.ring}"></div>
        </div>
        <div class="pill-dark rounded-xl p-2 text-center">
          <div class="text-xs font-extrabold">${pucks.name}</div>
          <div class="text-[9px] font-black text-sky-300 mb-1">${pucks.rarity}</div>
          <div class="w-10 h-10 rounded-full border-2 border-white mx-auto" style="background:${pucks.p1Primary}"></div>
        </div>
      </div>

      <button id="btn-popup-invite" type="button" class="w-full py-2 rounded-xl btn-gloss-green font-game font-bold text-xs">
        Send Multiplayer Invite
      </button>
    </div>
  `);

  document.getElementById("btn-popup-invite").addEventListener("click", () => {
    closeModal();
    initiatePlayerChallenge(friend);
  });
}

// Private Rooms
document.getElementById("btn-create-room").addEventListener("click", async () => {
  sfx.playClick();
  const stage = state.selectedStage || STAGES[0];
  const mode = state.selectedMode || "disc";
  const { code } = await createPrivateRoomCode(state.profile, mode, stage);

  openModal(`
    <div class="text-center space-y-3 py-2">
      <h3 class="font-game text-xl font-bold text-amber-300">Private Room Created</h3>
      <p class="text-xs text-amber-100/80">Share this 6-digit Room Code with your friend:</p>
      <div class="py-2.5 px-4 rounded-xl bg-black/60 border-2 border-amber-400 font-game text-3xl font-black tracking-widest text-emerald-300">
        ${code}
      </div>
      <div class="text-[11px] text-amber-200 animate-pulse">Waiting for friend to join...</div>
      <button id="btn-start-private-now" type="button" class="w-full py-2 rounded-xl btn-gloss-green font-game font-bold text-xs">Play vs AI Now</button>
    </div>
  `);

  const sub = subscribeToRoom(code, (data) => {
    if (data.status === "playing" && data.p2Uid) {
      sub.unsubscribe();
      closeModal();
      launchMatch({
        roomId: code,
        isBot: false,
        role: "p1",
        opponent: {
          uid: data.p2Uid,
          name: data.p2Name || "Friend",
          avatar: data.p2Avatar || "ace",
          frame: data.p2Frame || "gold"
        },
        stage,
        mode
      });
    }
  });

  document.getElementById("btn-start-private-now").addEventListener("click", () => {
    sub.unsubscribe();
    closeModal();
    launchMatch({
      roomId: code,
      isBot: true,
      role: "p1",
      opponent: BOT_PROFILES[0],
      stage,
      mode
    });
  });
});

document.getElementById("btn-join-room").addEventListener("click", () => {
  sfx.playClick();
  openModal(`
    <div class="text-center space-y-3 py-2">
      <h3 class="font-game text-xl font-bold text-amber-300">Join Private Room</h3>
      <input id="join-room-code" type="text" maxlength="6" placeholder="Enter 6-digit code" class="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-amber-400 text-center font-game text-xl tracking-widest text-white" />
      <button id="btn-confirm-join" type="button" class="w-full py-2.5 rounded-xl btn-gloss-gold font-game font-bold text-stone-950">Join Match</button>
    </div>
  `);

  document.getElementById("btn-confirm-join").addEventListener("click", async () => {
    const code = document.getElementById("join-room-code").value.trim();
    if (!code) return;
    const roomData = await joinPrivateRoomCode(code, state.profile);
    closeModal();
    if (roomData) {
      launchMatch({
        roomId: code,
        isBot: false,
        role: "p2",
        opponent: {
          uid: roomData.p1Uid,
          name: roomData.p1Name || "Host",
          avatar: roomData.p1Avatar || "pirate",
          frame: roomData.p1Frame || "gold"
        },
        stage: STAGES.find((s) => s.id === roomData.stageId) || STAGES[0],
        mode: roomData.mode || "disc"
      });
    } else {
      launchMatch({
        roomId: code,
        isBot: true,
        role: "p1",
        opponent: BOT_PROFILES[1],
        stage: STAGES[0],
        mode: "disc"
      });
    }
  });
});

// ==================== GAMEPLAY & TURN SYNCHRONIZATION ====================
function launchMatch({ roomId, isBot, role = "p1", opponent, stage, mode }) {
  if (state.roomSub) {
    state.roomSub.unsubscribe();
    state.roomSub = null;
  }

  showScreen("game");
  resizeCanvas();

  const p1Style = PUCKS_CATALOG.find((pk) => pk.id === state.profile.pucks) || PUCKS_CATALOG[0];
  const strikerStyle = STRIKERS.find((s) => s.id === state.profile.striker) || STRIKERS[0];
  const rack = buildInitialRack(mode, stage);

  const oppFrameObj = FRAMES[opponent.frame] || FRAMES.gold;

  state.match = {
    roomId,
    isBot,
    role,
    opponent,
    stage,
    mode,
    p1Style,
    strikerStyle,
    discs: rack.discs,
    striker: { x: 300, y: BASELINE_Y_BOTTOM, vx: 0, vy: 0, r: STRIKER_R },
    turn: "p1",
    phase: "aim",
    isDraggingStriker: false,
    isAiming: false,
    aimAngle: -Math.PI / 2,
    aimPower: 0,
    p1Score: 0,
    p2Score: 0,
    turnPottedOwn: false,
    turnPottedOpponent: false,
    turnPottedQueen: false,
    strikerFouledThisTurn: false,
    queenPendingCoverBy: null,
    lastShotTs: 0,
    lastResolvedTs: 0,
    lastChatTs: 0,
    settledOnce: false
  };

  document.getElementById("hud-p1-avatar").textContent = AVATARS[state.profile.avatar]?.emoji || "🏴‍☠️";
  document.getElementById("hud-p1-name").textContent = state.profile.name;
  document.getElementById("hud-p2-avatar").textContent = AVATARS[opponent.avatar]?.emoji || "🔥";
  document.getElementById("hud-p2-frame").className = `w-12 h-12 rounded-xl p-0.5 bg-gradient-to-b ${oppFrameObj.border} shadow-lg relative`;
  document.getElementById("hud-p2-name").textContent = opponent.name;
  document.getElementById("hud-pot-coins").textContent = formatNumber(stage.reward);
  document.getElementById("hud-room-badge").textContent = `${stage.name} ${stage.sub.toUpperCase()} • ${role.toUpperCase()}`;
  document.getElementById("hud-p1-puck-icon").style.background = p1Style.p1Primary;
  document.getElementById("hud-rule-banner").textContent =
    mode === "freestyle" ? "Score 160 points to win the match!" : "Pot all your pucks to win the match";

  resetStrikerForTurn("p1");

  if (!isBot && roomId) {
    state.roomSub = subscribeToRoom(roomId, (remote) => {
      const m = state.match;
      if (!m || m.phase === "gameover") return;

      if (remote.opponentName && m.opponent.name === "Opponent") {
        m.opponent.name = remote.opponentName;
        document.getElementById("hud-p2-name").textContent = remote.opponentName;
      }

      if (remote.winnerRole && m.phase !== "gameover") {
        finishMatch(remote.winnerRole === m.role, false);
        return;
      }

      // Remote shot animation for non-shooter
      if (remote.shot && remote.shot.by !== m.role && remote.shot.ts > m.lastShotTs) {
        m.lastShotTs = remote.shot.ts;
        m.settledOnce = false;
        m.striker.x = remote.shot.sx;
        m.striker.y = remote.shot.sy;
        m.striker.vx = remote.shot.svx;
        m.striker.vy = remote.shot.svy;
        m.phase = "moving";
        sfx.playCollision(0.9);
      }

      // Remote resolved state when not moving locally
      if (!remote.shot && remote.ts && remote.ts > m.lastResolvedTs && m.phase !== "moving") {
        m.lastResolvedTs = remote.ts;
        if (Array.isArray(remote.discs)) m.discs = remote.discs;
        if (typeof remote.p1Score === "number") m.p1Score = remote.p1Score;
        if (typeof remote.p2Score === "number") m.p2Score = remote.p2Score;
        if (remote.turn) {
          resetStrikerForTurn(remote.turn);
        } else {
          updateGameHUD();
        }
      } else if (!remote.shot && typeof remote.strikerX === "number" && m.phase === "aim" && m.turn !== m.role) {
        m.striker.x = remote.strikerX;
        updateSliderThumbFromStriker();
      }

      if (remote.chat && remote.chat.by !== m.role && remote.chat.ts > m.lastChatTs) {
        m.lastChatTs = remote.chat.ts;
        const b2 = document.getElementById("chat-bubble-p2");
        b2.textContent = remote.chat.text;
        b2.classList.remove("hidden");
        setTimeout(() => b2.classList.add("hidden"), 2500);
      }
    });
  }

  if (animFrameId) cancelAnimationFrame(animFrameId);
  gameLoop();
}

function updateGameHUD() {
  const m = state.match;
  if (!m) return;
  const myScore = m.role === "p1" ? m.p1Score : m.p2Score;
  const oppScore = m.role === "p1" ? m.p2Score : m.p1Score;

  document.getElementById("hud-p1-score").textContent = myScore;
  document.getElementById("hud-p2-score").textContent = oppScore;

  const p1Dot = document.getElementById("hud-p1-turn-dot");
  const p2Dot = document.getElementById("hud-p2-turn-dot");
  const turnBanner = document.getElementById("hud-turn-banner");
  const isMyTurn = m.turn === m.role;

  if (isMyTurn) {
    p1Dot.classList.remove("hidden");
    p2Dot.classList.add("hidden");
    turnBanner.textContent = "It's your turn — Drag & pull to shoot";
  } else {
    p1Dot.classList.add("hidden");
    p2Dot.classList.remove("hidden");
    turnBanner.textContent = `${m.opponent.name}'s turn...`;
  }
}

function resetStrikerForTurn(who) {
  const m = state.match;
  m.turn = who;
  m.phase = "aim";
  m.isAiming = false;
  m.isDraggingStriker = false;
  m.aimPower = 0;
  m.turnPottedOwn = false;
  m.turnPottedOpponent = false;
  m.turnPottedQueen = false;
  m.strikerFouledThisTurn = false;
  m.settledOnce = false;

  const targetY = who === "p1" ? BASELINE_Y_BOTTOM : BASELINE_Y_TOP;
  let candidateX = 300;
  for (let offset = 0; offset <= 150; offset += 16) {
    const tries = [300 + offset, 300 - offset];
    const valid = tries.find(
      (tx) =>
        tx >= BASELINE_X_MIN &&
        tx <= BASELINE_X_MAX &&
        !m.discs.some((d) => !d.pocketed && Math.hypot(d.x - tx, d.y - targetY) < d.r + STRIKER_R + 4)
    );
    if (valid !== undefined) {
      candidateX = valid;
      break;
    }
  }

  m.striker.x = candidateX;
  m.striker.y = targetY;
  m.striker.vx = 0;
  m.striker.vy = 0;
  updateSliderThumbFromStriker();
  updateGameHUD();

  if (who === "p2" && m.isBot) {
    setTimeout(() => executeBotShot(), 950);
  }
}

function executeBotShot() {
  const m = state.match;
  if (!m || m.phase !== "aim" || m.turn !== "p2") return;

  const targets = m.discs.filter((d) => !d.pocketed && (d.type === "p2" || d.type === "queen"));
  const target = targets[Math.floor(Math.random() * targets.length)] || m.discs.find((d) => !d.pocketed);
  if (!target) return;

  const desiredX = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, target.x + (Math.random() * 80 - 40)));
  m.striker.x = desiredX;
  updateSliderThumbFromStriker();

  const dx = target.x - m.striker.x;
  const dy = target.y - m.striker.y;
  const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.08;
  const speed = 34 + Math.random() * 12;

  m.striker.vx = Math.cos(angle) * speed;
  m.striker.vy = Math.sin(angle) * speed;
  m.phase = "moving";
  sfx.playCollision(0.95);
}

const sliderTrack = document.getElementById("striker-slider-track");
const sliderThumb = document.getElementById("striker-slider-thumb");

function updateSliderThumbFromStriker() {
  if (!state.match) return;
  const localSt = toLocalCoord(state.match.striker.x, state.match.striker.y, state.match.role);
  const ratio = (localSt.x - BASELINE_X_MIN) / (BASELINE_X_MAX - BASELINE_X_MIN);
  const clamped = Math.max(0, Math.min(1, ratio));
  sliderThumb.style.left = `calc(${clamped * 100}% - 14px)`;
}

let slidingBar = false;
function handleSliderMove(clientX) {
  const m = state.match;
  if (!m || m.phase !== "aim" || m.turn !== m.role) return;
  const rect = sliderTrack.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const localX = BASELINE_X_MIN + ratio * (BASELINE_X_MAX - BASELINE_X_MIN);
  const logical = toLogicalCoord(localX, BASELINE_Y_BOTTOM, m.role);

  const blocked = m.discs.some((d) => !d.pocketed && Math.hypot(d.x - logical.x, d.y - logical.y) < d.r + STRIKER_R);
  if (!blocked) {
    m.striker.x = logical.x;
    updateSliderThumbFromStriker();
    if (!m.isBot) writeRoomUpdate(m.roomId, { strikerX: m.striker.x, shot: null });
  }
}

sliderTrack.addEventListener("pointerdown", (e) => {
  slidingBar = true;
  handleSliderMove(e.clientX);
});
window.addEventListener("pointermove", (e) => {
  if (slidingBar) handleSliderMove(e.clientX);
});
window.addEventListener("pointerup", () => {
  slidingBar = false;
});

function clientToLocalBoard(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const lx = ((clientX - rect.left) / rect.width) * BOARD_SIZE;
  const ly = ((clientY - rect.top) / rect.height) * BOARD_SIZE;
  return { lx, ly };
}

canvas.addEventListener("pointerdown", (e) => {
  const m = state.match;
  if (!m || m.phase !== "aim" || m.turn !== m.role) return;
  sfx.init();
  const { lx, ly } = clientToLocalBoard(e.clientX, e.clientY);
  const localSt = toLocalCoord(m.striker.x, m.striker.y, m.role);
  const dist = Math.hypot(lx - localSt.x, ly - localSt.y);

  if (dist <= STRIKER_R * 2.3) {
    m.isAiming = true;
    m.aimPower = 0;
    canvas.setPointerCapture(e.pointerId);
  } else if (Math.abs(ly - BASELINE_Y_BOTTOM) < 42 && lx >= BASELINE_X_MIN - 20 && lx <= BASELINE_X_MAX + 20) {
    m.isDraggingStriker = true;
    const clampedX = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, lx));
    const logical = toLogicalCoord(clampedX, BASELINE_Y_BOTTOM, m.role);
    const blocked = m.discs.some((d) => !d.pocketed && Math.hypot(d.x - logical.x, d.y - logical.y) < d.r + STRIKER_R);
    if (!blocked) {
      m.striker.x = logical.x;
      updateSliderThumbFromStriker();
      if (!m.isBot) writeRoomUpdate(m.roomId, { strikerX: m.striker.x, shot: null });
    }
    canvas.setPointerCapture(e.pointerId);
  }
});

canvas.addEventListener("pointermove", (e) => {
  const m = state.match;
  if (!m || m.phase !== "aim" || m.turn !== m.role) return;
  const { lx, ly } = clientToLocalBoard(e.clientX, e.clientY);
  const localSt = toLocalCoord(m.striker.x, m.striker.y, m.role);

  if (m.isDraggingStriker) {
    const clampedX = Math.max(BASELINE_X_MIN, Math.min(BASELINE_X_MAX, lx));
    const logical = toLogicalCoord(clampedX, BASELINE_Y_BOTTOM, m.role);
    const blocked = m.discs.some((d) => !d.pocketed && Math.hypot(d.x - logical.x, d.y - logical.y) < d.r + STRIKER_R);
    if (!blocked) {
      m.striker.x = logical.x;
      updateSliderThumbFromStriker();
    }
  } else if (m.isAiming) {
    const dx = localSt.x - lx;
    const dy = localSt.y - ly;
    const pullDist = Math.hypot(dx, dy);
    m.aimAngle = Math.atan2(dy, dx);
    m.aimPower = Math.min(1, Math.max(0, (pullDist - 12) / 135));
  }
});

canvas.addEventListener("pointerup", () => {
  const m = state.match;
  if (!m || m.phase !== "aim" || m.turn !== m.role) return;

  if (m.isDraggingStriker) {
    m.isDraggingStriker = false;
    if (!m.isBot) writeRoomUpdate(m.roomId, { strikerX: m.striker.x, shot: null });
  } else if (m.isAiming) {
    m.isAiming = false;
    if (m.aimPower > 0.08) {
      const forceBonus = 38 + (m.strikerStyle?.force || 8) * 2.1;
      const speed = m.aimPower * forceBonus;
      let lvx = Math.cos(m.aimAngle) * speed;
      let lvy = Math.sin(m.aimAngle) * speed;

      if (m.role === "p2") {
        lvx = -lvx;
        lvy = -lvy;
      }

      m.striker.vx = lvx;
      m.striker.vy = lvy;
      m.phase = "moving";
      m.settledOnce = false;
      const shotTs = Date.now();
      m.lastShotTs = shotTs;
      sfx.playCollision(Math.min(1, m.aimPower + 0.25));

      if (!m.isBot) {
        writeRoomUpdate(m.roomId, {
          shot: {
            sx: m.striker.x,
            sy: m.striker.y,
            svx: m.striker.vx,
            svy: m.striker.vy,
            by: m.role,
            ts: shotTs
          }
        });
      }
    }
    m.aimPower = 0;
  }
});

function handleShotSettled() {
  const m = state.match;
  if (!m || m.settledOnce) return;
  m.settledOnce = true;

  // Authoritative resolution by active shooter or bot
  const isAuthoritative = m.isBot || m.turn === m.role;
  if (!isAuthoritative) {
    m.phase = "aim";
    updateGameHUD();
    return;
  }

  const outcome = resolveShotOutcome(m);
  const resolvedTs = Date.now();
  m.lastResolvedTs = resolvedTs;

  if (outcome.winnerRole) {
    if (!m.isBot) {
      writeRoomUpdate(m.roomId, {
        discs: outcome.discs,
        p1Score: outcome.p1Score,
        p2Score: outcome.p2Score,
        shot: null,
        winnerRole: outcome.winnerRole,
        ts: resolvedTs
      });
    }
    finishMatch(outcome.winnerRole === m.role, true);
    return;
  }

  resetStrikerForTurn(outcome.nextTurn);

  if (!m.isBot) {
    writeRoomUpdate(m.roomId, {
      discs: outcome.discs,
      p1Score: outcome.p1Score,
      p2Score: outcome.p2Score,
      turn: outcome.nextTurn,
      strikerX: m.striker.x,
      shot: null,
      lastResolvedBy: m.role,
      ts: resolvedTs
    });
  }
}

function finishMatch(playerWon, shouldSettleStats = true) {
  const m = state.match;
  if (!m || m.phase === "gameover") return;
  m.phase = "gameover";
  sfx.playWin(playerWon);

  const prize = playerWon ? m.stage.reward : 0;
  const xpGain = playerWon ? m.stage.xp : 10;

  if (shouldSettleStats && state.profile) {
    const newPlayed = (state.profile.gamesPlayed || 0) + 1;
    const newWon = (state.profile.gamesWon || 0) + (playerWon ? 1 : 0);
    const newStreak = playerWon ? (state.profile.winStreak || 0) + 1 : 0;
    const newBest = Math.max(state.profile.bestStreak || 0, newStreak);

    updateMyProfile({
      coins: state.profile.coins + prize,
      xp: (state.profile.xp || 0) + xpGain,
      gamesPlayed: newPlayed,
      gamesWon: newWon,
      winStreak: newStreak,
      bestStreak: newBest,
      totalWinnings: (Number(state.profile.totalWinnings) || 0) + prize
    });
  }

  openModal(`
    <div class="text-center py-3 space-y-3">
      <div class="text-5xl">${playerWon ? "🏆" : "💔"}</div>
      <h3 class="font-game text-2xl font-black ${playerWon ? "text-amber-300" : "text-rose-400"} text-stroke-dark">
        ${playerWon ? "VICTORY!" : "MATCH LOST"}
      </h3>
      <p class="text-xs text-amber-100/90">
        ${playerWon ? `You defeated ${m.opponent.name}!` : `${m.opponent.name} won this round.`}
      </p>
      <div class="flex justify-center gap-3">
        <div class="pill-dark px-3.5 py-2 rounded-xl font-extrabold text-amber-300 text-sm">
          🪙 ${playerWon ? "+" + formatNumber(prize) : "0"}
        </div>
        <div class="pill-dark px-3.5 py-2 rounded-xl font-extrabold text-sky-300 text-sm">
          ⭐ +${xpGain} XP
        </div>
      </div>
      <button id="btn-match-done" type="button" class="w-full py-2.5 rounded-xl btn-gloss-green font-game font-bold text-base">
        Back to Lobby
      </button>
    </div>
  `);

  document.getElementById("btn-match-done").addEventListener("click", () => {
    closeModal();
    if (state.roomSub) {
      state.roomSub.unsubscribe();
      state.roomSub = null;
    }
    state.match = null;
    showScreen("lobby");
  });
}

function gameLoop() {
  if (state.match && state.match.phase === "moving") {
    const res = stepMatchPhysics(state.match, sfx);
    if (res.settled) {
      handleShotSettled();
    }
  }
  drawCarromBoard(ctx, canvas, state.match);
  animFrameId = requestAnimationFrame(gameLoop);
}

// ==================== IN-GAME CHAT & MENU ====================
const chatDrawer = document.getElementById("quick-chat-drawer");
document.getElementById("btn-quick-chat").addEventListener("click", () => {
  sfx.playClick();
  chatDrawer.classList.toggle("hidden");
});

document.querySelectorAll(".chat-preset").forEach((btn) => {
  btn.addEventListener("click", () => {
    sfx.playClick();
    chatDrawer.classList.add("hidden");
    const b1 = document.getElementById("chat-bubble-p1");
    b1.textContent = btn.textContent;
    b1.classList.remove("hidden");
    setTimeout(() => b1.classList.add("hidden"), 2500);

    if (state.match && !state.match.isBot) {
      writeRoomUpdate(state.match.roomId, {
        chat: { text: btn.textContent, by: state.match.role, ts: Date.now() }
      });
    } else if (state.match?.isBot) {
      setTimeout(() => {
        const b2 = document.getElementById("chat-bubble-p2");
        b2.textContent = "🔥 Let's go!";
        b2.classList.remove("hidden");
        setTimeout(() => b2.classList.add("hidden"), 2200);
      }, 900);
    }
  });
});

document.getElementById("btn-game-menu").addEventListener("click", () => {
  sfx.playClick();
  openModal(`
    <div class="text-center space-y-3 py-2">
      <h3 class="font-game text-xl font-bold text-amber-300">Match Menu</h3>
      <button id="btn-resume-match" type="button" class="w-full py-2.5 rounded-xl btn-gloss-green font-game font-bold text-sm">Resume Match</button>
      <button id="btn-leave-match" type="button" class="w-full py-2.5 rounded-xl bg-red-700 border border-red-400 font-game font-bold text-sm">Forfeit & Leave</button>
    </div>
  `);
  document.getElementById("btn-resume-match").addEventListener("click", closeModal);
  document.getElementById("btn-leave-match").addEventListener("click", () => {
    closeModal();
    if (animFrameId) cancelAnimationFrame(animFrameId);
    if (state.roomSub) {
      state.roomSub.unsubscribe();
      state.roomSub = null;
    }
    state.match = null;
    showScreen("lobby");
  });
});
