import { users } from "../../data/session";
import "./TypingIndicator.css";

export default function TypingIndicator({ ids }) {
  const names = ids.map((id) => users[id]?.name ?? "Ai đó");
  const who = names.length > 3 ? "Nhiều người" : names.join(", ");
  return (
    <div className="typing" role="status">
      {names.length > 0 && (
        <>
          <span className="typing__dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="typing__text"><strong>{who}</strong> đang gõ…</span>
        </>
      )}
    </div>
  );
}
