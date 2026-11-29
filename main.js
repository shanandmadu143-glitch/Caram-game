// main.js
import { db, ref, get, update, onValue, off } from "./firebase.js";
import { AuthService, buildDefaultAvatarSvg } from "./auth.js";
import { MatchmakingService } from "./matchmaking.js";
import {
  BOARD_CONFIG,
  createInitialDiscs,
  findValidStrikerX,
  stepPhysicsFrame,
  resolveTurnOutcome
} from "./physics.js";
import { BoardRenderer } from "./renderer.js";
import { ARENAS, UI, SFX, escapeHtml, formatSpacedNumber } from "./ui.js";

function toFiniteNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRoomDiscs(rawDiscs, mode = "Disc Pool", puckCount = 6) {
  const list = Array.isArray(rawDiscs)
    ? rawDiscs
    : rawDiscs && typeof rawDiscs === "object"
      ? Object.values(rawDiscs)
      : [];

  const normalized = list
    .filter((d) => d && typeof d === "object" && d.owner)
    .map((d, idx) => ({
      id: String(d.id || `disc_${idx}`),
      owner: String(d.owner),
      x: toFiniteNumber(d.x, BOARD_CONFIG.size / 2),
      y: toFiniteNumber(d.y, BOARD_CONFIG.size / 2),
      vx: 0,
      vy: 0,
      spin: toFiniteNumber(d.spin, 0),
      r: toFiniteNumber(d.r, BOARD_CONFIG.puckRadius),
      active: d.active !== false
    }));

  if (normalized.length > 0) return normalized;
  return createInitialDiscs(mode, puckCount);
}

class CarromApp {
  constructor() {
    this.currentTab = "lobby";
    this.selectedMode = "Disc Pool";
    this.invites = [];
    this.seenInviteIds = new Set();

    this.m = null;
    this.animId = null;
    this.cleanupMatchListeners = [];
    this.splashDismissed = false;
    this.challengeWatchRef = null;
    this.challengeWatchCb = null;
    this.privateWatchRef = null;
    this.privateWatchCb = null;
    this.subscribedInvitesUid = null;
  }

  clearChallengeWatcher() {
    if (this.challengeWatchRef && this.challengeWatchCb) {
      off(this.challengeWatchRef, "value", this.challengeWatchCb);
    }
    this.challengeWatchRef = null;
    this.challengeWatchCb = null;

    if (this.privateWatchRef && this.privateWatchCb) {
      off(this.privateWatchRef, "value", this.privateWatchCb);
    }
    this.privateWatchRef = null;
    this.privateWatchCb = null;
  }

  hideSplashAndRoute(user, profile) {
    if (!this.splashDismissed) {
      this.splashDismissed = true;
      const splash = document.getElementById("screen-splash");
      if (splash) {
        splash.style.opacity = "0";
        setTimeout(() => splash.classList.add("hidden"), 300);
      }
    }

    const effectiveProfile = profile || (user ? AuthService.buildFallbackProfile(user) : null);
    if (user && effectiveProfile) {
      AuthService.profile = effectiveProfile;
      this.showChrome(true);
      UI.updateTopbar(effectiveProfile);
      this.navigate(this.currentTab || "lobby");
    } else {
      this.showChrome(false);
      this.showAuthView();
    }
  }

  async init() {
    this.bindGlobalNav();

    AuthService.onChange((u, p) => {
      if (u && p) {
        UI.updateTopbar(p);
        if (this.subscribedInvitesUid !== p.uid) {
          this.subscribedInvitesUid = p.uid;
          try {
            MatchmakingService.subscribeInvites(p.uid, (list) => {
              this.invites = Array.isArray(list) ? list : [];
              this.updateInviteBadges();

              const freshInvite = this.invites.find(
                (inv) => inv && inv.inviteId && !this.seenInviteIds.has(inv.inviteId)
              );
              if (freshInvite && !this.m) {
                this.seenInviteIds.add(freshInvite.inviteId);
                SFX.play("pocket");
                UI.showChallengeNotification(freshInvite, {
                  onAccept: (inv) => this.handleAcceptInvite(inv),
                  onDecline: async (inv) => {
                    await MatchmakingService.declineFriendInvite(p.uid, inv.inviteId, inv.roomId);
                    UI.showToast("Challenge declined.");
                    if (this.currentTab === "friends") this.navigate("friends");
                  },
                  onViewAll: () => this.navigate("friends")
                });
              }
            });
          } catch (_) {}
        }

        if (this.splashDismissed && !this.m) {
          const authWrapper = document.getElementById("auth-screen-root");
          if (authWrapper) {
            this.showChrome(true);
            this.navigate(this.currentTab || "lobby");
          }
        }
      } else if (!u) {
        this.subscribedInvitesUid = null;
        this.seenInviteIds.clear();
        UI.hideChallengeNotification();
        MatchmakingService.detachInvitesListener();
      }
    });

    const hardTimeout = setTimeout(() => {
      this.hideSplashAndRoute(AuthService.user, AuthService.profile);
    }, 3000);

    try {
      const { user, profile } = await AuthService.init();
      clearTimeout(hardTimeout);
      this.hideSplashAndRoute(user, profile);
    } catch (_) {
      clearTimeout(hardTimeout);
      this.hideSplashAndRoute(AuthService.user, AuthService.profile);
    }
  }

  showChrome(visible) {
    document.getElementById("global-topbar")?.classList.toggle("hidden", !visible);
    document.getElementById("global-bottombar")?.classList.toggle("hidden", !visible);
  }

  updateInviteBadges() {
    const count = this.invites.length;
    const dot = document.getElementById("topbar-invite-dot");
    const badge = document.getElementById("friends-badge-count");
    if (dot) dot.classList.toggle("hidden", count === 0);
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle("hidden", count === 0);
    }
  }

  bindGlobalNav() {
    document.querySelectorAll("#global-bottombar .nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.navigate(btn.dataset.tab);
      });
    });

    document.getElementById("btn-nav-profile")?.addEventListener("click", () => this.navigate("profile"));
    document.getElementById("btn-open-inbox")?.addEventListener("click", () => this.navigate("friends"));
    document.getElementById("btn-topbar-add-coins")?.addEventListener("click", () => this.navigate("shop"));
    document.getElementById("btn-topbar-add-gems")?.addEventListener("click", () => this.navigate("shop"));

    document.getElementById("btn-open-settings")?.addEventListener("click", () => {
      UI.openModalHtml(`
        <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-5 text-white space-y-3 shadow-2xl">
          <h3 class="text-lg font-black text-amber-300 text-center">Settings</h3>
          <div class="flex items-center justify-between bg-black/35 px-3.5 py-2.5 rounded-xl border border-amber-400/25">
            <span class="text-xs font-bold">Sound Effects</span>
            <button id="btn-toggle-sfx" type="button" class="px-3 py-1 rounded-lg bg-amber-400 text-[#3b1c0b] font-extrabold text-xs">
              ${SFX.enabled ? "ON" : "OFF"}
            </button>
          </div>
          <button id="btn-settings-profile" type="button" class="w-full py-2.5 rounded-xl bg-white/10 font-bold text-xs text-amber-200">
            Edit Player Profile
          </button>
          <button id="btn-settings-logout" type="button" class="w-full py-2.5 rounded-xl bg-rose-600 font-bold text-xs text-white">
            Sign Out / Switch Account
          </button>
          <button id="btn-settings-done" type="button" class="w-full py-2 rounded-xl bg-emerald-600 font-extrabold text-xs text-white">
            Done
          </button>
        </div>
      `);

      document.getElementById("btn-toggle-sfx")?.addEventListener("click", (e) => {
        SFX.enabled = !SFX.enabled;
        e.target.textContent = SFX.enabled ? "ON" : "OFF";
        UI.showToast(SFX.enabled ? "Sound ON" : "Sound OFF");
      });
      document.getElementById("btn-settings-profile")?.addEventListener("click", () => {
        UI.closeModal();
        this.navigate("profile");
      });
      document.getElementById("btn-settings-logout")?.addEventListener("click", async () => {
        UI.closeModal();
        this.currentTab = "lobby";
        await AuthService.logout();
        this.showChrome(false);
        this.showAuthView();
      });
      document.getElementById("btn-settings-done")?.addEventListener("click", () => UI.closeModal());
    });
  }

  showAuthView() {
    const viewport = document.getElementById("main-viewport");
    if (!viewport) return;
    UI.renderAuthScreen(viewport, {
      onLogin: async (email, pass) => {
        const profile = await AuthService.login(email, pass);
        this.currentTab = "lobby";
        this.showChrome(true);
        UI.updateTopbar(profile);
        await this.navigate("lobby");
      },
      onSignUp: async (email, pass, name) => {
        const profile = await AuthService.signUp(email, pass, name);
        this.currentTab = "lobby";
        this.showChrome(true);
        UI.updateTopbar(profile);
        await this.navigate("lobby");
      },
      onGuest: async () => {
        const profile = await AuthService.playAsGuest();
        this.currentTab = "lobby";
        this.showChrome(true);
        UI.updateTopbar(profile);
        await this.navigate("lobby");
      }
    });
  }

  setActiveTab(tab) {
    this.currentTab = tab;
    document.querySelectorAll("#global-bottombar .nav-tab").forEach((btn) => {
      btn.classList.toggle("active-tab", btn.dataset.tab === tab);
    });
  }

  async claimFreeCoins(amount = 1000) {
    const p = AuthService.profile;
    if (!p) return;
    await AuthService.updateProfile({ coins: toFiniteNumber(p.coins, 0) + amount });
    UI.showToast(`+${formatSpacedNumber(amount)} Coins Claimed! 🪙`);
  }

  async navigate(tab) {
    const user = AuthService.user;
    const profile = AuthService.profile || (user ? AuthService.buildFallbackProfile(user) : null);

    if (!user || !profile) {
      this.showChrome(false);
      this.showAuthView();
      return;
    }

    AuthService.profile = profile;
    this.teardownMatch();
    this.showChrome(true);
    this.setActiveTab(tab);
    UI.updateTopbar(profile);

    const viewport = document.getElementById("main-viewport");
    if (!viewport) return;

    if (tab === "lobby") {
      UI.renderLobby(viewport, {
        onSelectMode: (mode) => {
          this.selectedMode = mode;
          this.navigate("stages");
        }
      });
      return;
    }

    if (tab === "stages") {
      UI.renderStages(viewport, {
        mode: this.selectedMode,
        onBack: () => this.navigate("lobby"),
        onSelectStage: (stage) => this.startQuickMatchFlow(stage, this.selectedMode)
      });
      return;
    }

    if (tab === "friends") {
      const usersSnap = await get(ref(db, "users")).catch(() => null);
      const onlinePlayers = [];
      if (usersSnap && usersSnap.exists()) {
        Object.entries(usersSnap.val()).forEach(([uid, u]) => {
          if (uid !== profile.uid && u && u.name) {
            onlinePlayers.push({
              uid,
              name: u.name,
              level: toFiniteNumber(u.level, 1),
              avatarSvg: u.avatarSvg || "",
              avatarFrame: u.avatarFrame || "frame-default",
              online: Boolean(u.online)
            });
          }
        });
      }

      UI.renderFriendsScreen(viewport, {
        onlinePlayers,
        invites: this.invites,
        onCreateRoom: () => this.handleCreatePrivateRoom(),
        onJoinRoom: (code) => this.handleJoinPrivateRoom(code),
        onChallengeUser: (targetUid) => this.handleChallengeFriend(targetUid),
        onAcceptInvite: (inv) => this.handleAcceptInvite(inv),
        onDeclineInvite: async (invId) => {
          const invObj = this.invites.find((i) => i.inviteId === invId);
          await MatchmakingService.declineFriendInvite(profile.uid, invId, invObj?.roomId || null);
          UI.showToast("Challenge declined.");
          this.navigate("friends");
        }
      });
      return;
    }

    if (tab === "profile") {
      UI.renderProfileScreen(viewport, {
        profile,
        onEditProfile: () => this.openEditProfileModal(),
        onSelectFrame: async (frameId) => {
          await AuthService.updateProfile({ avatarFrame: frameId });
          UI.showToast("Avatar frame equipped!");
          this.navigate("profile");
        },
        onLogout: async () => {
          this.currentTab = "lobby";
          await AuthService.logout();
          this.showChrome(false);
          this.showAuthView();
        }
      });
      return;
    }

    if (tab === "equipment") {
      UI.renderEquipmentScreen(viewport, {
        profile,
        onEquipStriker: async (strikerId) => {
          await AuthService.updateProfile({ equippedStriker: strikerId });
          UI.showToast("Striker equipped!");
          this.navigate("equipment");
        },
        onEquipPuck: async (puckId) => {
          await AuthService.updateProfile({ equippedPuck: puckId });
          UI.showToast("Puck theme equipped!");
          this.navigate("equipment");
        }
      });
      return;
    }

    if (tab === "events") {
      UI.renderEventsScreen(viewport, {
        onPlayEvent: () => {
          this.selectedMode = "Carrom";
          this.navigate("stages");
        }
      });
      return;
    }

    if (tab === "shop") {
      UI.renderShopScreen(viewport, {
        onAddCoins: async (amt) => {
          await AuthService.updateProfile({ coins: toFiniteNumber(profile.coins, 0) + amt });
          UI.showToast(`+${formatSpacedNumber(amt)} Coins added!`);
        }
      });
    }
  }

  openEditProfileModal() {
    const current = escapeHtml(AuthService.profile?.name || "");
    UI.openModalHtml(`
      <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-5 text-white space-y-3 shadow-2xl">
        <h3 class="text-lg font-black text-amber-300 text-center">Edit Display Name</h3>
        <input id="input-edit-name" type="text" maxlength="20" value="${current}" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white" />
        <button id="btn-save-name" type="button" class="w-full py-2.5 rounded-xl gold-banner-btn text-[#3b1c0b] font-black text-sm">Save Name</button>
        <button id="btn-cancel-name" type="button" class="w-full py-2 rounded-xl bg-white/10 text-xs font-bold text-gray-200">Cancel</button>
      </div>
    `);
    document.getElementById("btn-save-name")?.addEventListener("click", async () => {
      const val = document.getElementById("input-edit-name")?.value.trim();
      if (!val || val.length < 2) {
        UI.showToast("Name must be at least 2 characters.");
        return;
      }
      await AuthService.updateProfile({
        name: val,
        avatarSvg: buildDefaultAvatarSvg(val)
      });
      UI.closeModal();
      UI.showToast("Profile updated!");
      this.navigate("profile");
    });
    document.getElementById("btn-cancel-name")?.addEventListener("click", () => UI.closeModal());
  }

  verifyStageCoins(stage, onSufficient) {
    const profile = AuthService.profile;
    if (!profile) return;
    if (toFiniteNumber(profile.coins, 0) < toFiniteNumber(stage.entry, 0)) {
      UI.showInsufficientCoinsModal({
        stage,
        currentCoins: profile.coins,
        onClaimFree: () => this.claimFreeCoins(1000)
      });
      return;
    }
    onSufficient();
  }

  async handleCreatePrivateRoom() {
    const stage = ARENAS[0];
    const mode = this.selectedMode || "Disc Pool";
    this.verifyStageCoins(stage, async () => {
      const profile = AuthService.profile;
      this.clearChallengeWatcher();
      let enteringMatch = false;

      try {
        const { roomId, roomCode } = await MatchmakingService.createPrivateRoom({
          myProfile: profile,
          stage,
          mode
        });

        UI.renderMatchmakingOverlay({
          stage,
          mode,
          roomCode,
          statusText: "Waiting for opponent to join with code...",
          onCancel: async () => {
            this.clearChallengeWatcher();
            UI.closeModal();
            await update(ref(db, `rooms/${roomId}`), { status: "cancelled", ts: Date.now() }).catch(() => {});
          }
        });

        const watchRef = ref(db, `rooms/${roomId}`);
        const watchCb = async (snap) => {
          if (!snap.exists() || enteringMatch) return;
          const roomData = snap.val();
          if (roomData.status === "playing" && roomData.p2Uid) {
            enteringMatch = true;
            this.clearChallengeWatcher();
            UI.closeModal();
            await AuthService.updateProfile({
              coins: Math.max(0, toFiniteNumber(profile.coins, 0) - toFiniteNumber(roomData.entryFee ?? stage.entry, 200))
            });
            await this.enterMultiplayerRoom(roomId, "p1", roomData);
          }
        };

        this.privateWatchRef = watchRef;
        this.privateWatchCb = watchCb;
        onValue(watchRef, watchCb);
      } catch (err) {
        UI.closeModal();
        UI.showToast(err.message || "Could not create room.");
      }
    });
  }

  async handleJoinPrivateRoom(roomCode) {
    const clean = String(roomCode || "").trim().toUpperCase();
    if (!clean) {
      UI.showToast("Please enter a room code.");
      return;
    }
    const profile = AuthService.profile;
    try {
      const res = await MatchmakingService.joinPrivateRoom({ roomCode: clean, myProfile: profile });
      const fee = toFiniteNumber(res.roomData?.entryFee, 200);
      if (toFiniteNumber(profile.coins, 0) < fee) {
        UI.showToast(`Need ${formatSpacedNumber(fee)} Coins to join!`);
        return;
      }
      await AuthService.updateProfile({
        coins: Math.max(0, toFiniteNumber(profile.coins, 0) - fee)
      });
      await this.enterMultiplayerRoom(res.roomId, res.role, res.roomData);
    } catch (err) {
      UI.showToast(err.message || "Could not join room.");
    }
  }

  async startQuickMatchFlow(stage, mode) {
    this.verifyStageCoins(stage, async () => {
      const profile = AuthService.profile;
      const queueKey = `${mode.toLowerCase().replace(/\s+/g, "_")}_${stage.id}`;

      UI.renderMatchmakingOverlay({
        stage,
        mode,
        statusText: "Searching for an online opponent...",
        onCancel: async () => {
          await MatchmakingService.cancelQuickMatch(queueKey, profile.uid);
          UI.closeModal();
        }
      });

      try {
        const match = await MatchmakingService.findQuickMatch({
          myProfile: profile,
          stage,
          mode,
          onStatus: (txt) => {
            const el = document.getElementById("mm-status-text");
            if (el) el.textContent = txt;
          }
        });

        UI.closeModal();
        await AuthService.updateProfile({
          coins: Math.max(0, toFiniteNumber(profile.coins, 0) - toFiniteNumber(stage.entry, 0))
        });
        await this.enterMultiplayerRoom(match.roomId, match.role, match.roomData);
      } catch (err) {
        UI.closeModal();
        UI.showToast(err.message || "Matchmaking failed.");
      }
    });
  }

  async handleChallengeFriend(targetUid) {
    const stage = ARENAS[0];
    const mode = this.selectedMode || "Disc Pool";
    this.verifyStageCoins(stage, async () => {
      const profile = AuthService.profile;
      this.clearChallengeWatcher();
      let enteringMatch = false;

      const { roomId } = await MatchmakingService.sendFriendChallenge({
        fromProfile: profile,
        targetUid,
        stage,
        mode
      });

      UI.renderMatchmakingOverlay({
        stage,
        mode,
        statusText: "Challenge sent! Waiting for friend to accept...",
        onCancel: async () => {
          this.clearChallengeWatcher();
          UI.closeModal();
          await update(ref(db, `rooms/${roomId}`), { status: "cancelled", ts: Date.now() }).catch(() => {});
        }
      });

      const watchRef = ref(db, `rooms/${roomId}`);
      const watchCb = async (snap) => {
        if (!snap.exists() || enteringMatch) return;
        const updatedRoom = snap.val();

        if (updatedRoom.status === "playing" && updatedRoom.p2Uid) {
          enteringMatch = true;
          this.clearChallengeWatcher();
          UI.closeModal();
          await AuthService.updateProfile({
            coins: Math.max(0, toFiniteNumber(profile.coins, 0) - toFiniteNumber(updatedRoom.entryFee ?? stage.entry, 200))
          });
          await this.enterMultiplayerRoom(roomId, "p1", updatedRoom);
          return;
        }

        if (updatedRoom.status === "declined") {
          this.clearChallengeWatcher();
          UI.closeModal();
          UI.showToast("Friend declined your challenge.");
        }
      };

      this.challengeWatchRef = watchRef;
      this.challengeWatchCb = watchCb;
      onValue(watchRef, watchCb);
    });
  }

  async handleAcceptInvite(invite) {
    const profile = AuthService.profile;
    if (!profile || !invite) return;
    UI.hideChallengeNotification();

    const requiredCoins = toFiniteNumber(invite.entryFee, 200);
    if (toFiniteNumber(profile.coins, 0) < requiredCoins) {
      UI.showToast(`Need ${formatSpacedNumber(requiredCoins)} Coins to accept this challenge!`);
      return;
    }

    try {
      const { roomId, role, roomData } = await MatchmakingService.acceptFriendInvite({
        myProfile: profile,
        invite
      });
      await AuthService.updateProfile({
        coins: Math.max(0, toFiniteNumber(profile.coins, 0) - requiredCoins)
      });
      await this.enterMultiplayerRoom(roomId, role, roomData);
    } catch (err) {
      UI.showToast(err.message || "Could not accept invite.");
    }
  }

  teardownMatch() {
    this.clearChallengeWatcher();
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    for (const fn of this.cleanupMatchListeners) {
      try {
        fn();
      } catch (_) {}
    }
    this.cleanupMatchListeners = [];
    MatchmakingService.detachRoomListener();
    this.m = null;
  }

  async enterMultiplayerRoom(roomId, role, initialRoomData = {}) {
    this.teardownMatch();
    UI.hideChallengeNotification();
    UI.closeModal();
    this.showChrome(false);

    const viewport = document.getElementById("main-viewport");
    const myProfile = AuthService.profile;

    const oppUid = role === "p1" ? initialRoomData.p2Uid : initialRoomData.p1Uid;
    let oppMeta = role === "p1" ? initialRoomData.p2Meta : initialRoomData.p1Meta;
    if (oppUid) {
      const liveOpp = await AuthService.fetchUserPublicProfile(oppUid);
      if (liveOpp) oppMeta = { ...oppMeta, ...liveOpp };
    }

    const myMeta = {
      uid: myProfile.uid,
      name: myProfile.name,
      level: myProfile.level,
      avatarSvg: myProfile.avatarSvg,
      avatarFrame: myProfile.avatarFrame || "frame-default",
      equippedStriker: myProfile.equippedStriker || "redline",
      equippedPuck: myProfile.equippedPuck || "candy"
    };

    const roomMode = initialRoomData.mode || "Disc Pool";
    const roomPuckCount = toFiniteNumber(initialRoomData.puckCount, 6);
    const prizeCoins = toFiniteNumber(initialRoomData.prizeCoins, 400);

    UI.renderGameHud(viewport, {
      myMeta,
      oppMeta,
      mode: roomMode,
      prizeCoins
    });

    const oppFrameEl = document.getElementById("hud-p2-frame");
    if (oppFrameEl) {
      oppFrameEl.className = `relative w-11 h-11 rounded-xl p-0.5 ${oppMeta?.avatarFrame || "frame-default"} shadow-lg shrink-0`;
    }

    const canvas = document.getElementById("carrom-canvas");
    const renderer = new BoardRenderer(canvas);
    renderer.fitToContainer(document.getElementById("board-wrapper"));

    const onResize = () => renderer.fitToContainer(document.getElementById("board-wrapper"));
    window.addEventListener("resize", onResize);
    this.cleanupMatchListeners.push(() => window.removeEventListener("resize", onResize));

    const startTurn = initialRoomData.turn || "p1";
    const initialDiscs = normalizeRoomDiscs(initialRoomData.discs, roomMode, roomPuckCount);

    this.m = {
      roomId,
      role,
      flipBoard: role === "p2",
      mode: roomMode,
      puckCount: roomPuckCount,
      prizeCoins,
      p1Uid: initialRoomData.p1Uid || null,
      p2Uid: initialRoomData.p2Uid || null,
      myMeta,
      oppMeta,
      turn: startTurn,
      p1Score: toFiniteNumber(initialRoomData.p1Score, 0),
      p2Score: toFiniteNumber(initialRoomData.p2Score, 0),
      queenState: initialRoomData.queenState || { pocketedBy: null, needsCover: false, covered: false },
      discs: initialDiscs,
      striker: {
        x: BOARD_CONFIG.size / 2,
        y: startTurn === "p2" ? BOARD_CONFIG.p2BaselineY : BOARD_CONFIG.p1BaselineY,
        vx: 0,
        vy: 0,
        r: BOARD_CONFIG.strikerRadius,
        active: true
      },
      isMoving: false,
      isAiming: false,
      draggingSlider: false,
      aimStart: null,
      aimCurrent: null,
      turnTracker: {
        turnPottedOwn: 0,
        turnPottedOpponent: 0,
        turnPottedQueen: false,
        strikerFouled: false
      },
      lastShotTs: 0,
      lastResolvedTs: toFiniteNumber(initialRoomData.ts, 0),
      settled: false,
      renderer
    };

    this.prepareTurnStriker(this.m.turn);
    this.updateMatchHud();
    this.bindGameControls();

    MatchmakingService.subscribeRoom(roomId, async (room) => {
      if (!this.m || this.m.settled || !room) return;

      if (this.m.role === "p1" && room.p2Uid && !this.m.p2Uid) {
        this.m.p2Uid = room.p2Uid;
        this.m.oppMeta = room.p2Meta || this.m.oppMeta;
        const nameEl = document.getElementById("hud-p2-name");
        const avEl = document.getElementById("hud-p2-avatar");
        if (nameEl && this.m.oppMeta?.name) nameEl.textContent = this.m.oppMeta.name;
        if (avEl && this.m.oppMeta?.avatarSvg) avEl.src = this.m.oppMeta.avatarSvg;
      }

      if (room.shot && room.shot.by !== this.m.role && room.shot.ts !== this.m.lastShotTs) {
        this.m.lastShotTs = toFiniteNumber(room.shot.ts, Date.now());
        this.m.isMoving = true;
        this.m.isAiming = false;
        this.m.draggingSlider = false;
        this.m.turnTracker = {
          turnPottedOwn: 0,
          turnPottedOpponent: 0,
          turnPottedQueen: false,
          strikerFouled: false
        };
        this.m.striker = {
          x: toFiniteNumber(room.shot.sx, BOARD_CONFIG.size / 2),
          y: toFiniteNumber(room.shot.sy, BOARD_CONFIG.p1BaselineY),
          vx: toFiniteNumber(room.shot.svx, 0),
          vy: toFiniteNumber(room.shot.svy, 0),
          r: BOARD_CONFIG.strikerRadius,
          active: true
        };
        this.m.renderer.spawnEffect(this.m.striker.x, this.m.striker.y, "#ff4757", 8);
        SFX.play("strike");
        this.syncSliderUI();
        return;
      }

      if (!room.shot && room.ts && toFiniteNumber(room.ts, 0) > toFiniteNumber(this.m.lastResolvedTs, 0) && room.lastResolvedBy) {
        this.m.lastResolvedTs = toFiniteNumber(room.ts, Date.now());
        this.m.isMoving = false;
        this.m.discs = normalizeRoomDiscs(room.discs, this.m.mode, this.m.puckCount);
        this.m.p1Score = toFiniteNumber(room.p1Score, 0);
        this.m.p2Score = toFiniteNumber(room.p2Score, 0);
        this.m.queenState = room.queenState || { pocketedBy: null, needsCover: false, covered: false };
        this.m.turn = room.turn || "p1";
        this.prepareTurnStriker(this.m.turn);
        this.updateMatchHud();
      }

      if (room.status === "finished" && !this.m.settled) {
        this.handleMatchFinished(room);
      }
    });

    const loop = () => {
      if (!this.m || this.m.settled) return;
      this.tickMatch();
      this.animId = requestAnimationFrame(loop);
    };
    this.animId = requestAnimationFrame(loop);
  }

  prepareTurnStriker(turnRole) {
    const m = this.m;
    if (!m) return;
    m.turn = turnRole;
    m.isAiming = false;
    m.draggingSlider = false;
    m.aimStart = null;
    m.aimCurrent = null;
    m.turnTracker = {
      turnPottedOwn: 0,
      turnPottedOpponent: 0,
      turnPottedQueen: false,
      strikerFouled: false
    };

    const baseY = turnRole === "p1" ? BOARD_CONFIG.p1BaselineY : BOARD_CONFIG.p2BaselineY;
    const validX = findValidStrikerX(BOARD_CONFIG.size / 2, baseY, m.discs);
    m.striker = {
      x: validX,
      y: baseY,
      vx: 0,
      vy: 0,
      r: BOARD_CONFIG.strikerRadius,
      active: true
    };
    this.syncSliderUI();
  }

  pointerToLogical(e) {
    const canvas = document.getElementById("carrom-canvas");
    if (!canvas) return { x: BOARD_CONFIG.size / 2, y: BOARD_CONFIG.p1BaselineY };
    const rect = canvas.getBoundingClientRect();
    const safeW = Math.max(1, rect.width);
    const safeH = Math.max(1, rect.height);
    let lx = ((e.clientX - rect.left) / safeW) * BOARD_CONFIG.size;
    let ly = ((e.clientY - rect.top) / safeH) * BOARD_CONFIG.size;

    if (this.m?.flipBoard) {
      lx = BOARD_CONFIG.size - lx;
      ly = BOARD_CONFIG.size - ly;
    }
    return { x: lx, y: ly };
  }

  syncSliderUI() {
    const m = this.m;
    const track = document.getElementById("striker-slider-track");
    const knob = document.getElementById("striker-slider-knob");
    if (!m || !track || !knob) return;

    const isMyTurn = m.turn === m.role && !m.isMoving && !m.settled;
    track.classList.toggle("opacity-50", !isMyTurn);

    const maxKnobX = Math.max(0, track.clientWidth - 36);
    let ratio =
      (m.striker.x - BOARD_CONFIG.minBaselineX) /
      (BOARD_CONFIG.maxBaselineX - BOARD_CONFIG.minBaselineX);
    if (m.flipBoard) ratio = 1 - ratio;
    const knobX = Math.max(0, Math.min(maxKnobX, ratio * maxKnobX));
    knob.style.transform = `translateX(${knobX}px)`;
  }

  bindGameControls() {
    const canvas = document.getElementById("carrom-canvas");
    const track = document.getElementById("striker-slider-track");

    const moveStrikerFromSlider = (clientX) => {
      const m = this.m;
      if (!m || m.turn !== m.role || m.isMoving || m.settled || !track) return;
      const rect = track.getBoundingClientRect();
      const maxKnobX = Math.max(1, rect.width - 36);
      const relX = Math.max(0, Math.min(maxKnobX, clientX - rect.left - 18));
      let ratio = relX / maxKnobX;
      if (m.flipBoard) ratio = 1 - ratio;

      const targetX =
        BOARD_CONFIG.minBaselineX + ratio * (BOARD_CONFIG.maxBaselineX - BOARD_CONFIG.minBaselineX);
      const validX = findValidStrikerX(targetX, m.striker.y, m.discs);
      m.striker.x = validX;
      this.syncSliderUI();
    };

    const onTrackDown = (e) => {
      const m = this.m;
      if (!m || m.turn !== m.role || m.isMoving || m.settled) return;
      m.draggingSlider = true;
      moveStrikerFromSlider(e.clientX);
    };

    const onCanvasDown = (e) => {
      const m = this.m;
      if (!m || m.turn !== m.role || m.isMoving || m.settled || !m.striker.active) return;
      const pos = this.pointerToLogical(e);
      if (Math.hypot(pos.x - m.striker.x, pos.y - m.striker.y) <= 46) {
        m.isAiming = true;
        m.aimStart = { x: m.striker.x, y: m.striker.y };
        m.aimCurrent = pos;
      }
    };

    const onWindowMove = (e) => {
      const m = this.m;
      if (!m || m.turn !== m.role || m.isMoving || m.settled) return;
      if (m.draggingSlider) moveStrikerFromSlider(e.clientX);
      if (m.isAiming) m.aimCurrent = this.pointerToLogical(e);
    };

    const onWindowUp = async () => {
      const m = this.m;
      if (!m) return;
      m.draggingSlider = false;
      if (!m.isAiming) return;
      m.isAiming = false;

      if (!m.aimStart || !m.aimCurrent || m.turn !== m.role || m.isMoving || m.settled) return;
      const dx = m.aimStart.x - m.aimCurrent.x;
      const dy = m.aimStart.y - m.aimCurrent.y;
      const pullDist = Math.hypot(dx, dy);

      if (pullDist > 12) {
        const clampedPull = Math.min(pullDist, BOARD_CONFIG.maxPullDist);
        const speed = Math.min(clampedPull * BOARD_CONFIG.powerMultiplier, BOARD_CONFIG.maxStrikerSpeed);
        const angle = Math.atan2(dy, dx);

        const svx = toFiniteNumber(Number((Math.cos(angle) * speed).toFixed(4)), 0);
        const svy = toFiniteNumber(Number((Math.sin(angle) * speed).toFixed(4)), 0);
        const sx = toFiniteNumber(Number(m.striker.x.toFixed(2)), BOARD_CONFIG.size / 2);
        const sy = toFiniteNumber(Number(m.striker.y.toFixed(2)), BOARD_CONFIG.p1BaselineY);
        const ts = Date.now();

        m.striker.vx = svx;
        m.striker.vy = svy;
        m.striker.active = true;
        m.isMoving = true;
        m.lastShotTs = ts;
        m.turnTracker = {
          turnPottedOwn: 0,
          turnPottedOpponent: 0,
          turnPottedQueen: false,
          strikerFouled: false
        };
        m.renderer.spawnEffect(sx, sy, "#ffa502", 8);
        SFX.play("strike");
        this.syncSliderUI();

        await MatchmakingService.publishShot(m.roomId, {
          sx,
          sy,
          svx,
          svy,
          by: m.role,
          ts
        });
      }
    };

    track?.addEventListener("pointerdown", onTrackDown);
    canvas?.addEventListener("pointerdown", onCanvasDown);
    window.addEventListener("pointermove", onWindowMove);
    window.addEventListener("pointerup", onWindowUp);
    window.addEventListener("pointercancel", onWindowUp);

    this.cleanupMatchListeners.push(() => {
      track?.removeEventListener("pointerdown", onTrackDown);
      canvas?.removeEventListener("pointerdown", onCanvasDown);
      window.removeEventListener("pointermove", onWindowMove);
      window.removeEventListener("pointerup", onWindowUp);
      window.removeEventListener("pointercancel", onWindowUp);
    });

    document.getElementById("btn-game-chat")?.addEventListener("click", () => {
      document.getElementById("chat-drawer")?.classList.toggle("hidden");
    });

    document.querySelectorAll(".quick-chat-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("chat-drawer")?.classList.add("hidden");
        const bubble = document.getElementById("chat-bubble");
        if (bubble) {
          bubble.textContent = btn.dataset.chat;
          bubble.classList.remove("hidden");
          setTimeout(() => bubble.classList.add("hidden"), 2400);
        }
      });
    });

    document.getElementById("btn-game-menu")?.addEventListener("click", () => {
      UI.openModalHtml(`
        <div class="rounded-2xl bg-[#4a2511] border-2 border-amber-400 p-5 text-center space-y-3">
          <h3 class="text-lg font-extrabold text-amber-300">Match Menu</h3>
          <button id="btn-resume-match" type="button" class="w-full py-2.5 rounded-xl bg-emerald-600 font-bold text-white">Resume Match</button>
          <button id="btn-forfeit-match" type="button" class="w-full py-2.5 rounded-xl bg-rose-600 font-bold text-white">Forfeit & Leave</button>
        </div>
      `);
      document.getElementById("btn-resume-match")?.addEventListener("click", () => UI.closeModal());
      document.getElementById("btn-forfeit-match")?.addEventListener("click", async () => {
        UI.closeModal();
        if (this.m) {
          const oppUid = this.m.role === "p1" ? this.m.p2Uid : this.m.p1Uid;
          await MatchmakingService.forfeitRoom(this.m.roomId, this.m.role, oppUid);
        }
        this.navigate("lobby");
      });
    });
  }

  async tickMatch() {
    const m = this.m;
    if (!m) return;

    m.renderer.updateEffects();

    if (m.isMoving) {
      const { anyMoving } = stepPhysicsFrame({
        striker: m.striker,
        discs: m.discs,
        turnRole: m.turn,
        turnTracker: m.turnTracker,
        callbacks: {
          onCollision: (mx, my) => {
            m.renderer.spawnEffect(mx, my, "#fff3b0", 4);
            SFX.play("hit");
          },
          onStrikerFoul: (px, py) => {
            m.renderer.spawnEffect(px, py, "#ff4757", 10);
            m.renderer.spawnFloatingText(px, py - 10, "FOUL!", "#ff4757");
            SFX.play("pocket");
          },
          onDiscPocketed: (disc, px, py) => {
            const color = disc.owner === "queen" ? "#ff6b81" : disc.owner === m.role ? "#ffd32a" : "#70a1ff";
            const label = disc.owner === "queen" ? "QUEEN!" : "+1";
            m.renderer.spawnEffect(px, py, color, 10);
            m.renderer.spawnFloatingText(px, py - 10, label, color);
            SFX.play("pocket");
          }
        }
      });

      if (!anyMoving) {
        m.isMoving = false;

        if (m.turn === m.role) {
          const outcome = resolveTurnOutcome({
            mode: m.mode,
            puckCount: m.puckCount,
            turnRole: m.role,
            discs: m.discs,
            queenState: m.queenState,
            turnTracker: m.turnTracker,
            p1Uid: m.p1Uid,
            p2Uid: m.p2Uid
          });

          if (outcome.toastMessage) UI.showToast(outcome.toastMessage);

          m.discs = normalizeRoomDiscs(outcome.discs, m.mode, m.puckCount);
          m.p1Score = toFiniteNumber(outcome.p1Score, 0);
          m.p2Score = toFiniteNumber(outcome.p2Score, 0);
          m.queenState = outcome.queenState;
          m.turn = outcome.turn;
          const resolvedTs = Date.now();
          m.lastResolvedTs = resolvedTs;
          this.prepareTurnStriker(outcome.turn);
          this.updateMatchHud();

          await update(ref(db, `rooms/${m.roomId}`), {
            discs: m.discs,
            p1Score: m.p1Score,
            p2Score: m.p2Score,
            turn: m.turn,
            queenState: m.queenState,
            status: outcome.status,
            winnerRole: outcome.winnerRole,
            winnerUid: outcome.winnerUid,
            lastResolvedBy: m.role,
            shot: null,
            ts: resolvedTs
          }).catch(() => {});
        }
      }
    }

    m.renderer.render({
      discs: m.discs,
      striker: m.striker,
      isAiming: m.isAiming && m.turn === m.role && !m.isMoving,
      aimStart: m.aimStart,
      aimCurrent: m.aimCurrent,
      flipBoard: m.flipBoard,
      myRole: m.role,
      p1StrikerId: m.myMeta?.equippedStriker,
      p1PuckId: m.myMeta?.equippedPuck
    });
  }

  updateMatchHud() {
    const m = this.m;
    if (!m) return;

    const myScore = m.role === "p1" ? m.p1Score : m.p2Score;
    const oppScore = m.role === "p1" ? m.p2Score : m.p1Score;
    const myRem = m.discs.filter((d) => d.active && d.owner === m.role).length;
    const oppRole = m.role === "p1" ? "p2" : "p1";
    const oppRem = m.discs.filter((d) => d.active && d.owner === oppRole).length;

    const myScoreEl = document.getElementById("hud-my-score");
    const oppScoreEl = document.getElementById("hud-opp-score");
    const myRemEl = document.getElementById("hud-my-rem");
    const oppRemEl = document.getElementById("hud-opp-rem");
    const p1Frame = document.getElementById("hud-p1-frame");
    const p2Frame = document.getElementById("hud-p2-frame");
    const statusPill = document.getElementById("turn-status-pill");
    const qMe = document.getElementById("queen-badge-me");
    const qOpp = document.getElementById("queen-badge-opp");

    if (myScoreEl) myScoreEl.textContent = myScore;
    if (oppScoreEl) oppScoreEl.textContent = oppScore;
    if (myRemEl) myRemEl.textContent = m.mode === "Freestyle" ? "" : `(${myRem} left)`;
    if (oppRemEl) oppRemEl.textContent = m.mode === "Freestyle" ? "" : `(${oppRem} left)`;

    const qCovered = Boolean(m.queenState?.covered);
    if (qMe) qMe.classList.toggle("hidden", !(qCovered && m.queenState?.pocketedBy === m.role));
    if (qOpp) qOpp.classList.toggle("hidden", !(qCovered && m.queenState?.pocketedBy === oppRole));

    const isMyTurn = m.turn === m.role;
    p1Frame?.classList.toggle("ring-2", isMyTurn);
    p1Frame?.classList.toggle("ring-emerald-400", isMyTurn);
    p2Frame?.classList.toggle("ring-2", !isMyTurn);
    p2Frame?.classList.toggle("ring-emerald-400", !isMyTurn);

    if (statusPill) {
      if (isMyTurn) {
        statusPill.textContent =
          m.queenState?.needsCover && m.queenState?.pocketedBy === m.role
            ? "Cover the Red Queen! Pot a puck now"
            : "Your turn — Slide & drag striker to shoot";
      } else {
        statusPill.textContent = `${m.oppMeta?.name || "Opponent"}'s turn...`;
      }
    }
  }

  async handleMatchFinished(room) {
    const m = this.m;
    if (!m || m.settled) return;
    m.settled = true;

    const myUid = AuthService.profile?.uid;
    const iWon = room.winnerRole === m.role || (myUid && room.winnerUid === myUid);

    await AuthService.settleMatchOutcome({
      won: iWon,
      prizeCoins: m.prizeCoins,
      xpEarned: iWon ? 150 : 40
    });

    UI.openModalHtml(`
      <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-6 text-center shadow-2xl">
        <div class="text-5xl mb-2">${iWon ? "🏆" : "💔"}</div>
        <h2 class="font-lilita text-3xl ${iWon ? "text-amber-300" : "text-rose-400"} tracking-wide">
          ${iWon ? "VICTORY!" : "DEFEAT"}
        </h2>
        <p class="text-sm text-gray-200 mt-1">
          ${iWon ? `You defeated ${escapeHtml(m.oppMeta?.name || "Opponent")}!` : `${escapeHtml(m.oppMeta?.name || "Opponent")} won the match.`}
        </p>
        <div class="my-4 bg-black/40 rounded-2xl py-3 px-4 border border-amber-400/30">
          <div class="text-xs text-gray-300">Match Reward</div>
          <div class="text-2xl font-black text-amber-300 mt-0.5">
            ${iWon ? `+${formatSpacedNumber(m.prizeCoins)} 🪙` : "+40 XP"}
          </div>
        </div>
        <button id="btn-match-back-lobby" type="button" class="w-full py-3 rounded-xl gold-banner-btn font-extrabold text-[#4a2305] text-base active:scale-95">
          Back to Lobby
        </button>
      </div>
    `);

    document.getElementById("btn-match-back-lobby")?.addEventListener("click", () => {
      UI.closeModal();
      this.navigate("lobby");
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new CarromApp();
  app.init();
});
