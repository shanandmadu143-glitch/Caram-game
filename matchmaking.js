import {
  ref,
  get,
  set,
  update,
  remove,
  push,
  onValue,
  off,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { db } from "./firebase.js";
import { buildInitialRack } from "./physics.js";

export function addFriendRelation(myUid, targetUid) {
  if (!myUid || !targetUid || myUid === targetUid) return Promise.resolve();
  return set(ref(db, `friends/${myUid}/${targetUid}`), { addedAt: Date.now() }).catch(() => {});
}

export function sendGameInvite({ fromProfile, targetPlayer, mode, stage }) {
  const roomId = `room_${fromProfile.uid.slice(0, 6)}_${targetPlayer.uid.slice(0, 6)}_${Date.now()}`;
  const rack = buildInitialRack(mode, stage);
  const roomPayload = {
    roomId,
    mode,
    stageId: stage.id,
    pot: stage.reward,
    p1Uid: fromProfile.uid,
    p1Name: fromProfile.name,
    p1Avatar: fromProfile.avatar || "pirate",
    p1Frame: fromProfile.frame || "gold",
    p2Uid: targetPlayer.uid,
    p2Name: targetPlayer.name,
    p2Avatar: targetPlayer.avatar || "ace",
    p2Frame: targetPlayer.frame || "gold",
    status: "waiting_accept",
    turn: "p1",
    p1Score: 0,
    p2Score: 0,
    strikerX: 300,
    discs: rack.discs,
    shot: null,
    winnerRole: null,
    updatedAt: Date.now()
  };

  return Promise.all([
    set(ref(db, `rooms/${roomId}`), roomPayload),
    push(ref(db, `invites/${targetPlayer.uid}`), {
      fromUid: fromProfile.uid,
      fromName: fromProfile.name,
      fromAvatar: fromProfile.avatar || "pirate",
      fromFrame: fromProfile.frame || "gold",
      fromCountry: fromProfile.country || "LK",
      roomId,
      mode,
      stageId: stage.id,
      reward: stage.reward,
      status: "pending",
      sentAt: Date.now()
    })
  ])
    .then(() => ({ roomId, rack }))
    .catch(() => ({ roomId, rack }));
}

export async function acceptGameInvite(invite, myProfile) {
  await update(ref(db, `invites/${myProfile.uid}/${invite.id}`), { status: "accepted" }).catch(() => {});
  await update(ref(db, `rooms/${invite.roomId}`), {
    p2Uid: myProfile.uid,
    p2Name: myProfile.name,
    p2Avatar: myProfile.avatar || "ace",
    p2Frame: myProfile.frame || "gold",
    status: "playing",
    updatedAt: Date.now()
  }).catch(() => {});
}

export async function declineGameInvite(myUid, inviteId) {
  await update(ref(db, `invites/${myUid}/${inviteId}`), { status: "declined" }).catch(() => {});
}

export async function createPrivateRoomCode(myProfile, mode, stage) {
  const code = String(Math.floor(100000 + Math.random() * 899999));
  const rack = buildInitialRack(mode, stage);
  const roomRef = ref(db, `rooms/${code}`);
  await set(roomRef, {
    code,
    roomId: code,
    mode,
    stageId: stage.id,
    pot: stage.reward,
    p1Uid: myProfile.uid,
    p1Name: myProfile.name,
    p1Avatar: myProfile.avatar || "pirate",
    p1Frame: myProfile.frame || "gold",
    p2Uid: null,
    p2Name: null,
    p2Avatar: null,
    p2Frame: null,
    status: "waiting",
    turn: "p1",
    p1Score: 0,
    p2Score: 0,
    strikerX: 300,
    discs: rack.discs,
    shot: null,
    winnerRole: null,
    createdAt: Date.now()
  }).catch(() => {});
  return { code, roomRef };
}

export async function joinPrivateRoomCode(code, myProfile) {
  const roomRef = ref(db, `rooms/${code}`);
  const snap = await get(roomRef).catch(() => null);
  if (!snap || !snap.exists()) return null;
  const data = snap.val();
  await update(roomRef, {
    p2Uid: myProfile.uid,
    p2Name: myProfile.name,
    p2Avatar: myProfile.avatar || "ace",
    p2Frame: myProfile.frame || "gold",
    status: "playing",
    updatedAt: Date.now()
  }).catch(() => {});
  return { ...data, roomRef };
}

export async function runQuickMatchmaking({ myProfile, mode, stage, onMatched, onBotFallback }) {
  const queueKey = `${mode}_${stage.id}`;
  const myQueueRef = ref(db, `matchmaking/${queueKey}/${myProfile.uid}`);
  const queuePoolRef = ref(db, `matchmaking/${queueKey}`);
  let settled = false;
  let fallbackTimer = null;

  const cleanup = () => {
    if (fallbackTimer) clearTimeout(fallbackTimer);
    off(queuePoolRef);
    remove(myQueueRef).catch(() => {});
  };

  try {
    await set(myQueueRef, {
      uid: myProfile.uid,
      name: myProfile.name,
      avatar: myProfile.avatar || "pirate",
      frame: myProfile.frame || "gold",
      country: myProfile.country || "LK",
      roomId: null,
      joinedAt: Date.now()
    });
    onDisconnect(myQueueRef).remove().catch(() => {});

    const poolSnap = await get(queuePoolRef);
    const pool = poolSnap.val() || {};
    const candidate = Object.values(pool).find((p) => p && p.uid && p.uid !== myProfile.uid && !p.roomId);

    if (candidate) {
      settled = true;
      const roomId = `mm_${candidate.uid.slice(0, 6)}_${myProfile.uid.slice(0, 6)}_${Date.now()}`;
      const rack = buildInitialRack(mode, stage);
      await set(ref(db, `rooms/${roomId}`), {
        roomId,
        mode,
        stageId: stage.id,
        pot: stage.reward,
        p1Uid: candidate.uid,
        p1Name: candidate.name,
        p1Avatar: candidate.avatar || "ace",
        p1Frame: candidate.frame || "gold",
        p2Uid: myProfile.uid,
        p2Name: myProfile.name,
        p2Avatar: myProfile.avatar || "pirate",
        p2Frame: myProfile.frame || "gold",
        status: "playing",
        turn: "p1",
        p1Score: 0,
        p2Score: 0,
        strikerX: 300,
        discs: rack.discs,
        shot: null,
        winnerRole: null,
        createdAt: Date.now()
      });

      // Notify both queued entries with the roomId
      await Promise.all([
        update(ref(db, `matchmaking/${queueKey}/${candidate.uid}`), { roomId }),
        update(myQueueRef, { roomId })
      ]);

      setTimeout(cleanup, 400);
      onMatched({
        roomId,
        role: "p2",
        opponent: {
          uid: candidate.uid,
          name: candidate.name,
          avatar: candidate.avatar || "ace",
          frame: candidate.frame || "gold",
          country: candidate.country || "IN"
        }
      });
      return { cancel: cleanup };
    }
  } catch (e) {
    console.warn("Matchmaking RTDB notice:", e);
  }

  // Watch my queue entry for when a newcomer pairs with us
  onValue(myQueueRef, (snap) => {
    if (settled) return;
    const myEntry = snap.val();
    if (myEntry && myEntry.roomId) {
      settled = true;
      const assignedRoomId = myEntry.roomId;
      cleanup();
      get(ref(db, `rooms/${assignedRoomId}`))
        .then((rSnap) => {
          const rData = rSnap.val() || {};
          onMatched({
            roomId: assignedRoomId,
            role: "p1",
            opponent: {
              uid: rData.p2Uid || "guest",
              name: rData.p2Name || "Opponent",
              avatar: rData.p2Avatar || "ace",
              frame: rData.p2Frame || "gold"
            }
          });
        })
        .catch(() => {});
    }
  });

  // Fallback to Bot if no human joins within 3.5s
  fallbackTimer = setTimeout(() => {
    if (settled) return;
    settled = true;
    cleanup();
    onBotFallback();
  }, 3500);

  return { cancel: cleanup };
}

export function subscribeToRoom(roomId, onUpdate) {
  const roomRef = ref(db, `rooms/${roomId}`);
  const handler = (snap) => {
    if (snap.exists()) {
      onUpdate(snap.val());
    }
  };
  onValue(roomRef, handler);
  return {
    roomRef,
    unsubscribe: () => off(roomRef, "value", handler)
  };
}

export function writeRoomUpdate(roomId, payload) {
  if (!roomId) return Promise.resolve();
  return update(ref(db, `rooms/${roomId}`), { ...payload, updatedAt: Date.now() }).catch(() => {});
}
