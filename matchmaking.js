import {
  db,
  ref,
  get,
  set,
  update,
  remove,
  push,
  onValue,
  off,
  runTransaction,
  onDisconnect,
  serverTimestamp
} from "./firebase.js";
import { createInitialDiscs } from "./physics.js";
import { createAiOpponentProfile } from "./auth.js";

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

class MatchmakingManager {
  constructor() {
    this.activeQueueRef = null;
    this.activeQueueCb = null;
    this.activeRoomRef = null;
    this.activeRoomCb = null;
    this.invitesRef = null;
    this.invitesCb = null;
    this.friendsRef = null;
    this.friendsCb = null;
    this.requestsRef = null;
    this.requestsCb = null;
    this.cancelled = false;
  }

  buildRoomPayload({
    roomId,
    stage,
    mode,
    p1Profile,
    p2Profile,
    isPrivate = false,
    roomCode = null,
    isBotMatch = false
  }) {
    const puckCount = Number(stage?.puckCount || 6);
    const initialDiscs = createInitialDiscs(mode, puckCount);

    return {
      roomId,
      status: "playing",
      isBotMatch: Boolean(isBotMatch),
      mode: mode || "Disc Pool",
      stageId: stage?.id || "paris",
      stageName: stage?.name || "PARIS",
      prizeCoins: Number(stage?.prizeCoins || 400),
      entryFee: Number(stage?.entry || stage?.entryFee || 200),
      puckCount,
      isPrivate,
      roomCode,
      turn: "p1",
      p1Uid: p1Profile.uid,
      p2Uid: p2Profile.uid,
      p1Meta: {
        uid: p1Profile.uid,
        name: p1Profile.name || "Player 1",
        level: Number(p1Profile.level || 1),
        avatarSvg: p1Profile.avatarSvg || "",
        avatarFrame: p1Profile.avatarFrame || "frame-default",
        equippedStriker: p1Profile.equippedStriker || "redline",
        equippedPuck: p1Profile.equippedPuck || "candy"
      },
      p2Meta: {
        uid: p2Profile.uid,
        name: p2Profile.name || "Player 2",
        level: Number(p2Profile.level || 1),
        avatarSvg: p2Profile.avatarSvg || "",
        avatarFrame: p2Profile.avatarFrame || "frame-default",
        equippedStriker: p2Profile.equippedStriker || "redline",
        equippedPuck: p2Profile.equippedPuck || "candy",
        isBot: Boolean(isBotMatch || p2Profile.isBot)
      },
      p1Score: 0,
      p2Score: 0,
      queenState: {
        pocketedBy: null,
        needsCover: false,
        covered: false,
        coverWindowShots: 0
      },
      penaltyState: {
        p1: 0,
        p2: 0
      },
      discs: initialDiscs,
      shot: null,
      chat: null,
      lastResolvedBy: null,
      winnerUid: null,
      winnerRole: null,
      createdAt: serverTimestamp(),
      ts: Date.now()
    };
  }

  async cancelQuickMatch(queueKey, myUid) {
    this.cancelled = true;
    if (this.activeQueueRef && this.activeQueueCb) {
      off(this.activeQueueRef, "value", this.activeQueueCb);
    }
    this.activeQueueRef = null;
    this.activeQueueCb = null;

    if (queueKey && myUid) {
      await remove(ref(db, `matchmaking/${queueKey}/${myUid}`)).catch(() => {});
    }
  }

  async findQuickMatch({ myProfile, stage, mode, onStatus, fallbackDelayMs = 6000 }) {
    this.cancelled = false;
    const queueKey = `${mode.toLowerCase().replace(/\s+/g, "_")}_${stage.id}`;
    const uidA = myProfile.uid;
    const myQueueRef = ref(db, `matchmaking/${queueKey}/${uidA}`);

    await remove(myQueueRef).catch(() => {});
    await set(myQueueRef, {
      uid: uidA,
      name: myProfile.name,
      level: Number(myProfile.level || 1),
      avatarSvg: myProfile.avatarSvg || "",
      avatarFrame: myProfile.avatarFrame || "frame-default",
      equippedStriker: myProfile.equippedStriker || "redline",
      equippedPuck: myProfile.equippedPuck || "candy",
      roomId: null,
      role: null,
      joinedAt: Date.now()
    });
    await onDisconnect(myQueueRef).remove().catch(() => {});

    if (onStatus) onStatus("Searching for an online opponent...");

    return new Promise((resolve, reject) => {
      let settled = false;

      const cleanupQueue = async () => {
        if (this.activeQueueRef && this.activeQueueCb) {
          off(this.activeQueueRef, "value", this.activeQueueCb);
        }
        this.activeQueueRef = null;
        this.activeQueueCb = null;
        await remove(myQueueRef).catch(() => {});
      };

      const finish = async (result) => {
        if (settled) return;
        settled = true;
        clearInterval(pollTimer);
        clearTimeout(fallbackTimer);
        await cleanupQueue();
        resolve(result);
      };

      const fetchRoomWithRetry = async (roomId, attempts = 5) => {
        for (let i = 0; i < attempts; i++) {
          const snap = await get(ref(db, `rooms/${roomId}`));
          if (snap.exists()) return snap.val();
          await new Promise((r) => setTimeout(r, 150));
        }
        return null;
      };

      const onMyEntryChange = async (snap) => {
        if (settled || this.cancelled) return;
        const val = snap.val();
        if (val && val.roomId) {
          const roomData = await fetchRoomWithRetry(val.roomId);
          if (roomData && !settled && !this.cancelled) {
            const role = roomData.p1Uid === uidA ? "p1" : "p2";
            await finish({ roomId: val.roomId, role, roomData, isBotMatch: false });
          }
        }
      };

      this.activeQueueRef = myQueueRef;
      this.activeQueueCb = onMyEntryChange;
      onValue(myQueueRef, onMyEntryChange);

      const tryPairOpponent = async () => {
        if (settled || this.cancelled) return;
        try {
          const qSnap = await get(ref(db, `matchmaking/${queueKey}`));
          if (!qSnap.exists() || settled || this.cancelled) return;

          const entries = qSnap.val();
          const now = Date.now();
          const candidates = Object.values(entries).filter(
            (entry) =>
              entry &&
              entry.uid &&
              entry.uid !== uidA &&
              !entry.roomId &&
              now - Number(entry.joinedAt || now) < 60000
          );

          if (candidates.length === 0) return;

          candidates.sort((a, b) => a.uid.localeCompare(b.uid));
          const opponent = candidates[0];
          if (uidA.localeCompare(opponent.uid) > 0) {
            return;
          }

          const oppRef = ref(db, `matchmaking/${queueKey}/${opponent.uid}`);
          const newRoomRef = push(ref(db, "rooms"));
          const roomId = newRoomRef.key;
          const roomPayload = this.buildRoomPayload({
            roomId,
            stage,
            mode,
            p1Profile: myProfile,
            p2Profile: opponent,
            isBotMatch: false
          });

          // Create the room document first so p2 never reads a missing room
          await set(newRoomRef, roomPayload);

          const txResult = await runTransaction(oppRef, (currentOpp) => {
            if (!currentOpp || currentOpp.roomId) {
              return;
            }
            return {
              ...currentOpp,
              roomId,
              role: "p2"
            };
          });

          if (txResult.committed && txResult.snapshot.exists()) {
            await update(myQueueRef, { roomId, role: "p1" });
            await finish({ roomId, role: "p1", roomData: roomPayload, isBotMatch: false });
          } else {
            await remove(newRoomRef).catch(() => {});
          }
        } catch (err) {
          if (!settled) {
            clearInterval(pollTimer);
            clearTimeout(fallbackTimer);
            await cleanupQueue();
            reject(err);
          }
        }
      };

      tryPairOpponent();
      const pollTimer = setInterval(() => {
        if (settled || this.cancelled) {
          clearInterval(pollTimer);
          return;
        }
        tryPairOpponent();
      }, 1000);

      const fallbackTimer = setTimeout(async () => {
        if (settled || this.cancelled) return;
        if (onStatus) onStatus("No online opponent found — matching with AI Striker...");

        const aiProfile = createAiOpponentProfile(myProfile.level || 1);
        const roomId = `ai_room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const roomPayload = this.buildRoomPayload({
          roomId,
          stage,
          mode,
          p1Profile: myProfile,
          p2Profile: aiProfile,
          isBotMatch: true
        });

        await finish({
          roomId,
          role: "p1",
          roomData: roomPayload,
          isBotMatch: true
        });
      }, fallbackDelayMs);
    });
  }

  subscribeFriends(myUid, callback) {
    this.detachFriendsListener();
    if (!myUid) return;
    this.friendsRef = ref(db, `friends/${myUid}`);
    this.friendsCb = (snap) => {
      const val = snap.val();
      const ids = val ? Object.keys(val).filter((k) => Boolean(val[k])) : [];
      callback(ids);
    };
    onValue(this.friendsRef, this.friendsCb);
  }

  detachFriendsListener() {
    if (this.friendsRef && this.friendsCb) {
      off(this.friendsRef, "value", this.friendsCb);
    }
    this.friendsRef = null;
    this.friendsCb = null;
  }

  subscribeFriendRequests(myUid, callback) {
    this.detachRequestsListener();
    if (!myUid) return;
    this.requestsRef = ref(db, `friendRequests/${myUid}`);
    this.requestsCb = (snap) => {
      const val = snap.val();
      const list = val ? Object.values(val) : [];
      callback(list);
    };
    onValue(this.requestsRef, this.requestsCb);
  }

  detachRequestsListener() {
    if (this.requestsRef && this.requestsCb) {
      off(this.requestsRef, "value", this.requestsCb);
    }
    this.requestsRef = null;
    this.requestsCb = null;
  }

  async sendFriendRequest(fromProfile, targetUid) {
    if (!fromProfile?.uid || !targetUid || fromProfile.uid === targetUid) return;
    await set(ref(db, `friendRequests/${targetUid}/${fromProfile.uid}`), {
      fromUid: fromProfile.uid,
      fromName: fromProfile.name || "Player",
      fromLevel: Number(fromProfile.level || 1),
      fromAvatarSvg: fromProfile.avatarSvg || "",
      fromFrame: fromProfile.avatarFrame || "frame-default",
      createdAt: Date.now()
    });
  }

  async acceptFriendRequest(myUid, fromUid) {
    if (!myUid || !fromUid) return;
    await set(ref(db, `friends/${myUid}/${fromUid}`), true);
    await set(ref(db, `friends/${fromUid}/${myUid}`), true);
    await remove(ref(db, `friendRequests/${myUid}/${fromUid}`)).catch(() => {});
  }

  async declineFriendRequest(myUid, fromUid) {
    if (!myUid || !fromUid) return;
    await remove(ref(db, `friendRequests/${myUid}/${fromUid}`)).catch(() => {});
  }

  async removeFriend(myUid, friendUid) {
    if (!myUid || !friendUid) return;
    await remove(ref(db, `friends/${myUid}/${friendUid}`)).catch(() => {});
    await remove(ref(db, `friends/${friendUid}/${myUid}`)).catch(() => {});
  }

  async createPrivateRoom({ myProfile, stage, mode }) {
    const roomCode = generateRoomCode();
    const newRoomRef = push(ref(db, "rooms"));
    const roomId = newRoomRef.key;

    const payload = {
      roomId,
      roomCode,
      isPrivate: true,
      isBotMatch: false,
      status: "waiting",
      mode: mode || "Disc Pool",
      stageId: stage?.id || "paris",
      stageName: stage?.name || "PRIVATE ROOM",
      prizeCoins: Number(stage?.prizeCoins || 400),
      entryFee: Number(stage?.entry || stage?.entryFee || 200),
      puckCount: Number(stage?.puckCount || 6),
      turn: "p1",
      p1Uid: myProfile.uid,
      p2Uid: null,
      p1Meta: {
        uid: myProfile.uid,
        name: myProfile.name,
        level: Number(myProfile.level || 1),
        avatarSvg: myProfile.avatarSvg || "",
        avatarFrame: myProfile.avatarFrame || "frame-default",
        equippedStriker: myProfile.equippedStriker || "redline",
        equippedPuck: myProfile.equippedPuck || "candy"
      },
      p2Meta: null,
      p1Score: 0,
      p2Score: 0,
      queenState: { pocketedBy: null, needsCover: false, covered: false, coverWindowShots: 0 },
      penaltyState: { p1: 0, p2: 0 },
      discs: createInitialDiscs(mode || "Disc Pool", Number(stage?.puckCount || 6)),
      shot: null,
      chat: null,
      lastResolvedBy: null,
      winnerUid: null,
      winnerRole: null,
      createdAt: serverTimestamp(),
      ts: Date.now()
    };

    await set(newRoomRef, payload);
    await set(ref(db, `roomCodes/${roomCode}`), { roomId, createdAt: Date.now() });
    await onDisconnect(ref(db, `roomCodes/${roomCode}`)).remove().catch(() => {});

    return { roomId, roomCode, roomData: payload };
  }

  async cancelPrivateRoom(roomId, roomCode) {
    this.detachRoomListener();
    if (roomCode) {
      await remove(ref(db, `roomCodes/${roomCode}`)).catch(() => {});
    }
    if (roomId) {
      await remove(ref(db, `rooms/${roomId}`)).catch(() => {});
    }
  }

  async joinPrivateRoom({ roomCode, myProfile }) {
    const cleanCode = String(roomCode || "").trim().toUpperCase();
    if (cleanCode.length < 4) throw new Error("Enter a valid room code.");

    const codeSnap = await get(ref(db, `roomCodes/${cleanCode}`));
    if (!codeSnap.exists()) throw new Error("Room code not found or expired.");

    const { roomId } = codeSnap.val();
    const roomRef = ref(db, `rooms/${roomId}`);
    const p2Meta = {
      uid: myProfile.uid,
      name: myProfile.name,
      level: Number(myProfile.level || 1),
      avatarSvg: myProfile.avatarSvg || "",
      avatarFrame: myProfile.avatarFrame || "frame-default",
      equippedStriker: myProfile.equippedStriker || "redline",
      equippedPuck: myProfile.equippedPuck || "candy"
    };

    let joinedRoom = null;
    const tx = await runTransaction(roomRef, (current) => {
      if (!current) return;
      if (current.status !== "waiting" || current.p2Uid) return;
      if (current.p1Uid === myProfile.uid) return;
      joinedRoom = {
        ...current,
        p2Uid: myProfile.uid,
        p2Meta,
        status: "playing",
        ts: Date.now()
      };
      return joinedRoom;
    });

    if (!tx.committed || !joinedRoom) {
      throw new Error("Room is already full, expired, or invalid.");
    }

    await remove(ref(db, `roomCodes/${cleanCode}`)).catch(() => {});

    return {
      roomId,
      role: "p2",
      roomData: joinedRoom
    };
  }

  async sendFriendChallenge({ fromProfile, targetUid, stage, mode = "Disc Pool" }) {
    const newRoomRef = push(ref(db, "rooms"));
    const roomId = newRoomRef.key;

    const waitingRoom = {
      roomId,
      isPrivate: true,
      isBotMatch: false,
      status: "waiting",
      mode,
      stageId: stage?.id || "paris",
      stageName: stage?.name || "FRIENDLY",
      prizeCoins: Number(stage?.prizeCoins || 400),
      entryFee: Number(stage?.entry || 200),
      puckCount: Number(stage?.puckCount || 6),
      turn: "p1",
      p1Uid: fromProfile.uid,
      p2Uid: targetUid,
      p1Meta: {
        uid: fromProfile.uid,
        name: fromProfile.name,
        level: Number(fromProfile.level || 1),
        avatarSvg: fromProfile.avatarSvg || "",
        avatarFrame: fromProfile.avatarFrame || "frame-default",
        equippedStriker: fromProfile.equippedStriker || "redline",
        equippedPuck: fromProfile.equippedPuck || "candy"
      },
      p2Meta: null,
      p1Score: 0,
      p2Score: 0,
      queenState: { pocketedBy: null, needsCover: false, covered: false, coverWindowShots: 0 },
      penaltyState: { p1: 0, p2: 0 },
      discs: createInitialDiscs(mode, Number(stage?.puckCount || 6)),
      shot: null,
      chat: null,
      lastResolvedBy: null,
      winnerUid: null,
      winnerRole: null,
      createdAt: serverTimestamp(),
      ts: Date.now()
    };

    await set(newRoomRef, waitingRoom);

    const inviteRef = push(ref(db, `invites/${targetUid}`));
    await set(inviteRef, {
      inviteId: inviteRef.key,
      roomId,
      fromUid: fromProfile.uid,
      fromName: fromProfile.name,
      fromLevel: Number(fromProfile.level || 1),
      fromAvatarSvg: fromProfile.avatarSvg || "",
      mode,
      stageName: stage?.name || "PARIS",
      prizeCoins: Number(stage?.prizeCoins || 400),
      entryFee: Number(stage?.entry || 200),
      createdAt: Date.now()
    });
    await onDisconnect(inviteRef).remove().catch(() => {});

    return { roomId, inviteId: inviteRef.key, roomData: waitingRoom };
  }

  async acceptFriendInvite({ myProfile, invite }) {
    const roomRef = ref(db, `rooms/${invite.roomId}`);
    const snap = await get(roomRef);
    if (!snap.exists()) {
      await remove(ref(db, `invites/${myProfile.uid}/${invite.inviteId}`)).catch(() => {});
      throw new Error("Match invite expired.");
    }

    const roomData = snap.val();
    const p2Meta = {
      uid: myProfile.uid,
      name: myProfile.name,
      level: Number(myProfile.level || 1),
      avatarSvg: myProfile.avatarSvg || "",
      avatarFrame: myProfile.avatarFrame || "frame-default",
      equippedStriker: myProfile.equippedStriker || "redline",
      equippedPuck: myProfile.equippedPuck || "candy"
    };

    await update(roomRef, {
      p2Uid: myProfile.uid,
      p2Meta,
      status: "playing",
      ts: Date.now()
    });
    await remove(ref(db, `invites/${myProfile.uid}/${invite.inviteId}`)).catch(() => {});

    return {
      roomId: invite.roomId,
      role: "p2",
      roomData: { ...roomData, p2Uid: myProfile.uid, p2Meta, status: "playing" }
    };
  }

  async declineFriendInvite(myUid, invite) {
    const inviteId = typeof invite === "string" ? invite : invite?.inviteId;
    const roomId = typeof invite === "object" ? invite?.roomId : null;
    if (roomId) {
      await update(ref(db, `rooms/${roomId}`), { status: "declined", ts: Date.now() }).catch(() => {});
    }
    if (myUid && inviteId) {
      await remove(ref(db, `invites/${myUid}/${inviteId}`)).catch(() => {});
    }
  }

  subscribeInvites(myUid, callback) {
    this.detachInvitesListener();
    if (!myUid) return;
    this.invitesRef = ref(db, `invites/${myUid}`);
    this.invitesCb = (snap) => {
      const val = snap.val();
      const list = val ? Object.values(val) : [];
      callback(list);
    };
    onValue(this.invitesRef, this.invitesCb);
  }

  detachInvitesListener() {
    if (this.invitesRef && this.invitesCb) {
      off(this.invitesRef, "value", this.invitesCb);
    }
    this.invitesRef = null;
    this.invitesCb = null;
  }

  subscribeRoom(roomId, callback) {
    this.detachRoomListener();
    this.activeRoomRef = ref(db, `rooms/${roomId}`);
    this.activeRoomCb = (snap) => {
      if (snap.exists()) {
        callback(snap.val());
      }
    };
    onValue(this.activeRoomRef, this.activeRoomCb);
  }

  detachRoomListener() {
    if (this.activeRoomRef && this.activeRoomCb) {
      off(this.activeRoomRef, "value", this.activeRoomCb);
    }
    this.activeRoomRef = null;
    this.activeRoomCb = null;
  }

  async publishShot(roomId, shotPayload, isBotMatch = false) {
    if (isBotMatch) return;
    await update(ref(db, `rooms/${roomId}`), {
      shot: shotPayload,
      ts: Date.now()
    }).catch(() => {});
  }

  async publishChat(roomId, chatPayload, isBotMatch = false) {
    if (isBotMatch) return;
    await update(ref(db, `rooms/${roomId}`), {
      chat: chatPayload
    }).catch(() => {});
  }

  async publishResolvedTurn(roomId, resolvedPayload, isBotMatch = false) {
    if (isBotMatch) return;
    await update(ref(db, `rooms/${roomId}`), {
      ...resolvedPayload,
      shot: null,
      ts: Date.now()
    }).catch(() => {});
  }

  async forfeitRoom(roomId, myRole, opponentUid, isBotMatch = false) {
    if (isBotMatch) return;
    const winnerRole = myRole === "p1" ? "p2" : "p1";
    await update(ref(db, `rooms/${roomId}`), {
      status: "finished",
      winnerRole,
      winnerUid: opponentUid || null,
      shot: null,
      ts: Date.now()
    }).catch(() => {});
  }
}

export const MatchmakingService = new MatchmakingManager();
