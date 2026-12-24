import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { currentUser } from "../data/session";
import { requireSupabase, supabase } from "../lib/supabase";
import { usePreferences } from "./usePreferences";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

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
  const remoteScreenSharingIdsRef = useRef(new Set());
  const audioContextRef = useRef(null);
  const analysersRef = useRef(new Map());
  const screenDiagnosticRef = useRef(null);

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

  const setRemoteStream = useCallback((id, stream) => {
    remoteStreamsRef.current.set(id, stream);
    setRemoteStreams(Object.fromEntries(remoteStreamsRef.current));
    connectAnalyser(id, stream);
  }, [connectAnalyser]);

  const removeRemoteScreenStream = useCallback((id) => {
    remoteScreenStreamsRef.current.delete(id);
    remoteScreenSharingIdsRef.current.delete(id);
    setRemoteScreenStreams(Object.fromEntries(remoteScreenStreamsRef.current));
    setRemoteScreenSharingIds([...remoteScreenSharingIdsRef.current]);
  }, []);

  const setRemoteScreenStream = useCallback((id, stream) => {
    remoteScreenStreamsRef.current.set(id, stream);
    setRemoteScreenStreams(Object.fromEntries(remoteScreenStreamsRef.current));
  }, []);

  const removePeer = useCallback((id) => {
    const peer = peersRef.current.get(id);
    peersRef.current.delete(id);
    peer?.close();
    pendingCandidatesRef.current.delete(id);
    remoteStreamsRef.current.delete(id);
    removeRemoteScreenStream(id);
    setRemoteStreams(Object.fromEntries(remoteStreamsRef.current));
    setOthers((all) => all.filter((person) => person.id !== id));

    const analyser = analysersRef.current.get(id);
    analyser?.source.disconnect();
    analysersRef.current.delete(id);
  }, [removeRemoteScreenStream]);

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
    remoteScreenSharingIdsRef.current.clear();

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;
    clearInterval(screenDiagnosticRef.current);
    screenDiagnosticRef.current = null;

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
    if (peer.signalingState !== "stable") return;
    try {
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal({
        from: currentUser.id,
        to: remoteId,
        type: "offer",
        sdp: peer.localDescription,
      });
    } catch (signalError) {
      setError(signalError.message);
    }
  }, [sendSignal]);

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
      const isScreen = remoteScreenSharingIdsRef.current.has(remoteId) || track.contentHint === "detail";
      if (isScreen) {
        setRemoteScreenStream(remoteId, stream);
        track.onended = () => removeRemoteScreenStream(remoteId);
      } else {
        setRemoteStream(remoteId, stream);
      }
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
  }, [negotiate, removePeer, removeRemoteScreenStream, sendSignal, setRemoteScreenStream, setRemoteStream]);

  const handleSignal = useCallback(async (payload) => {
    if (payload.to && payload.to !== currentUser.id) return;
    if (payload.type === "screen-start" && payload.from !== currentUser.id) {
      remoteScreenSharingIdsRef.current.add(payload.from);
      setRemoteScreenSharingIds([...remoteScreenSharingIdsRef.current]);
      return;
    }
    if (payload.type === "screen-stop" && payload.from !== currentUser.id) {
      removeRemoteScreenStream(payload.from);
      return;
    }
    if (payload.to !== currentUser.id) return;

    let peer;
    try {
      peer = createPeer(payload.from);

      if (payload.type === "offer") {
        await peer.setRemoteDescription({ type: "offer", sdp: payload.sdp.sdp });
        const candidates = pendingCandidatesRef.current.get(payload.from) ?? [];
        await Promise.all(candidates.map((candidate) => peer.addIceCandidate(candidate)));
        pendingCandidatesRef.current.delete(payload.from);

        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        await sendSignal({
          from: currentUser.id,
          to: payload.from,
          type: "answer",
          sdp: peer.localDescription,
        });
      } else if (payload.type === "answer") {
        await peer.setRemoteDescription({ type: "answer", sdp: payload.sdp.sdp });
      } else if (payload.type === "candidate") {
        if (peer.remoteDescription) {
          await peer.addIceCandidate(payload.candidate);
        } else {
          const candidates = pendingCandidatesRef.current.get(payload.from) ?? [];
          candidates.push(payload.candidate);
          pendingCandidatesRef.current.set(payload.from, candidates);
        }
      }
    } catch (signalError) {
      setError(signalError.message);
    }
  }, [createPeer, removeRemoteScreenStream, sendSignal]);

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
    setOthers(peerIds.map((id) => ({ id, muted: false })));

    peerIds.forEach((id) => {
      if (currentUser.id > id) {
        void createOffer(id);
      }
      if (screenStreamRef.current) {
        void sendSignal({ from: currentUser.id, to: id, type: "screen-start" });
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
      channel.on("presence", { event: "leave" }, ({ leftPresences }) => {
        leftPresences.forEach(({ id }) => removePeer(id));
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
    const tick = () => {
      let nextSpeaker = null;
      let highest = 0;
      analysersRef.current.forEach(({ analyser, data }, id) => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const value of data) {
          peak = Math.max(peak, Math.abs(value - 128));
        }
        const level = peak / 128;
        if (level * 160 >= prefs.micSensitivity && level > highest) {
          highest = level;
          nextSpeaker = id;
        }
      });
      setSpeakingId((current) => current === nextSpeaker ? current : nextSpeaker);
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

    setLocalStream(new MediaStream(streamRef.current.getTracks()));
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
    clearInterval(screenDiagnosticRef.current);
    screenDiagnosticRef.current = null;
    setScreenStream(null);
    setSharing(null);
  }, [sendSignal]);

  const startShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Trình duyệt không hỗ trợ chia sẻ màn hình.");
    }
    stopShare();
    const constraints = {
      video: {
        frameRate: { ideal: 60, max: 60 },
        width: { max: 1920 },
        height: { max: 1080 },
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
    const logCapture = () => {
      const settings = track.getSettings();
      console.info("[screen-share:capture]", {
        width: settings.width,
        height: settings.height,
        displaySurface: settings.displaySurface,
        frameRate: settings.frameRate,
      });
    };
    logCapture();
    clearInterval(screenDiagnosticRef.current);
    screenDiagnosticRef.current = setInterval(logCapture, 1000);

    screenStreamRef.current = stream;
    track.contentHint = "detail";
    setScreenStream(stream);
    setSharing({ hasAudio: stream.getAudioTracks().length > 0 });
    await sendSignal({ from: currentUser.id, type: "screen-start" });
    stream.getTracks().forEach((item) => {
      peersRef.current.forEach((peer) => peer.addTrack(item, stream));
      item.onended = stopShare;
    });
  }, [sendSignal, stopShare]);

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
    setUserVolume,
    toggleLocalMute,
  };
}
