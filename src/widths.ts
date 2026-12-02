// How wide a text comes out in the fonts the app measures, from the fonts' own advances (the glyph and the gap
// after it). Written by tools/make_widths.py from busy-lib's font maps; do not edit by hand.

/** Each font's advance for the printable ASCII letters from space (32) to tilde (126), one base-36 digit each. */
const ADVANCES = {
  small: "22464552334423234344444444234444555555555245465555554546444333444444443442342644443434464444245",
  bold: "54489982444734467777777777235757a777766775676a877777778b777464755666666665565866665666787665456",
};

/** A letter the tables lack (not printable ASCII) is counted at this width. */
const UNKNOWN = 4;

function width(text: string, table: string): number {
  let sum = 0;
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at) - 32;
    sum += code >= 0 && code < table.length ? parseInt(table[code], 36) : UNKNOWN;
  }
  return sum;
}

/** Width in px of a text in the small font, with the one-pixel gap after its last letter. */
export function smallWidth(text: string): number {
  return width(text, ADVANCES.small);
}

/** Width in px of a text in the bold font, with the one-pixel gap after its last letter. */
export function boldWidth(text: string): number {
  return width(text, ADVANCES.bold);
}
