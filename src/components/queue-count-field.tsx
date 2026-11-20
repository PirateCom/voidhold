"use client";

import { UNIT_QUEUE_CAP } from "@/lib/game/catalog";
import { useEffect, useState } from "react";

export function QueueCountField({
  value,
  maxAffordable,
  onChange,
}: {
  value: number;
  maxAffordable: number;
  onChange: (n: number) => void;
}) {
  const room = Math.max(0, Math.min(UNIT_QUEUE_CAP, Math.floor(maxAffordable)));
  const cap = Math.max(1, room);
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  function commit(raw: string) {
    const digits = raw.replace(/\D/g, "");
    const n = digits === "" ? 1 : Math.max(1, Math.min(cap, Number(digits)));
    onChange(n);
    setDraft(String(n));
  }

  return (
    <div className="mt-3">
      <p className="text-xs text-[var(--muted-fg)]">
        Queue {room > 0 ? `(max ${room.toLocaleString()})` : ""}
      </p>
      <div className="mt-1 flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          enterKeyHint="done"
          value={focused ? draft : String(value)}
          onFocus={(e) => {
            setFocused(true);
            setDraft(String(value));
            e.currentTarget.select();
          }}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, "");
            setDraft(next);
            if (next === "") return;
            const n = Number(next);
            if (n >= 1 && n <= cap) onChange(n);
          }}
          onBlur={() => {
            setFocused(false);
            commit(draft);
          }}
          className="sci-input h-11 min-w-0 flex-1 px-3"
          aria-label="Queue count"
        />
        <button
          type="button"
          disabled={room < 1}
          onClick={() => {
            onChange(room);
            setDraft(String(room));
          }}
          className="sci-btn sci-btn-muted h-11 shrink-0 px-4"
        >
          Max
        </button>
      </div>
    </div>
  );
}
