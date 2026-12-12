import { useEffect, useRef } from "react";

export default function EmojiMartPicker({ onPick }) {
  const hostRef = useRef(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  });

  useEffect(() => {
    let picker;
    let cancelled = false;

    // The picker and its data are only downloaded when this opens
    Promise.all([import("emoji-mart"), import("@emoji-mart/data")]).then(
      ([{ Picker }, { default: data }]) => {
        if (cancelled || !hostRef.current) return;

        picker = new Picker({
          data,
          theme: "dark",
          set: "native",
          dynamicWidth: true,
          previewPosition: "none",
          skinTonePosition: "search",
          maxFrequentRows: 2,
          onEmojiSelect: (emoji) => onPickRef.current(emoji.native),
        });
        hostRef.current.appendChild(picker);
      },
    );

    return () => {
      cancelled = true;
      picker?.remove();
    };
  }, []);

  return <div ref={hostRef} />;
}