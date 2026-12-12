// Supports **bold**, `code` and @mention
const TOKEN = /(`[^`]+`|\*\*[^*]+\*\*|@[\p{L}\p{N}_.-]+)/gu;

export default function MessageText({ text }) {
  return text.split(TOKEN).map((part, index) => {
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      return <code className="message__code" key={index}>{part.slice(1, -1)}</code>;
    }
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.length > 1 && part.startsWith("@")) {
      return <span className="message__mention" key={index}>{part}</span>;
    }
    return part;
  });
}