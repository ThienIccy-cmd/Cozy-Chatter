import { useCallback, useEffect, useMemo, useState } from "react";
import { currentUser } from "../data/session";
import { VOICE_SEED } from "../data/voice";

const SPEAK_EVERY_MS = 2200;

// Voice / video room state.
// UI only: there is no audio, camera or screen capture behind it yet, and the
// "who is speaking" highlight is simulated. Replace the setters with WebRTC /
// signalling calls when a backend exists.
export function useVoice() {
  const [session, setSession] = useState(null); // { serverId, channelId, channelName }
  const [others, setOthers] = useState([]); // [{ id, muted }]
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [sharing, setSharing] = useState(null); // { title, quality, fps }
  const [speakingId, setSpeakingId] = useState(null);
  const [userSettings, setUserSettings] = useState({}); // id -> { volume, muted }

  const resetCall = useCallback(() => {
    setMuted(false);
    setDeafened(false);
    setCameraOn(false);
    setSharing(null);
    setSpeakingId(null);
    setUserSettings({});
  }, []);

  const join = useCallback((serverId, channel) => {
    resetCall();
    setSession({ type: "server", serverId, channelId: channel.id, channelName: channel.name });
    setOthers(VOICE_SEED.map((person) => ({ ...person })));
    setSpeakingId("minh");
  }, [resetCall]);

  const joinDm = useCallback((dmId, userId, name, video = false) => {
    resetCall();
    setSession({ type: "dm", dmId, userId, channelName: name });
    setOthers([{ id: userId, muted: false }]);
    setCameraOn(video);
  }, [resetCall]);

  const leave = useCallback(() => {
    setSession(null);
    setOthers([]);
    setSharing(null);
    setCameraOn(false);
    setSpeakingId(null);
  }, []);

  // Pretend somebody new starts talking every couple of seconds
  useEffect(() => {
    if (!session) return undefined;
    const timer = setInterval(() => {
      const talkers = others.filter((person) => !person.muted);
      const next = Math.random() < 0.25 ? null : talkers[Math.floor(Math.random() * talkers.length)]?.id ?? null;
      setSpeakingId(next);
    }, SPEAK_EVERY_MS);
    return () => clearInterval(timer);
  }, [session, others]);

  const toggleMute = useCallback(() => setMuted((value) => !value), []);
  // Deafening silences the mic as well, like most voice apps
  const toggleDeafen = useCallback(() => setDeafened((value) => !value), []);
  const toggleCamera = useCallback(() => setCameraOn((value) => !value), []);

  const startShare = useCallback((options) => setSharing(options), []);
  const stopShare = useCallback(() => setSharing(null), []);

  const setUserVolume = useCallback((id, volume) => {
    setUserSettings((all) => ({ ...all, [id]: { volume: 100, muted: false, ...all[id], volume } }));
  }, []);

  const toggleLocalMute = useCallback((id) => {
    setUserSettings((all) => {
      const current = { volume: 100, muted: false, ...all[id] };
      return { ...all, [id]: { ...current, muted: !current.muted } };
    });
  }, []);

  const selfMuted = muted || deafened;

  // You sit second in the grid, like in the design
  const participants = useMemo(() => {
    if (!session) return [];
    const self = { id: currentUser.id, muted: selfMuted, self: true };
    return [...others.slice(0, 1), self, ...others.slice(1)];
  }, [session, others, selfMuted]);

  return {
    session,
    participants,
    speakingId,
    muted,
    deafened,
    selfMuted,
    cameraOn,
    sharing,
    userSettings,
    join,
    joinDm,
    leave,
    toggleMute,
    toggleDeafen,
    toggleCamera,
    startShare,
    stopShare,
    setUserVolume,
    toggleLocalMute,
  };
}
