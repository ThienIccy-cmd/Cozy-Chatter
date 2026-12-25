import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { currentUser } from "../data/session";
import { requireSupabase, supabase } from "../lib/supabase";
import { usePreferences } from "./usePreferences";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

export const SHARE_QUALITY = {
  "720p30": { width: 1280, height: 720, fps: 30, bitrate: 2_500_000 },
  "1080p30": { width: 1920, height: 1080, fps: 30, bitrate: 4_500_000 },
  "1080p60": { width: 1920, height: 1080, fps: 60, bitrate: 8_000_000 },
};

export function useVoice() {
  const [prefs] = usePreferences();
  const [session, setSession] = useState(null);
  const [others, setOthers] = useState([]);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [sharing, setSharing] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const [userSettings, setUserSettings] = useState({});
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [remoteScreenStreams, setRemoteScreenStreams] = useState({});
  const [remoteScreenSharingIds, setRemoteScreenSharingIds] = useState([]);
  const [screenStream, setScreenStream] = useState(null);
  const [error, setError] = useState(null);

  const channelRef = useRef(null);
  const streamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const pendingCandidatesRef = useRef(new Map());
  const remoteStreamsRef = useRef(new Map());
  const remoteScreenStreamsRef = useRef(new Map());
  const audioContextRef = useRef(null);
  const analysersRef = useRef(new Map());
  const remoteMediaRef = useRef(new Map()); // peerId -> Map(streamId -> MediaStream)
  const screenIdRef = useRef(new Map()); // peerId -> id of the stream that is their screen
  const makingOfferRef = useRef(new Set());
  const ignoredOfferRef = useRef(new Set());
  const cameraBusyRef = useRef(false);
  const qualityRef = useRef("1080p30");
  const [quality, setQualityState] = useState("1080p30");

  const connectAnalyser = useCallback((id, stream) => {
    if (!stream?.getAudioTracks().length) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    const old = analysersRef.current.get(id);
    old?.source.disconnect();

    const context = audioContextRef.current ?? new AudioContextClass();
    audioContextRef.current = context;
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    analysersRef.current.set(id, {
      source,
      analyser,
      data: new Uint8Array(analyser.fftSize),
    });
  }, []);

  // Sort a peer's incoming streams into camera/voice and screen. Safe to call again whenever
  // tracks or the screen id change, so the order of signals and tracks does not matter.
  const publishRemote = useCallback((id) => {
    const streams = [...(remoteMediaRef.current.get(id)?.values() ?? [])]
      .filter((stream) => stream.getTracks().length);
    const screenId = screenIdRef.current.get(id);
    const screen = streams.find((stream) => stream.id === screenId);
    const voice = streams.find((stream) => stream.id !== screenId);

    if (voice) {
      // Audio can arrive after video on the same stream, so also connect when still missing
      if (remoteStreamsRef.current.get(id) !== voice || !analysersRef.current.has(id)) connectAnalyser(id, voice);
      remoteStreamsRef.current.set(id, voice);
    } else {
      remoteStreamsRef.current.delete(id);
    }
    if (screen) remoteScreenStreamsRef.current.set(id, screen);
    else remoteScreenStreamsRef.current.delete(id);

    setRemoteStreams(Object.fromEntries(remoteStreamsRef.current));
    setRemoteScreenStreams(Object.fromEntries(remoteScreenStreamsRef.current));
    setRemoteScreenSharingIds([...screenIdRef.current.keys()]);
  }, [connectAnalyser]);

  const setScreenId = useCallback((id, streamId) => {
    screenIdRef.current.set(id, streamId);
    publishRemote(id);
  }, [publishRemote]);

  const removeRemoteScreenStream = useCallback((id) => {
    remoteMediaRef.current.get(id)?.delete(screenIdRef.current.get(id));
    screenIdRef.current.delete(id);
    publishRemote(id);
  }, [publishRemote]);

  const removePeer = useCallback((id) => {
    const peer = peersRef.current.get(id);
    peersRef.current.delete(id);
    peer?.close();
    pendingCandidatesRef.current.delete(id);
    makingOfferRef.current.delete(id);
    ignoredOfferRef.current.delete(id);
    remoteMediaRef.current.delete(id);
    screenIdRef.current.delete(id);
    publishRemote(id);
    setOthers((all) => all.filter((person) => person.id !== id));

    const analyser = analysersRef.current.get(id);
    analyser?.source.disconnect();
    analysersRef.current.delete(id);
  }, [publishRemote]);

  const cleanupCall = useCallback(() => {
    if (channelRef.current && supabase) {
      void supabase.removeChannel(channelRef.current);
    }
    channelRef.current = null;

    peersRef.current.forEach((peer) => peer.close());
    peersRef.current.clear();
    pendingCandidatesRef.current.clear();
    remoteStreamsRef.current.clear();
    remoteScreenStreamsRef.current.clear();
    remoteMediaRef.current.clear();
    screenIdRef.current.clear();
    makingOfferRef.current.clear();
    ignoredOfferRef.current.clear();

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;

    analysersRef.current.forEach(({ source }) => source.disconnect());
    analysersRef.current.clear();
    if (audioContextRef.current?.state !== "closed") {
      void audioContextRef.current?.close();
    }
    audioContextRef.current = null;

    setSession(null);
    setOthers([]);
    setMuted(false);
    setDeafened(false);
    setCameraOn(false);
    setSharing(null);
    setSpeakingId(null);
    setUserSettings({});
    setLocalStream(null);
    setRemoteStreams({});
    setRemoteScreenStreams({});
    setRemoteScreenSharingIds([]);
    setScreenStream(null);
    setError(null);
  }, []);

  const sendSignal = useCallback(async (payload) => {
    const channel = channelRef.current;
    if (!channel) return;
    try {
      const status = await channel.send({
        type: "broadcast",
        event: "signal",
        payload,
      });
      if (status !== "ok") {
        throw new Error("Không gửi được tín hiệu cuộc gọi.");
      }
    } catch (signalError) {
      setError(signalError.message);
    }
  }, []);

  const negotiate = useCallback(async (remoteId, peer) => {
    if (peer.signalingState !== "stable" || makingOfferRef.current.has(remoteId)) return;
    try {
      makingOfferRef.current.add(remoteId);
      await peer.setLocalDescription();
      await sendSignal({
        from: currentUser.id,
        to: remoteId,
        type: peer.localDescription.type,
        sdp: peer.localDescription,
        screenStreamId: screenStreamRef.current?.id ?? null,
      });
    } catch (signalError) {
      setError(signalError.message);
    } finally {
      makingOfferRef.current.delete(remoteId);
    }
  }, [sendSignal]);

  // Keep a shared screen sharp: cap the bitrate and drop frames before resolution
  const tuneScreenSenders = useCallback((peer) => {
    const track = screenStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    peer.getSenders()
      .filter((sender) => sender.track === track)
      .forEach((sender) => {
        const params = sender.getParameters();
        if (!params.encodings?.length) return;
        params.encodings[0].maxBitrate = SHARE_QUALITY[qualityRef.current].bitrate;
        params.degradationPreference = "maintain-resolution";
        sender.setParameters(params).catch((tuneError) => console.warn(tuneError));
      });
  }, []);

  const createPeer = useCallback((remoteId) => {
    const existing = peersRef.current.get(remoteId);
    if (existing) return existing;

    const PeerConnection = window.RTCPeerConnection || window.webkitRTCPeerConnection;
    if (!PeerConnection) {
      throw new Error("Trình duyệt không hỗ trợ WebRTC.");
    }

    const peer = new PeerConnection({ iceServers: ICE_SERVERS });
    peersRef.current.set(remoteId, peer);

    streamRef.current?.getTracks().forEach((track) => {
      peer.addTrack(track, streamRef.current);
    });
    screenStreamRef.current?.getTracks().forEach((track) => {
      peer.addTrack(track, screenStreamRef.current);
    });

    peer.onicecandidate = ({ candidate }) => {
      if (candidate) {
        void sendSignal({
          from: currentUser.id,
          to: remoteId,
          type: "candidate",
          candidate,
        });
      }
    };

    peer.ontrack = ({ streams, track }) => {
      const stream = streams[0] ?? new MediaStream([track]);
      const known = remoteMediaRef.current.get(remoteId) ?? new Map();
      known.set(stream.id, stream);
      remoteMediaRef.current.set(remoteId, known);
      stream.onremovetrack = () => publishRemote(remoteId);
      publishRemote(remoteId);
    };

    peer.onsignalingstatechange = () => {
      if (peer.signalingState === "stable") tuneScreenSenders(peer);
    };

    peer.onnegotiationneeded = () => {
      void negotiate(remoteId, peer);
    };

    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "failed" || peer.connectionState === "closed") {
        setError("Không thể kết nối tới một người tham gia.");
        removePeer(remoteId);
      }
    };

    return peer;
  }, [negotiate, publishRemote, removePeer, sendSignal, tuneScreenSenders]);

  const handleSignal = useCallback(async (payload) => {
    if (payload.to && payload.to !== currentUser.id) return;
    if (payload.type === "screen-start" && payload.from !== currentUser.id) {
      setScreenId(payload.from, payload.streamId);
      return;
    }
    if (payload.type === "screen-stop" && payload.from !== currentUser.id) {
      removeRemoteScreenStream(payload.from);
      return;
    }
    if (payload.to !== currentUser.id) return;

    const from = payload.from;
    let peer;
    try {
      peer = createPeer(from);

      if (payload.type === "offer" || payload.type === "answer") {
        // Both sides may offer at once: the "polite" one gives way, the other ignores
        const collision = payload.type === "offer"
          && (makingOfferRef.current.has(from) || peer.signalingState !== "stable");
        if (collision && currentUser.id > from) {
          ignoredOfferRef.current.add(from);
          return;
        }
        ignoredOfferRef.current.delete(from);
        if (payload.screenStreamId) setScreenId(from, payload.screenStreamId);
        await peer.setRemoteDescription({ type: payload.type, sdp: payload.sdp.sdp });

        const candidates = pendingCandidatesRef.current.get(from) ?? [];
        pendingCandidatesRef.current.delete(from);
        await Promise.all(candidates.map((candidate) => peer.addIceCandidate(candidate)));

        if (payload.type === "offer") {
          await peer.setLocalDescription();
          await sendSignal({
            from: currentUser.id,
            to: from,
            type: "answer",
            sdp: peer.localDescription,
            screenStreamId: screenStreamRef.current?.id ?? null,
          });
        }
      } else if (payload.type === "candidate") {
        if (peer.remoteDescription) {
          await peer.addIceCandidate(payload.candidate).catch((candidateError) => {
            if (!ignoredOfferRef.current.has(from)) throw candidateError;
          });
        } else {
          const candidates = pendingCandidatesRef.current.get(from) ?? [];
          candidates.push(payload.candidate);
          pendingCandidatesRef.current.set(from, candidates);
        }
      }
    } catch (signalError) {
      setError(signalError.message);
    }
  }, [createPeer, removeRemoteScreenStream, sendSignal, setScreenId]);

  const createOffer = useCallback(async (remoteId) => {
    try {
      const peer = createPeer(remoteId);
      await negotiate(remoteId, peer);
    } catch (signalError) {
      setError(signalError.message);
    }
  }, [createPeer, negotiate]);

  const syncPresence = useCallback(() => {
    const channel = channelRef.current;
    if (!channel) return;

    const peerIds = Object.keys(channel.presenceState()).filter((id) => id !== currentUser.id);
    const state = channel.presenceState();
    setOthers(peerIds.map((id) => ({ id, muted: Boolean(state[id]?.at(-1)?.muted) })));

    peerIds.forEach((id) => {
      if (currentUser.id > id && !peersRef.current.has(id)) {
        void createOffer(id);
      }
      if (screenStreamRef.current) {
        void sendSignal({ from: currentUser.id, to: id, type: "screen-start", streamId: screenStreamRef.current.id });
      }
    });
  }, [createOffer, sendSignal]);

  const joinRoom = useCallback(async (nextSession, video) => {
    cleanupCall();
    setError(null);

    try {
      const client = requireSupabase();
      if (!currentUser.id) {
        throw new Error("Không xác định được người dùng.");
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Trình duyệt không hỗ trợ truy cập thiết bị.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: prefs.micDevice ? { deviceId: { exact: prefs.micDevice } } : true,
        video,
      });
      streamRef.current = stream;
      setLocalStream(new MediaStream(stream.getTracks()));
      setCameraOn(video);
      connectAnalyser(currentUser.id, stream);
      setSession(nextSession);

      const roomId = nextSession.type === "server"
        ? `server:${nextSession.serverId}:${nextSession.channelId}`
        : `dm:${nextSession.dmId}`;
      const channel = client.channel(`voice:${roomId}`, {
        config: {
          broadcast: { self: false },
          presence: { key: currentUser.id },
        },
      });
      channelRef.current = channel;

      channel.on("broadcast", { event: "signal" }, ({ payload }) => {
        void handleSignal(payload);
      });
      channel.on("presence", { event: "sync" }, syncPresence);
      channel.on("presence", { event: "leave" }, ({ key, currentPresences }) => {
        // Updating your mute state also emits "leave": only drop people who are really gone
        if (!currentPresences?.length) removePeer(key);
      });

      await new Promise((resolve, reject) => {
        channel.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            channel.track({ id: currentUser.id, name: currentUser.name })
              .then((trackStatus) => {
                if (trackStatus === "ok") resolve();
                else reject(new Error("Không tham gia được phòng thoại."));
              })
              .catch(reject);
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            reject(new Error("Không kết nối được tới phòng thoại."));
          }
        });
      });
    } catch (joinError) {
      cleanupCall();
      throw joinError;
    }
  }, [cleanupCall, connectAnalyser, handleSignal, prefs.micDevice, removePeer, syncPresence]);

  const join = useCallback(async (serverId, channel) => {
    await joinRoom({
      type: "server",
      serverId,
      channelId: channel.id,
      channelName: channel.name,
    }, false);
  }, [joinRoom]);

  const joinDm = useCallback(async (dmId, userId, name, video = false) => {
    await joinRoom({
      type: "dm",
      dmId,
      userId,
      channelName: name,
    }, video);
  }, [joinRoom]);

  const leave = useCallback(() => {
    cleanupCall();
  }, [cleanupCall]);

  useEffect(() => {
    if (!session) return undefined;

    let frame;
    let speaker = null;
    const lastHeard = new Map(); // id -> time of the last loud frame
    const HOLD_MS = 450; // stay lit through breaths and gaps between words
    const tick = () => {
      const now = performance.now();
      const threshold = prefs.micSensitivity / 160;
      let loudest = null;
      let highest = 0;
      analysersRef.current.forEach(({ analyser, data }, id) => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const value of data) {
          peak = Math.max(peak, Math.abs(value - 128));
        }
        const level = peak / 128;
        // Starting needs the full threshold, carrying on only needs 60% of it
        const talking = now - (lastHeard.get(id) ?? -Infinity) < HOLD_MS;
        if (level <= 0.01 || level < threshold * (talking ? 0.6 : 1)) return;
        lastHeard.set(id, now);
        if (level > highest) {
          highest = level;
          loudest = id;
        }
      });
      // Keep the current speaker until they pause, so two voices do not swap the icon back and forth
      const held = speaker !== null && analysersRef.current.has(speaker)
        && now - lastHeard.get(speaker) < HOLD_MS;
      if (!held) speaker = loudest;
      setSpeakingId(speaker);
      frame = requestAnimationFrame(tick);
    };

    tick();
    return () => cancelAnimationFrame(frame);
  }, [prefs.micSensitivity, session]);

  useEffect(() => cleanupCall, [cleanupCall]);

  const toggleMute = useCallback(() => {
    setMuted((current) => {
      const next = !current;
      streamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = !next && !deafened;
      });
      return next;
    });
  }, [deafened]);

  const toggleDeafen = useCallback(() => {
    setDeafened((current) => {
      const next = !current;
      streamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = !muted && !next;
      });
      remoteStreamsRef.current.forEach((stream, id) => {
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !next && !userSettings[id]?.muted;
        });
      });
      return next;
    });
  }, [muted, userSettings]);

  const toggleCamera = useCallback(async () => {
    if (!streamRef.current) {
      throw new Error("Chưa tham gia cuộc gọi.");
    }

    if (cameraBusyRef.current) return;
    cameraBusyRef.current = true;
    try {
    if (cameraOn) {
      const track = streamRef.current.getVideoTracks()[0];
      if (track) {
        peersRef.current.forEach((peer) => {
          peer.getSenders()
            .filter((sender) => sender.track === track)
            .forEach((sender) => peer.removeTrack(sender));
        });
        streamRef.current.removeTrack(track);
        track.stop();
      }
      setCameraOn(false);
    } else {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Trình duyệt không hỗ trợ camera.");
      }
      const cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      const track = cameraStream.getVideoTracks()[0];
      if (!track) {
        cameraStream.getTracks().forEach((item) => item.stop());
        throw new Error("Không tìm thấy camera.");
      }
      streamRef.current.addTrack(track);
      peersRef.current.forEach((peer) => peer.addTrack(track, streamRef.current));
      setCameraOn(true);
    }

    if (streamRef.current) setLocalStream(new MediaStream(streamRef.current.getTracks()));
    } finally {
      cameraBusyRef.current = false;
    }
  }, [cameraOn]);

  const stopShare = useCallback(() => {
    const stream = screenStreamRef.current;
    if (!stream) return;

    void sendSignal({ from: currentUser.id, type: "screen-stop" });
    stream.getTracks().forEach((track) => {
      peersRef.current.forEach((peer) => {
        peer.getSenders()
          .filter((sender) => sender.track === track)
          .forEach((sender) => peer.removeTrack(sender));
      });
      track.stop();
    });
    screenStreamRef.current = null;
    setScreenStream(null);
    setSharing(null);
  }, [sendSignal]);

  const startShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Trình duyệt không hỗ trợ chia sẻ màn hình.");
    }
    stopShare();
    const { width, height, fps } = SHARE_QUALITY[qualityRef.current];
    const constraints = {
      video: {
        frameRate: { ideal: fps, max: fps },
        width: { max: width },
        height: { max: height },
      },
      audio: true,
    };
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia(constraints);
    } catch (captureError) {
      if (captureError.name !== "NotSupportedError" && captureError.name !== "TypeError") {
        throw captureError;
      }
      stream = await navigator.mediaDevices.getDisplayMedia({ ...constraints, audio: false });
    }
    const track = stream.getVideoTracks()[0];
    if (!track) {
      stream.getTracks().forEach((item) => item.stop());
      throw new Error("Không thể bắt đầu chia sẻ màn hình.");
    }
    screenStreamRef.current = stream;
    track.contentHint = fps > 30 ? "motion" : "detail";
    setScreenStream(stream);
    setSharing({ hasAudio: stream.getAudioTracks().length > 0 });
    await sendSignal({ from: currentUser.id, type: "screen-start", streamId: stream.id });
    stream.getTracks().forEach((item) => {
      peersRef.current.forEach((peer) => peer.addTrack(item, stream));
      item.onended = stopShare;
    });
  }, [sendSignal, stopShare]);

  // Can be changed while live, without picking the window again
  const setQuality = useCallback(async (next) => {
    const preset = SHARE_QUALITY[next];
    if (!preset) return;
    qualityRef.current = next;
    setQualityState(next);
    const track = screenStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.contentHint = preset.fps > 30 ? "motion" : "detail";
    await track.applyConstraints({
      width: { max: preset.width },
      height: { max: preset.height },
      frameRate: { max: preset.fps },
    });
    peersRef.current.forEach(tuneScreenSenders);
  }, [tuneScreenSenders]);

  const setUserVolume = useCallback((id, volume) => {
    setUserSettings((all) => ({
      ...all,
      [id]: { volume: 100, muted: false, ...all[id], volume },
    }));
  }, []);

  const toggleLocalMute = useCallback((id) => {
    setUserSettings((all) => {
      const current = { volume: 100, muted: false, ...all[id] };
      const next = { ...current, muted: !current.muted };
      remoteStreamsRef.current.get(id)?.getAudioTracks().forEach((track) => {
        track.enabled = !next.muted && !deafened;
      });
      return { ...all, [id]: next };
    });
  }, [deafened]);

  const selfMuted = muted || deafened;

  // Tell the others when your mic goes on or off
  useEffect(() => {
    const channel = channelRef.current;
    if (channel?.state !== "joined") return;
    void channel.track({ id: currentUser.id, name: currentUser.name, muted: selfMuted });
  }, [selfMuted]);

  const participants = useMemo(() => {
    if (!session) return [];
    const self = { id: currentUser.id, muted: selfMuted, self: true };
    return [...others.slice(0, 1), self, ...others.slice(1)];
  }, [session, others, selfMuted]);

  const screenSharingIds = useMemo(
    () => sharing
      ? [currentUser.id, ...remoteScreenSharingIds.filter((id) => id !== currentUser.id)]
      : remoteScreenSharingIds,
    [remoteScreenSharingIds, sharing],
  );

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
    localStream,
    remoteStreams,
    remoteScreenStreams,
    screenSharingIds,
    screenStream,
    supportsScreenShare: Boolean(navigator.mediaDevices?.getDisplayMedia),
    error,
    outputDevice: prefs.outputDevice,
    join,
    joinDm,
    leave,
    toggleMute,
    toggleDeafen,
    toggleCamera,
    startShare,
    stopShare,
    quality,
    setQuality,
    setUserVolume,
    toggleLocalMute,
  };
}
