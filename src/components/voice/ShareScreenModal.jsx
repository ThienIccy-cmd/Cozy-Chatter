import { useState } from "react";
import { AppWindow, CodeXml, Monitor, SquareTerminal } from "lucide-react";
import { SHARE_FPS, SHARE_QUALITIES, SHARE_SOURCES } from "../../data/voice";
import Modal from "../modals/Modal";
import "./voice.css";

const SOURCE_ICONS = { code: CodeXml, browser: AppWindow, terminal: SquareTerminal, monitor: Monitor };
const TABS = [
  { id: "window", label: "Cửa sổ ứng dụng" },
  { id: "screen", label: "Toàn màn hình" },
];

function PillGroup({ label, options, value, onChange, format }) {
  return (
    <div className="pill-group" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          className="pill"
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {format(option)}
        </button>
      ))}
    </div>
  );
}

export default function ShareScreenModal({ onClose, onStart }) {
  const [tab, setTab] = useState("window");
  const [sourceId, setSourceId] = useState(SHARE_SOURCES[0].id);
  const [quality, setQuality] = useState("1080p");
  const [fps, setFps] = useState(30);

  const sources = SHARE_SOURCES.filter((source) => source.kind === tab);
  const selected = SHARE_SOURCES.find((source) => source.id === sourceId);

  const changeTab = (next) => {
    setTab(next);
    // keep a valid selection when the list changes
    setSourceId(SHARE_SOURCES.find((source) => source.kind === next).id);
  };

  return (
    <Modal title="Chia sẻ màn hình của bạn" width={460} className="share" onClose={onClose}>
      <div className="ui-segmented" role="tablist" aria-label="Loại nguồn">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            className="ui-segmented__item"
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => changeTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="share__grid" role="radiogroup" aria-label="Chọn nguồn để chia sẻ">
        {sources.map((source) => {
          const Icon = SOURCE_ICONS[source.icon];
          return (
            <button
              key={source.id}
              className="source-card"
              type="button"
              role="radio"
              aria-checked={source.id === sourceId}
              onClick={() => setSourceId(source.id)}
            >
              <span className="source-card__thumb">
                <Icon size={24} strokeWidth={1.5} />
              </span>
              <span className="source-card__title">{source.title}</span>
            </button>
          );
        })}
      </div>

      <div className="share__quality">
        <span className="share__quality-label">Chất lượng phát</span>
        <PillGroup label="Độ phân giải" options={SHARE_QUALITIES} value={quality} onChange={setQuality} format={(v) => v} />
        <span className="share__divider" aria-hidden="true" />
        <PillGroup label="Tốc độ khung hình" options={SHARE_FPS} value={fps} onChange={setFps} format={(v) => `${v} FPS`} />
      </div>

      <div className="modal__actions">
        <button className="ui-btn ui-btn--secondary share__cancel" type="button" onClick={onClose}>Hủy</button>
        <button
          className="ui-btn ui-btn--primary share__start"
          type="button"
          data-autofocus
          onClick={() => onStart({ sourceId, title: selected.title, quality, fps })}
        >
          Phát trực tiếp
        </button>
      </div>
    </Modal>
  );
}
