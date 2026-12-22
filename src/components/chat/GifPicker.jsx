import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import "./GifPicker.css";

const API_KEY = import.meta.env.VITE_GIPHY_API_KEY;

export default function GifPicker({ onPick }) {
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!API_KEY) {
      setError("Chưa cấu hình Giphy API key.");
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      const endpoint = query.trim()
        ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(API_KEY)}&q=${encodeURIComponent(query.trim())}&limit=24&rating=g`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(API_KEY)}&limit=24&rating=g`;

      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) throw new Error("Không tải được GIF.");
        const data = await response.json();
        setGifs(data.data ?? []);
      } catch (caught) {
        if (!controller.signal.aborted) setError(caught.message || "Không tải được GIF.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, query ? 350 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const pick = (gif) => {
    onPick({
      name: gif.title || "Giphy GIF",
      url: gif.images?.original?.url || gif.images?.fixed_width?.url,
      type: "image/gif",
    });
  };

  return (
    <div className="gif-picker">
      <label className="gif-picker__search">
        <Search size={15} strokeWidth={1.7} aria-hidden="true" />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm GIF..."
          aria-label="Tìm GIF trên Giphy"
        />
      </label>

      {error && <p className="gif-picker__status" role="alert">{error}</p>}
      {!error && loading && <p className="gif-picker__status">Đang tải GIF...</p>}
      {!error && !loading && gifs.length === 0 && <p className="gif-picker__status">Không tìm thấy GIF.</p>}

      <div className="gif-picker__grid">
        {gifs.map((gif) => (
          <button
            type="button"
            className="gif-picker__item"
            key={gif.id}
            aria-label={gif.title || "Chọn GIF"}
            onClick={() => pick(gif)}
          >
            <img
              src={gif.images?.fixed_width?.url}
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span className="gif-picker__title">{gif.title || "GIF"}</span>
          </button>
        ))}
      </div>
      <span className="gif-picker__powered">Powered by GIPHY</span>
    </div>
  );
}
