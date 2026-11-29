import { db, ref, get } from "./firebase.js";
import { AuthService, buildDefaultAvatarSvg } from "./auth.js";
import { MatchmakingService } from "./matchmaking.js";
import {
  BOARD_CONFIG,
  getPockets,
  findValidStrikerX,
  stepPhysicsFrame,
  resolveTurnOutcome
} from "./physics.js";
import { BoardRenderer } from "./renderer.js";
import { ARENAS, UI, SFX, escapeHtml, formatSpacedNumber } from "./ui.js";

function triggerAutoFullscreen() {
  try {
    const el = document.documentElement;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (isFs) return;
    if (typeof el.requestFullscreen === "function") {
      el.requestFullscreen().catch(() => {});
    } else if (typeof el.webkitRequestFullscreen === "function") {
      el.webkitRequestFullscreen();
    }
  } catch (_) {}
}

class CarromApp {
  constructor() {
    this.currentTab = "lobby";
    this.selectedMode = "Disc Pool";
    this.invites = [];
    this.friendIds = [];
    this.friendRequests = [];
    this.settledMatchKeys = new Set();
    this.aiTurnTimer = null;
    this.chests = [
      { id: 0, type: "Wooden", coins: 750, color: "from-[#c58940] to-[#7a491d]", opened: false },
      { id: 1, type: "Silver", coins: 1500, color: "from-[#dcdde1] to-[#7f8fa6]", opened: false },
      { id: 2, type: "Wooden", coins: 750, color: "from-[#c58940] to-[#7a491d]", opened: false },
      { id: 3, type: "Golden", coins: 3000, color: "from-[#f6b93b] to-[#b7791f]", opened: false }
    ];

    this.m = null;
    this.animId = null;
    this.cleanupMatchListeners = [];
  }

  bindAutoFullscreen() {
    triggerAutoFullscreen();
    const onFirstInteraction = () => {
      triggerAutoFullscreen();
      window.removeEventListener("pointerdown", onFirstInteraction, true);
      window.removeEventListener("touchstart", onFirstInteraction, true);
    };
    window.addEventListener("pointerdown", onFirstInteraction, { capture: true, passive: true });
    window.addEventListener("touchstart", onFirstInteraction, { capture: true, passive: true });
  }

  async init() {
    this.bindAutoFullscreen();
    this.bindGlobalNav();

    const { user, profile } = await AuthService.init();

    AuthService.onChange((u, p) => {
      if (p) {
        UI.updateTopbar(p);
        MatchmakingService.subscribeInvites(p.uid, (list) => {
          this.invites = list;
          this.updateInviteBadges();
        });
        MatchmakingService.subscribeFriends(p.uid, (ids) => {
          this.friendIds = ids;
          if (this.currentTab === "friends" && !this.m) this.navigate("friends");
        });
        MatchmakingService.subscribeFriendRequests(p.uid, (reqs) => {
          this.friendRequests = reqs;
          this.updateInviteBadges();
          if (this.currentTab === "friends" && !this.m) this.navigate("friends");
        });
      } else {
        MatchmakingService.detachInvitesListener();
        MatchmakingService.detachFriendsListener();
        MatchmakingService.detachRequestsListener();
      }
    });

    setTimeout(() => {
      const splash = document.getElementById("screen-splash");
      if (splash) {
        splash.style.opacity = "0";
        setTimeout(() => splash.classList.add("hidden"), 450);
      }

      if (user && profile) {
        this.showChrome(true);
        UI.updateTopbar(profile);
        this.navigate("lobby");
      } else {
        this.showChrome(false);
        this.showAuthView();
      }
    }, 1000);
  }

  showChrome(visible) {
    document.getElementById("global-topbar")?.classList.toggle("hidden", !visible);
    document.getElementById("global-bottombar")?.classList.toggle("hidden", !visible);
  }

  updateInviteBadges() {
    const count = (this.invites?.length || 0) + (this.friendRequests?.length || 0);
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
        await AuthService.logout();
        this.showChrome(false);
        this.showAuthView();
      });
      document.getElementById("btn-settings-done")?.addEventListener("click", () => UI.closeModal());
    });
  }

  showAuthView() {
    const viewport = document.getElementById("main-viewport");
    UI.renderAuthScreen(viewport, {
      onLogin: async (email, pass) => {
        const profile = await AuthService.login(email, pass);
        this.showChrome(true);
        UI.updateTopbar(profile);
        this.navigate("lobby");
      },
      onSignUp: async (email, pass, name) => {
        const profile = await AuthService.signUp(email, pass, name);
        this.showChrome(true);
        UI.updateTopbar(profile);
        this.navigate("lobby");
      },
      onGuest: async () => {
        const profile = await AuthService.playAsGuest();
        this.showChrome(true);
        UI.updateTopbar(profile);
        this.navigate("lobby");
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
    await AuthService.updateProfile({ coins: Number(p.coins || 0) + amount });
    UI.showToast(`+${formatSpacedNumber(amount)} Coins Claimed! 🪙`);
  }

  async openChest(chestId) {
    const chest = this.chests.find((c) => c.id === chestId) || this.chests[0];
    if (chest.opened) {
      UI.showToast("Chest already opened! Claiming bonus +500 Coins.");
      await this.claimFreeCoins(500);
      return;
    }
    chest.opened = true;
    await this.claimFreeCoins(chest.coins);
    if (this.currentTab === "lobby") this.navigate("lobby");
  }

  async navigate(tab) {
    const profile = AuthService.profile;
    if (!profile) {
      this.showChrome(false);
      this.showAuthView();
      return;
    }

    this.teardownMatch();
    this.showChrome(true);
    this.setActiveTab(tab);
    UI.updateTopbar(profile);

    const viewport = document.getElementById("main-viewport");
    if (!viewport) return;

    if (tab === "lobby") {
      UI.renderLobby(viewport, {
        chests: this.chests,
        onSelectMode: (mode) => {
          this.selectedMode = mode;
          this.navigate("stages");
        },
        onClaimFree: () => this.claimFreeCoins(1000),
        onOpenChest: (id) => this.openChest(id),
        onNavigate: (nextTab) => this.navigate(nextTab)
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
      const [usersSnap, friendsSnap, reqsSnap] = await Promise.all([
        get(ref(db, "users")).catch(() => null),
        get(ref(db, `friends/${profile.uid}`)).catch(() => null),
        get(ref(db, `friendRequests/${profile.uid}`)).catch(() => null)
      ]);

      const allUsers = [];
      if (usersSnap && usersSnap.exists()) {
        Object.entries(usersSnap.val()).forEach(([uid, u]) => {
          if (uid !== profile.uid && u && u.name) {
            allUsers.push({
              uid,
              name: u.name,
              handle: u.handle || "",
              level: Number(u.level || 1),
              avatarSvg: u.avatarSvg || "",
              avatarFrame: u.avatarFrame || "frame-default",
              online: Boolean(u.online)
            });
          }
        });
      }

      if (friendsSnap && friendsSnap.exists()) {
        this.friendIds = Object.keys(friendsSnap.val()).filter((k) => Boolean(friendsSnap.val()[k]));
      }
      if (reqsSnap && reqsSnap.exists()) {
        this.friendRequests = Object.values(reqsSnap.val());
      }

      UI.renderFriendsScreen(viewport, {
        allUsers,
        friendIds: this.friendIds,
        friendRequests: this.friendRequests,
        invites: this.invites,
        onCreateRoom: () => this.handleCreatePrivateRoom(),
        onJoinRoom: (code) => this.handleJoinPrivateRoom(code),
        onSendFriendRequest: async (targetUid) => {
          await MatchmakingService.sendFriendRequest(profile, targetUid);
          UI.showToast("Friend request sent!");
        },
        onAcceptFriendRequest: async (fromUid) => {
          await MatchmakingService.acceptFriendRequest(profile.uid, fromUid);
          UI.showToast("Friend request accepted!");
          this.navigate("friends");
        },
        onDeclineFriendRequest: async (fromUid) => {
          await MatchmakingService.declineFriendRequest(profile.uid, fromUid);
          UI.showToast("Friend request declined.");
          this.navigate("friends");
        },
        onRemoveFriend: async (friendUid) => {
          await MatchmakingService.removeFriend(profile.uid, friendUid);
          UI.showToast("Friend removed.");
          this.navigate("friends");
        },
        onChallengeUser: (targetUid) => this.handleChallengeFriend(targetUid),
        onAcceptInvite: (inv) => this.handleAcceptInvite(inv),
        onDeclineInvite: (invId) => MatchmakingService.declineFriendInvite(profile.uid, invId)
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
          await AuthService.updateProfile({ coins: Number(profile.coins || 0) + amt });
          UI.showToast(`+${formatSpacedNumber(amt)} Coins added!`);
        },
        onAddGems: async (amt) => {
          await AuthService.updateProfile({ gems: Number(profile.gems || 0) + amt });
          UI.showToast(`+${formatSpacedNumber(amt)} Gems added!`);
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
        handle: `${val.toLowerCase().replace(/[^a-z0-9]/g, "")}_${AuthService.profile.uid.slice(0, 5)}`,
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
    if (Number(profile.coins || 0) < Number(stage.entry || 0)) {
      UI.showInsufficientCoinsModal({
        stage,
        currentCoins: profile.coins,
        onClaimFree: () => this.claimFreeCoins(1000),
        onOpenChest: () => this.openChest(0),
        onGoShop: () => this.navigate("shop")
      });
      return;
    }
    onSufficient();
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
          fallbackDelayMs: 5500,
          onStatus: (txt) => {
            const el = document.getElementById("mm-status-text");
            if (el) el.textContent = txt;
          }
        });

        UI.closeModal();
        await AuthService.updateProfile({
          coins: Math.max(0, Number(profile.coins || 0) - Number(stage.entry || 0))
        });
        await this.enterMultiplayerRoom(match.roomId, match.role, match.roomData, match.isBotMatch);
      } catch (err) {
        UI.closeModal();
        UI.showToast(err.message || "Matchmaking failed.");
      }
    });
  }

  async handleCreatePrivateRoom() {
    const stage = ARENAS[0];
    const mode = "Disc Pool";
    this.verifyStageCoins(stage, async () => {
      const profile = AuthService.profile;
      const { roomId, roomCode, roomData } = await MatchmakingService.createPrivateRoom({
        myProfile: profile,
        stage,
        mode
      });

      UI.renderMatchmakingOverlay({
        stage,
        mode,
        roomCode,
        statusText: "Waiting for friend to enter Room Code...",
        onCancel: () => {
          MatchmakingService.detachRoomListener();
          UI.closeModal();
        }
      });

      MatchmakingService.subscribeRoom(roomId, async (updatedRoom) => {
        if (updatedRoom.status === "playing" && updatedRoom.p2Uid) {
          MatchmakingService.detachRoomListener();
          UI.closeModal();
          await AuthService.updateProfile({
            coins: Math.max(0, Number(profile.coins || 0) - Number(stage.entry || 0))
          });
          await this.enterMultiplayerRoom(roomId, "p1", updatedRoom, false);
        }
      });
    });
  }

  async handleJoinPrivateRoom(code) {
    const profile = AuthService.profile;
    try {
      const { roomId, role, roomData } = await MatchmakingService.joinPrivateRoom({
        roomCode: code,
        myProfile: profile
      });
      await AuthService.updateProfile({
        coins: Math.max(0, Number(profile.coins || 0) - Number(roomData.entryFee || 200))
      });
      await this.enterMultiplayerRoom(roomId, role, roomData, false);
    } catch (err) {
      UI.showToast(err.message || "Unable to join room.");
    }
  }

  async handleChallengeFriend(targetUid) {
    const stage = ARENAS[0];
    const mode = "Disc Pool";
    this.verifyStageCoins(stage, async () => {
      const profile = AuthService.profile;
      const { roomId } = await MatchmakingService.sendFriendChallenge({
        fromProfile: profile,
        targetUid,
        stage,
        mode
      });

      UI.renderMatchmakingOverlay({
        stage,
        mode,
        statusText: "Challenge sent! Waiting for opponent to accept...",
        onCancel: () => {
          MatchmakingService.detachRoomListener();
          UI.closeModal();
        }
      });

      MatchmakingService.subscribeRoom(roomId, async (updatedRoom) => {
        if (updatedRoom.status === "playing" && updatedRoom.p2Uid) {
          MatchmakingService.detachRoomListener();
          UI.closeModal();
          await AuthService.updateProfile({
            coins: Math.max(0, Number(profile.coins || 0) - Number(stage.entry || 0))
          });
          await this.enterMultiplayerRoom(roomId, "p1", updatedRoom, false);
        }
      });
    });
  }

  async handleAcceptInvite(invite) {
    const profile = AuthService.profile;
    if (Number(profile.coins || 0) < Number(invite.entryFee || 0)) {
      UI.showToast("Not enough coins to accept this challenge!");
      return;
    }
    try {
      const { roomId, role, roomData } = await MatchmakingService.acceptFriendInvite({
        myProfile: profile,
        invite
      });
      await AuthService.updateProfile({
        coins: Math.max(0, Number(profile.coins || 0) - Number(invite.entryFee || 0))
      });
      await this.enterMultiplayerRoom(roomId, role, roomData, false);
    } catch (err) {
      UI.showToast(err.message || "Could not accept invite.");
    }
  }

  // =========================================================================
  // REAL-TIME MULTIPLAYER & AI FALLBACK ENGINE
  // =========================================================================

  teardownMatch() {
    if (this.aiTurnTimer) {
      clearTimeout(this.aiTurnTimer);
      this.aiTurnTimer = null;
    }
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

  showChatBubble(text) {
    const bubble = document.getElementById("chat-bubble");
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.remove("hidden");
    clearTimeout(this.chatBubbleTimer);
    this.chatBubbleTimer = setTimeout(() => bubble.classList.add("hidden"), 2400);
  }

  async enterMultiplayerRoom(roomId, role, initialRoomData, isBotMatch = false) {
    this.teardownMatch();
    this.showChrome(false);

    const viewport = document.getElementById("main-viewport");
    const myProfile = AuthService.profile;
    const botMode = Boolean(isBotMatch || initialRoomData.isBotMatch);

    const oppUid = role === "p1" ? initialRoomData.p2Uid : initialRoomData.p1Uid;
    let oppMeta = role === "p1" ? initialRoomData.p2Meta : initialRoomData.p1Meta;
    if (!botMode && oppUid) {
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

    UI.renderGameHud(viewport, {
      myMeta,
      oppMeta,
      mode: initialRoomData.mode || "Disc Pool",
      prizeCoins: initialRoomData.prizeCoins || 400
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

    this.m = {
      roomId,
      role,
      flipBoard: role === "p2",
      isBotMatch: botMode,
      mode: initialRoomData.mode || "Disc Pool",
      puckCount: Number(initialRoomData.puckCount || 6),
      prizeCoins: Number(initialRoomData.prizeCoins || 400),
      p1Uid: initialRoomData.p1Uid,
      p2Uid: initialRoomData.p2Uid,
      myMeta,
      oppMeta,
      turn: initialRoomData.turn || "p1",
      p1Score: Number(initialRoomData.p1Score || 0),
      p2Score: Number(initialRoomData.p2Score || 0),
      queenState: initialRoomData.queenState || {
        pocketedBy: null,
        needsCover: false,
        covered: false,
        coverWindowShots: 0
      },
      penaltyState: initialRoomData.penaltyState || { p1: 0, p2: 0 },
      discs: (initialRoomData.discs || []).map((d) => ({ ...d, vx: 0, vy: 0 })),
      striker: {
        x: BOARD_CONFIG.size / 2,
        y: initialRoomData.turn === "p2" ? BOARD_CONFIG.p2BaselineY : BOARD_CONFIG.p1BaselineY,
        vx: 0,
        vy: 0,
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
      lastResolvedTs: Number(initialRoomData.ts || 0),
      lastChatTs: Number(initialRoomData.chat?.ts || 0),
      settled: false,
      renderer
    };

    if (botMode) {
      UI.showToast(`Matched with ${oppMeta?.name || "AI Striker"}!`);
    }

    this.prepareTurnStriker(this.m.turn);
    this.updateMatchHud();
    this.bindGameControls();

    if (!botMode) {
      MatchmakingService.subscribeRoom(roomId, (room) => {
        if (!this.m) return;

        if (room.chat && room.chat.ts && room.chat.ts > this.m.lastChatTs) {
          this.m.lastChatTs = room.chat.ts;
          const senderLabel = room.chat.by === this.m.role ? "You" : (this.m.oppMeta?.name || "Opponent");
          this.showChatBubble(`${senderLabel}: ${room.chat.text}`);
        }

        if (this.m.settled) return;

        if (room.shot && room.shot.by !== this.m.role && room.shot.ts !== this.m.lastShotTs) {
          this.m.lastShotTs = room.shot.ts;
          this.m.isMoving = true;
          this.m.isAiming = false;
          this.m.striker = {
            x: Number(room.shot.sx),
            y: Number(room.shot.sy),
            vx: Number(room.shot.svx),
            vy: Number(room.shot.svy),
            active: true
          };
          this.m.renderer.spawnEffect(this.m.striker.x, this.m.striker.y, "#ff4757", 8);
          SFX.play("strike");
          return;
        }

        if (!room.shot && room.ts && room.ts > this.m.lastResolvedTs && room.lastResolvedBy) {
          this.m.lastResolvedTs = room.ts;
          this.m.isMoving = false;
          this.m.discs = (room.discs || []).map((d) => ({ ...d, vx: 0, vy: 0 }));
          this.m.p1Score = Number(room.p1Score || 0);
          this.m.p2Score = Number(room.p2Score || 0);
          this.m.queenState = room.queenState || {
            pocketedBy: null,
            needsCover: false,
            covered: false,
            coverWindowShots: 0
          };
          this.m.penaltyState = room.penaltyState || { p1: 0, p2: 0 };
          this.m.turn = room.turn;
          this.prepareTurnStriker(room.turn);
          this.updateMatchHud();
        }

        if (room.status === "finished" && !this.m.settled) {
          this.handleMatchFinished(room);
        }
      });
    }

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
    if (this.aiTurnTimer) {
      clearTimeout(this.aiTurnTimer);
      this.aiTurnTimer = null;
    }

    m.turn = turnRole;
    m.isAiming = false;
    m.draggingSlider = false;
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
      active: true
    };
    this.syncSliderUI();

    if (m.isBotMatch && turnRole === "p2" && !m.settled) {
      this.aiTurnTimer = setTimeout(() => {
        this.aiTakeTurn();
      }, 900);
    }
  }

  aiTakeTurn() {
    const m = this.m;
    if (!m || !m.isBotMatch || m.turn !== "p2" || m.isMoving || m.settled) return;

    const baseY = BOARD_CONFIG.p2BaselineY;
    const activeDiscs = m.discs.filter((d) => d.active);
    const pockets = getPockets();

    // Choose target disc (prioritize uncovered Queen if AI pocketed it, otherwise p2 pucks or any disc)
    let targets = activeDiscs.filter((d) => d.owner === "p2");
    if (m.queenState?.needsCover && m.queenState?.pocketedBy === "p2") {
      targets = activeDiscs.filter((d) => d.owner !== "queen");
    } else if (m.mode !== "Disc Pool" && !m.queenState?.pocketedBy && Math.random() < 0.25) {
      const q = activeDiscs.find((d) => d.owner === "queen");
      if (q) targets = [q];
    }
    if (targets.length === 0) targets = activeDiscs;

    const target = targets[Math.floor(Math.random() * targets.length)];

    // Pick nearest pocket to target and aim slightly behind target along pocket line
    let bestPocket = pockets[0];
    let bestPocketDist = Infinity;
    for (const pk of pockets) {
      const dist = Math.hypot(pk.x - target.x, pk.y - target.y);
      if (dist < bestPocketDist) {
        bestPocketDist = dist;
        bestPocket = pk;
      }
    }

    const dirX = target.x - bestPocket.x;
    const dirY = target.y - bestPocket.y;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dirLen;
    const uy = dirY / dirLen;

    // Ideal striker position behind target
    const idealX = target.x + ux * 42 + (Math.random() - 0.5) * 28;
    const sx = findValidStrikerX(idealX, baseY, m.discs);
    m.striker.x = sx;
    m.striker.y = baseY;
    this.syncSliderUI();

    const aimX = target.x + ux * (BOARD_CONFIG.puckRadius * 0.45) + (Math.random() - 0.5) * 5;
    const aimY = target.y + uy * (BOARD_CONFIG.puckRadius * 0.45) + (Math.random() - 0.5) * 5;

    const dx = aimX - sx;
    const dy = aimY - baseY;
    const angle = Math.atan2(dy, dx);
    const speedRatio = 0.58 + Math.random() * 0.32;
    const speed = Math.min(BOARD_CONFIG.maxStrikerSpeed * speedRatio, BOARD_CONFIG.maxStrikerSpeed);

    m.striker.vx = Number((Math.cos(angle) * speed).toFixed(4));
    m.striker.vy = Number((Math.sin(angle) * speed).toFixed(4));
    m.isMoving = true;
    m.renderer.spawnEffect(sx, baseY, "#ffa502", 8);
    SFX.play("strike");
  }

  pointerToLogical(e) {
    const canvas = document.getElementById("carrom-canvas");
    const rect = canvas.getBoundingClientRect();
    let lx = ((e.clientX - rect.left) / rect.width) * BOARD_CONFIG.size;
    let ly = ((e.clientY - rect.top) / rect.height) * BOARD_CONFIG.size;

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

    const maxKnobX = Math.max(0, track.clientWidth - 28);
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
      const maxKnobX = Math.max(1, rect.width - 28);
      const relX = Math.max(0, Math.min(maxKnobX, clientX - rect.left - 14));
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
      if (Math.hypot(pos.x - m.striker.x, pos.y - m.striker.y) <= 44) {
        m.isAiming = true;
        m.aimStart = { x: m.striker.x, y: m.striker.y };
        m.aimCurrent = pos;
      }
    };

    const onWindowMove = (e) => {
      const m = this.m;
      if (!m) return;
      if (m.draggingSlider) moveStrikerFromSlider(e.clientX);
      if (m.isAiming) m.aimCurrent = this.pointerToLogical(e);
    };

    const onWindowUp = async () => {
      const m = this.m;
      if (!m) return;
      m.draggingSlider = false;
      if (!m.isAiming) return;
      m.isAiming = false;

      if (!m.aimStart || !m.aimCurrent || m.turn !== m.role || m.isMoving) return;
      const dx = m.aimStart.x - m.aimCurrent.x;
      const dy = m.aimStart.y - m.aimCurrent.y;
      const pullDist = Math.hypot(dx, dy);

      if (pullDist > 12) {
        const clampedPull = Math.min(pullDist, BOARD_CONFIG.maxPullDist);
        const speed = Math.min(clampedPull * BOARD_CONFIG.powerMultiplier, BOARD_CONFIG.maxStrikerSpeed);
        const angle = Math.atan2(dy, dx);

        const svx = Number((Math.cos(angle) * speed).toFixed(4));
        const svy = Number((Math.sin(angle) * speed).toFixed(4));
        const sx = Number(m.striker.x.toFixed(2));
        const sy = Number(m.striker.y.toFixed(2));
        const ts = Date.now();

        m.striker.vx = svx;
        m.striker.vy = svy;
        m.isMoving = true;
        m.lastShotTs = ts;
        m.renderer.spawnEffect(sx, sy, "#ffa502", 8);
        SFX.play("strike");

        await MatchmakingService.publishShot(
          m.roomId,
          { sx, sy, svx, svy, by: m.role, ts },
          m.isBotMatch
        );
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
      btn.addEventListener("click", async () => {
        document.getElementById("chat-drawer")?.classList.add("hidden");
        const msg = btn.dataset.chat;
        const ts = Date.now();
        if (this.m) {
          this.m.lastChatTs = ts;
          this.showChatBubble(`You: ${msg}`);
          await MatchmakingService.publishChat(
            this.m.roomId,
            { text: msg, by: this.m.role, ts },
            this.m.isBotMatch
          );
          if (this.m.isBotMatch) {
            setTimeout(() => {
              if (this.m && !this.m.settled) {
                this.showChatBubble(`${this.m.oppMeta?.name || "AI"}: Good game! 🎯`);
              }
            }, 900);
          }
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
          await MatchmakingService.forfeitRoom(this.m.roomId, this.m.role, oppUid, this.m.isBotMatch);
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

        const canResolveLocally = m.turn === m.role || (m.isBotMatch && m.turn === "p2");
        if (canResolveLocally) {
          const outcome = resolveTurnOutcome({
            mode: m.mode,
            puckCount: m.puckCount,
            turnRole: m.turn,
            discs: m.discs,
            queenState: m.queenState,
            penaltyState: m.penaltyState,
            turnTracker: m.turnTracker,
            p1Uid: m.p1Uid,
            p2Uid: m.p2Uid
          });

          if (outcome.toastMessage) UI.showToast(outcome.toastMessage);

          m.discs = outcome.discs.map((d) => ({ ...d }));
          m.p1Score = outcome.p1Score;
          m.p2Score = outcome.p2Score;
          m.queenState = outcome.queenState;
          m.penaltyState = outcome.penaltyState;
          m.turn = outcome.turn;
          m.lastResolvedTs = Date.now();
          this.prepareTurnStriker(outcome.turn);
          this.updateMatchHud();

          if (outcome.status === "finished") {
            await MatchmakingService.publishResolvedTurn(
              m.roomId,
              {
                discs: outcome.discs,
                p1Score: outcome.p1Score,
                p2Score: outcome.p2Score,
                turn: outcome.turn,
                queenState: outcome.queenState,
                penaltyState: outcome.penaltyState,
                status: outcome.status,
                winnerRole: outcome.winnerRole,
                winnerUid: outcome.winnerUid,
                lastResolvedBy: m.turn
              },
              m.isBotMatch
            );
            await this.handleMatchFinished({
              status: "finished",
              winnerRole: outcome.winnerRole,
              winnerUid: outcome.winnerUid
            });
          } else {
            await MatchmakingService.publishResolvedTurn(
              m.roomId,
              {
                discs: outcome.discs,
                p1Score: outcome.p1Score,
                p2Score: outcome.p2Score,
                turn: outcome.turn,
                queenState: outcome.queenState,
                penaltyState: outcome.penaltyState,
                status: outcome.status,
                winnerRole: outcome.winnerRole,
                winnerUid: outcome.winnerUid,
                lastResolvedBy: m.turn
              },
              m.isBotMatch
            );
          }
        }
      }
    }

    m.renderer.render({
      discs: m.discs,
      striker: m.striker,
      isAiming: m.isAiming,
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
    if (!m || m.settled || room?.status !== "finished") return;
    m.settled = true;

    if (this.aiTurnTimer) {
      clearTimeout(this.aiTurnTimer);
      this.aiTurnTimer = null;
    }

    const matchKey = `${m.roomId}:${AuthService.profile?.uid || m.role}`;
    if (this.settledMatchKeys.has(matchKey)) return;
    this.settledMatchKeys.add(matchKey);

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
