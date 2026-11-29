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
    this.cancelled = false;
  }

  buildRoomPayload({ roomId, stage, mode, p1Profile, p2Profile, isPrivate = false, roomCode = null }) {
    const puckCount = Number(stage?.puckCount || 6);
    const initialDiscs = createInitialDiscs(mode, puckCount);

    return {
      roomId,
      status: "playing",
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
        equippedPuck: p2Profile.equippedPuck || "candy"
      },
      p1Score: 0,
      p2Score: 0,
      queenState: {
        pocketedBy: null,
        needsCover: false,
        covered: false
      },
      discs: initialDiscs,
      shot: null,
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

  /**
   * Real-time Quick Matchmaking:
   * - Registers `matchmaking/{queueKey}/{uidA}` with `onDisconnect().remove()`
   * - Scans for an open human opponent `uidB` and claims via transaction
   * - Creates `/rooms/{roomId}` with `turn: "p1"`, `p1Uid: uidA`, `p2Uid: uidB`, `status: "playing"`
   * - Writes `roomId` to both `matchmaking/{queueKey}/{uidA}/roomId` and `matchmaking/{queueKey}/{uidB}/roomId`
   */
  async findQuickMatch({ myProfile, stage, mode, onStatus }) {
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
    await onDisconnect(myQueueRef).remove();

    if (onStatus) onStatus("Searching for online players...");

    return new Promise((resolve, reject) => {
      let settled = false;

      const finish = async (result) => {
        if (settled) return;
        settled = true;
        if (this.activeQueueRef && this.activeQueueCb) {
          off(this.activeQueueRef, "value", this.activeQueueCb);
        }
        this.activeQueueRef = null;
        this.activeQueueCb = null;
        setTimeout(() => remove(myQueueRef).catch(() => {}), 1500);
        resolve(result);
      };

      // Listen on own queue entry so Player B immediately enters when Player A writes roomId
      const onMyEntryChange = async (snap) => {
        if (settled || this.cancelled) return;
        const val = snap.val();
        if (val && val.roomId) {
          const roomSnap = await get(ref(db, `rooms/${val.roomId}`));
          if (roomSnap.exists()) {
            const roomData = roomSnap.val();
            const role = roomData.p1Uid === uidA ? "p1" : "p2";
            await finish({ roomId: val.roomId, role, roomData });
          }
        }
      };

      this.activeQueueRef = myQueueRef;
      this.activeQueueCb = onMyEntryChange;
      onValue(myQueueRef, onMyEntryChange);

      // Scan queue for waiting opponent uidB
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

          // Deterministic tie-breaker: smaller uid initiates pairing to prevent dual room creation
          candidates.sort((a, b) => a.uid.localeCompare(b.uid));
          const opponent = candidates[0];
          if (uidA.localeCompare(opponent.uid) > 0) {
            return; // Let opponent initiate transaction so there's zero race condition
          }

          const oppRef = ref(db, `matchmaking/${queueKey}/${opponent.uid}`);
          const newRoomRef = push(ref(db, "rooms"));
          const roomId = newRoomRef.key;

          const txResult = await runTransaction(oppRef, (currentOpp) => {
            if (!currentOpp || currentOpp.roomId) {
              return; // Abort: opponent already matched or left
            }
            return {
              ...currentOpp,
              roomId,
              role: "p2"
            };
          });

          if (txResult.committed && txResult.snapshot.exists()) {
            const roomPayload = this.buildRoomPayload({
              roomId,
              stage,
              mode,
              p1Profile: myProfile,
              p2Profile: opponent
            });

            await set(newRoomRef, roomPayload);
            await update(myQueueRef, { roomId, role: "p1" });
            await finish({ roomId, role: "p1", roomData: roomPayload });
          }
        } catch (err) {
          if (!settled) reject(err);
        }
      };

      tryPairOpponent();
      const pollTimer = setInterval(() => {
        if (settled || this.cancelled) {
          clearInterval(pollTimer);
          return;
        }
        tryPairOpponent();
      }, 1100);
    });
  }

  /**
   * Create a Private Room with a 6-character code
   */
  async createPrivateRoom({ myProfile, stage, mode }) {
    const roomCode = generateRoomCode();
    const newRoomRef = push(ref(db, "rooms"));
    const roomId = newRoomRef.key;

    const payload = {
      roomId,
      roomCode,
      isPrivate: true,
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
      queenState: { pocketedBy: null, needsCover: false, covered: false },
      discs: createInitialDiscs(mode || "Disc Pool", Number(stage?.puckCount || 6)),
      shot: null,
      lastResolvedBy: null,
      winnerUid: null,
      winnerRole: null,
      createdAt: serverTimestamp(),
      ts: Date.now()
    };

    await set(newRoomRef, payload);
    await set(ref(db, `roomCodes/${roomCode}`), { roomId, createdAt: Date.now() });
    await onDisconnect(ref(db, `roomCodes/${roomCode}`)).remove();

    return { roomId, roomCode, roomData: payload };
  }

  /**
   * Join an existing Private Room by 6-character code
   */
  async joinPrivateRoom({ roomCode, myProfile }) {
    const cleanCode = String(roomCode || "").trim().toUpperCase();
    if (cleanCode.length < 4) throw new Error("Enter a valid room code.");

    const codeSnap = await get(ref(db, `roomCodes/${cleanCode}`));
    if (!codeSnap.exists()) throw new Error("Room code not found or expired.");

    const { roomId } = codeSnap.val();
    const roomRef = ref(db, `rooms/${roomId}`);
    const roomSnap = await get(roomRef);
    if (!roomSnap.exists()) throw new Error("Room no longer exists.");

    const roomData = roomSnap.val();
    if (roomData.status !== "waiting" || roomData.p2Uid) {
      throw new Error("Room is already full or in progress.");
    }
    if (roomData.p1Uid === myProfile.uid) {
      throw new Error("You cannot join your own room.");
    }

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
    await remove(ref(db, `roomCodes/${cleanCode}`)).catch(() => {});

    return {
      roomId,
      role: "p2",
      roomData: { ...roomData, p2Uid: myProfile.uid, p2Meta, status: "playing" }
    };
  }

  /**
   * Send direct challenge invite to a friend (`invites/{targetUid}/{inviteId}`)
   */
  async sendFriendChallenge({ fromProfile, targetUid, stage, mode = "Disc Pool" }) {
    const newRoomRef = push(ref(db, "rooms"));
    const roomId = newRoomRef.key;

    const waitingRoom = {
      roomId,
      isPrivate: true,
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
      queenState: { pocketedBy: null, needsCover: false, covered: false },
      discs: createInitialDiscs(mode, Number(stage?.puckCount || 6)),
      shot: null,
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
    await onDisconnect(inviteRef).remove();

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

  async declineFriendInvite(myUid, inviteId) {
    if (!myUid || !inviteId) return;
    await remove(ref(db, `invites/${myUid}/${inviteId}`)).catch(() => {});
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

  async publishShot(roomId, shotPayload) {
    await update(ref(db, `rooms/${roomId}`), {
      shot: shotPayload,
      ts: Date.now()
    });
  }

  async publishResolvedTurn(roomId, resolvedPayload) {
    await update(ref(db, `rooms/${roomId}`), {
      ...resolvedPayload,
      shot: null,
      ts: Date.now()
    });
  }

  async forfeitRoom(roomId, myRole, opponentUid) {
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
