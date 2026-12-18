import "./Skeleton.css";

function Bar({ width, strong }) {
  return <span className="sk sk--bar" data-strong={strong || undefined} style={{ width }} />;
}

// Placeholder rows shaped like real messages: avatar, name, then body lines
const MESSAGE_ROWS = [
  { name: 96, lines: ["100%", 167] },
  { name: 64, lines: [149] },
  { name: 112, lines: ["100%", 112] },
  { name: 80, lines: ["70%"] },
];

export function MessageSkeleton({ rows = 3 }) {
  return (
    <div className="sk-messages" aria-hidden="true">
      {MESSAGE_ROWS.slice(0, rows).map((row, index) => (
        <div className="sk-message" key={index}>
          <span className="sk sk--circle" style={{ "--size": "36px" }} data-strong />
          <div className="sk-message__lines">
            <Bar width={row.name} strong />
            {row.lines.map((width, i) => (
              <Bar key={i} width={width} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const MEMBER_WIDTHS = [96, 64, 80, 72, 88, 60];

export function MemberSkeleton({ rows = 5 }) {
  return (
    <div className="sk-members" aria-hidden="true">
      {MEMBER_WIDTHS.slice(0, rows).map((width, index) => (
        <div className="sk-member" key={index}>
          <span className="sk sk--circle" style={{ "--size": "28px" }} data-strong />
          <Bar width={width} />
        </div>
      ))}
    </div>
  );
}
