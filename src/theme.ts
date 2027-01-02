/** The eight slot colours and the one colour a group label gets, as names the stylesheet owns.
    `src/index.css` declares the hexes under `.slot-N` / `.slot-N-dot`, so nothing in here paints: a
    component builds a class name and the stylesheet decides what the colour is. The palette size comes
    from the data contract — `colorId` is validated as an index into these eight. */

export const SLOT_NAMES = [
  "Xanh trời",
  "Xanh ngọc",
  "Xanh lá dịu",
  "Vàng hổ phách",
  "San hô",
  "Oải hương",
  "Hồng mận",
  "Xám xanh",
] as const;

/** The store already bounds `colorId` to 0..7 on the way in, so this is not a repair path: it is the last
    check before a class name is built, because a name outside the eight has no rule behind it and would
    hand back a dot with no colour at all rather than an error. */
function clampSlot(colorId: number): number {
  return Math.min(7, Math.max(0, Number.isFinite(colorId) ? colorId : 0));
}

export function slotClass(colorId: number): string {
  return `slot-${clampSlot(colorId)}`;
}

export function slotDotClass(colorId: number): string {
  return `slot-${clampSlot(colorId)}-dot`;
}

/** One colour everywhere a group label appears, hashed independently of the row's own `colorId`. Two
    labels may land on the same colour: the text is the identifier, the colour only helps scanning. */
export function groupSlotFor(label: string): number {
  let h = 0;
  for (const ch of String(label || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 8;
}
