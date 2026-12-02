// What a control means. Pure, so the rules can be tested away from the bar.

/** A control used: the wheel turned, OK (the first card), Start (Tonight or Now), Back (leave). */
export type Intent =
  | { readonly kind: "turn"; readonly delta: number }
  | { readonly kind: "first" }
  | { readonly kind: "toggle" }
  | { readonly kind: "leave" };

/** The part of a BUSY Bar input event the app reads. */
export interface InputEvent {
  readonly key: "encoder" | "ok" | "start" | "back";
  readonly action: string;
  readonly delta?: number;
}

/**
 * A button sends press, then short (let go within 0.3 s) or long (held), then repeat while still held, then release.
 * Short and long both count as one use, so a slow press is never lost; nothing has a hold of its own, and press,
 * repeat and release count for nothing, so nothing fires twice.
 */
export function decode(event: InputEvent): Intent | null {
  if (event.key === "encoder") return event.delta ? { kind: "turn", delta: event.delta } : null;
  if (event.action !== "short" && event.action !== "long") return null;
  if (event.key === "ok") return { kind: "first" };
  if (event.key === "start") return { kind: "toggle" };
  return { kind: "leave" };
}
