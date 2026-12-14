import { useEffect, useMemo, useRef, useState } from "react";
import { Hash, Lock, Search, Users } from "lucide-react";
import Avatar from "../common/Avatar";
import Modal from "./Modal";

// "thảo luận" should match "thao-luan": strip accents and treat đ as d
const fold = (text) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d").toLowerCase();

function ItemIcon({ item }) {
  if (item.kind === "dm") return <Avatar user={item.user} size={20} status={false} />;
  if (item.kind === "group") return <Users size={16} strokeWidth={1.7} />;
  if (item.kind === "server") return <span className="switcher__server">{item.label[0]}</span>;
  return item.private ? <Lock size={16} strokeWidth={1.7} /> : <Hash size={18} strokeWidth={1.7} />;
}

// items: [{ id, group, kind: "channel" | "dm" | "group" | "server", label, sublabel?, user?, private?, run }]
export default function QuickSwitcher({ items, onClose }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  const results = useMemo(() => {
    const needle = fold(query.trim());
    if (!needle) return items;
    return items.filter((item) => fold(`${item.label} ${item.sublabel ?? ""}`).includes(needle));
  }, [items, query]);

  const current = results[Math.min(active, results.length - 1)];

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const choose = (item) => {
    onClose();
    item.run();
  };

  const handleKeyDown = (event) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((value) => (value + step + results.length) % results.length);
    } else if (event.key === "Enter" && current) {
      event.preventDefault();
      choose(current);
    }
  };

  let lastGroup = null;

  return (
    <Modal label="Tìm nhanh" width={480} placement="top" showClose={false} className="switcher" onClose={onClose}>
      <div className="switcher__search">
        <Search size={20} strokeWidth={1.6} aria-hidden="true" />
        <input
          className="switcher__input"
          type="text"
          placeholder="Bạn muốn chuyển đến đâu?"
          value={query}
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="switcher-list"
          aria-activedescendant={current ? `switcher-${current.id}` : undefined}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={handleKeyDown}
        />
      </div>

      <div className="switcher__list" id="switcher-list" role="listbox" ref={listRef}>
        {results.map((item) => {
          const heading = item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          const selected = item === current;

          return (
            <div key={item.id}>
              {heading && <p className="switcher__heading">{query ? "Kết quả" : heading}</p>}
              <div
                className="switcher__item"
                id={`switcher-${item.id}`}
                role="option"
                aria-selected={selected}
                onMouseMove={() => setActive(results.indexOf(item))}
                onClick={() => choose(item)}
              >
                <span className="switcher__icon"><ItemIcon item={item} /></span>
                <span className="switcher__label">{item.label}</span>
                {item.sublabel && <span className="switcher__sub">{item.sublabel}</span>}
                {selected && <kbd className="switcher__enter">Enter</kbd>}
              </div>
            </div>
          );
        })}
        {results.length === 0 && <p className="switcher__empty">Không tìm thấy kết quả cho “{query}”.</p>}
      </div>

      <p className="switcher__footer">↑↓ để di chuyển · Enter để mở · Esc để đóng</p>
    </Modal>
  );
}
