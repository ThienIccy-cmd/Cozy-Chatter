import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useGifAutoplay } from "../../hooks/useGifAutoplay";
import "./GifImage.css";

const subscribeFocus = (notify) => {
  window.addEventListener("focus", notify);
  window.addEventListener("blur", notify);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.removeEventListener("focus", notify);
    window.removeEventListener("blur", notify);
    document.removeEventListener("visibilitychange", notify);
  };
};
const isFocused = () => document.hasFocus() && !document.hidden;

export const isGif = (src, type) => type === "image/gif" || /\.gif(\?|#|$)|^data:image\/gif/i.test(src);

export default function GifImage({ src, type, alt, className, ...props }) {
  const [autoplay] = useGifAutoplay();
  const focused = useSyncExternalStore(subscribeFocus, isFocused);
  const [hover, setHover] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [readySrc, setReadySrc] = useState(null);
  const boxRef = useRef(null);
  const imageRef = useRef(null);
  const canvasRef = useRef(null);
  const gif = isGif(src, type);
  const ready = readySrc === src;
  const playing = !ready || (focused && onScreen && (autoplay || hover));

  useEffect(() => {
    if (!gif || !boxRef.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, [gif]);

  if (!gif) return <img className={className} src={src} alt={alt} {...props} />;

  const capture = () => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image, 0, 0);
    setReadySrc(src);
  };

  return (
    <span className="gif" ref={boxRef} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <img ref={imageRef} className={className} src={src} alt={alt} {...props} onLoad={capture} style={playing ? undefined : { display: "none" }} />
      <canvas ref={canvasRef} className={className} role="img" aria-label={alt} style={playing ? { display: "none" } : undefined} />
      {!playing && <span className="gif__badge" aria-hidden="true">GIF</span>}
    </span>
  );
}
