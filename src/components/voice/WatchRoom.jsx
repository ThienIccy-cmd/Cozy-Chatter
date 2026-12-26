import { useEffect, useRef, useState } from "react";
import { Armchair, EyeOff, ListPlus, Maximize2, Minimize2, RefreshCw, SkipForward, Square, X } from "lucide-react";
import { supabase } from "../../lib/supabase";
import "./WatchRoom.css";

let apiPromise;
const loadYouTube = () => {
  apiPromise ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      apiPromise = null;
      script.remove();
      reject(new Error("Không tải được YouTube."));
    };
    document.head.append(script);
  });
  return apiPromise;
};

const parseVideoId = (text) =>
  text.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})/)?.[1] ?? null;

// Everyone in the voice room shares one YouTube player: same video, play, pause and position.
export default function WatchRoom({ roomId }) {
  const [open, setOpen] = useState(false);
  const [videoId, setVideoId] = useState(null);
  const [link, setLink] = useState("");
  const [queue, setQueue] = useState([]);
  const [away, setAway] = useState(false); // stopped watching, only for me
  const [small, setSmall] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [error, setError] = useState("");
  const boxRef = useRef(null);
  const playerRef = useRef(null);
  const channelRef = useRef(null);
  const state = useRef({ videoId: null, queue: [], playing: false, position: 0, at: 0 });
  const quietUntil = useRef(0); // ignore player events caused by applying a remote state

  // Where the shared video should be right now
  const expected = () => {
    const { playing, position, at } = state.current;
    return position + (playing ? (performance.now() - at) / 1000 : 0);
  };

  const send = (event, payload = {}) => {
    const channel = channelRef.current;
    if (channel?.state === "joined") void channel.send({ type: "broadcast", event, payload });
  };

  const applyToPlayer = () => {
    const player = playerRef.current;
    if (!player?.seekTo) return;
    quietUntil.current = performance.now() + 1500;
    player.seekTo(expected(), true);
    if (state.current.playing) player.playVideo();
    else player.pauseVideo();
  };

  useEffect(() => {
    if (!supabase || !roomId) return undefined;
    const channel = supabase
      .channel(`watch-${roomId}`)
      .on("broadcast", { event: "state" }, ({ payload }) => {
        const sameVideo = payload.videoId === state.current.videoId;
        state.current = { ...payload, at: performance.now() };
        setVideoId(payload.videoId);
        setQueue(payload.queue ?? []);
        if (payload.videoId && !sameVideo) setOpen(true);
        if (sameVideo) applyToPlayer();
      })
      // Someone just arrived or asked to resync
      .on("broadcast", { event: "hello" }, () => {
        if (state.current.videoId) send("state", { ...state.current, position: expected() });
      })
      .subscribe((status) => status === "SUBSCRIBED" && send("hello"));
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

  useEffect(() => {
    if (!videoId || away) return undefined;
    let cancelled = false;
    const target = document.createElement("div");
    boxRef.current.append(target);
    setError("");

    loadYouTube().then((YT) => {
      if (cancelled) return;
      playerRef.current = new YT.Player(target, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: applyToPlayer,
          onError: () => setError("Video này không cho phát ở ngoài YouTube, hãy thử link khác."),
          onStateChange: ({ data }) => {
            if (data === YT.PlayerState.ENDED) return next(videoId);
            if (data !== YT.PlayerState.PLAYING && data !== YT.PlayerState.PAUSED) return;
            if (performance.now() < quietUntil.current) return;
            const playing = data === YT.PlayerState.PLAYING;
            const position = playerRef.current.getCurrentTime();
            if (playing === state.current.playing && Math.abs(position - expected()) < 2) return;
            state.current = { ...state.current, playing, position, at: performance.now() };
            send("state", state.current);
          },
        },
      });
    }).catch((loadError) => !cancelled && setError(loadError.message));

    return () => {
      cancelled = true;
      playerRef.current?.destroy?.();
      playerRef.current = null;
      boxRef.current?.replaceChildren();
    };
  }, [videoId, away]);

  const publish = (nextId, nextQueue) => {
    state.current = { videoId: nextId, queue: nextQueue, playing: Boolean(nextId), position: 0, at: performance.now() };
    setVideoId(nextId);
    setQueue(nextQueue);
    send("state", state.current);
  };

  // Ignored if the room already moved on, so everyone finishing at once skips only one
  const next = (finishedId) => {
    if (state.current.videoId !== finishedId) return;
    const [first = null, ...rest] = state.current.queue;
    publish(first, rest);
  };

  const removeQueued = (index) => {
    const nextQueue = state.current.queue.filter((_, i) => i !== index);
    state.current = { ...state.current, position: expected(), at: performance.now(), queue: nextQueue };
    setQueue(nextQueue);
    send("state", state.current);
  };

  const submit = (event) => {
    event.preventDefault();
    const id = parseVideoId(link.trim());
    if (!id) return setError("Link YouTube chưa đúng.");
    setError("");
    setLink("");
    if (!state.current.videoId) {
      setAway(false);
      return publish(id, []);
    }
    const nextQueue = [...state.current.queue, id];
    state.current = { ...state.current, position: expected(), at: performance.now(), queue: nextQueue };
    setQueue(nextQueue);
    send("state", state.current);
  };

  const stopForAll = () => {
    if (!confirmStop) return setConfirmStop(true);
    setConfirmStop(false);
    publish(null, []);
  };

  const watching = Boolean(videoId) && !away;

  // One tree for open and closed, so the player element (and the music) survives closing the panel
  return (
    <section className={open ? "warm" : "warm warm--closed"} data-open={(open && watching) || undefined} data-small={small || undefined} aria-label="Phòng ấm">
      {open ? (
      <header className="warm__bar">
        <span className="warm__title"><Armchair size={16} /> Phòng ấm</span>
        <form onSubmit={submit}>
          <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="Dán link YouTube" aria-label="Link YouTube" />
          <button type="submit" className="warm__btn warm__btn--primary">
            {videoId ? <><ListPlus size={15} /> Thêm vào hàng chờ</> : "Phát"}
          </button>
        </form>
        <button type="button" className="warm__btn" aria-label="Đóng bảng" title="Đóng bảng" onClick={() => setOpen(false)}><X size={15} /></button>
      </header>
      ) : (
        <button type="button" className="warm__btn" onClick={() => setOpen(true)}>
          <Armchair size={15} /> Phòng ấm {videoId && <span className="warm__dot">đang phát</span>}
        </button>
      )}

      {open && error && <p className="warm__error" role="alert">{error}</p>}
      {watching && <div className="warm__player" ref={boxRef} />}

      {open && videoId && (
        <footer className="warm__bar">
          {away ? (
            <button type="button" className="warm__btn warm__btn--primary" onClick={() => setAway(false)}>Xem cùng lại</button>
          ) : (
            <>
              <button type="button" className="warm__btn" onClick={() => setAway(true)}><EyeOff size={15} /> Không xem nữa</button>
              <button type="button" className="warm__btn" onClick={() => send("hello")}><RefreshCw size={15} /> Đồng bộ</button>
              <button type="button" className="warm__btn" onClick={() => setSmall(!small)}>
                {small ? <Maximize2 size={15} /> : <Minimize2 size={15} />} {small ? "Phóng to" : "Thu nhỏ"}
              </button>
            </>
          )}
          <span className="warm__spacer" />
          {queue.length > 0 && (
            <button type="button" className="warm__btn" onClick={() => next(videoId)}><SkipForward size={15} /> Bài tiếp</button>
          )}
          <button type="button" className="warm__btn warm__btn--danger" onClick={stopForAll} onBlur={() => setConfirmStop(false)}>
            <Square size={13} /> {confirmStop ? "Bấm lần nữa để dừng" : "Dừng cho cả phòng"}
          </button>
        </footer>
      )}

      {open && queue.length > 0 && (
        <ol className="warm__queue" aria-label="Hàng chờ">
          {queue.map((id, index) => (
            <li key={`${id}-${index}`}>
              <img src={`https://i.ytimg.com/vi/${id}/default.jpg`} alt={`Video chờ số ${index + 1}`} />
              <button type="button" aria-label="Xóa khỏi hàng chờ" onClick={() => removeQueued(index)}><X size={12} /></button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
