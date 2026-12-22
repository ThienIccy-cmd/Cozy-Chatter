const INLINE_TOKEN =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|(?<!\*)\*[^*\n]+\*(?!\*)|(?<!_)_[^_\n]+_(?!_)|@[\p{L}\p{N}_.-]+|#[\p{L}\p{N}_.-]+|https?:\/\/[^\s]+)/gu;

function parseInline(text) {
  return text.split(INLINE_TOKEN).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code className="message__code" key={index}>{part.slice(1, -1)}</code>;
    }
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("~~") && part.endsWith("~~")) {
      return <del key={index}>{part.slice(2, -2)}</del>;
    }
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("@") || part.startsWith("#")) {
      return <span className="message__mention" key={index}>{part}</span>;
    }
    if (/^https?:\/\//i.test(part)) {
      const href = part.replace(/[),.!?]+$/, "");
      return (
        <a className="message__link" href={href} target="_blank" rel="noopener noreferrer" key={index}>
          {part}
        </a>
      );
    }
    return part;
  });
}

export default function MessageText({ text }) {
  return text.split("\n").map((line, index) => {
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const Heading = `h${heading[1].length}`;
      return <Heading className="message__heading" key={index}>{parseInline(heading[2])}</Heading>;
    }

    const quote = line.match(/^>\s?(.+)$/);
    if (quote) {
      return <blockquote className="message__quote" key={index}>{parseInline(quote[1])}</blockquote>;
    }

    const list = line.match(/^([-*]|\d+\.)\s+(.+)$/);
    if (list) {
      return (
        <div
          className="message__list-item"
          data-marker={list[1] === "-" || list[1] === "*" ? "•" : list[1]}
          key={index}
        >
          {parseInline(list[2])}
        </div>
      );
    }

    return line ? <div key={index}>{parseInline(line)}</div> : <div className="message__blank" key={index} />;
  });
}
