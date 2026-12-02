// What the two displays show. Front: a picture, a name and one phrase. Back: the view when you face the card's way,
// half the sky from horizon to overhead, with the Moon and planets as small pictures where they will be.

import type { AnimationElement, ImageElement, RectangleElement, TextElement } from "@busy-app/busy-lib";
import { buttonLine, buttonPicture } from "./buttons.ts";
import { DIM, FAINT, SOFT, WHITE } from "./colors.ts";
import { type Card, moonIcon } from "./deck.ts";
import type { Mode } from "./night.ts";
import type { Element } from "./screen.ts";
import { type Body, PLANETS, horizontal } from "./sky/astro.ts";
import type { Plan } from "./sky/tonight.ts";
import type { Tip } from "./tips.ts";
import { wrap180 } from "./sky/units.ts";
import { FIST } from "./sky/words.ts";
import { boldWidth, smallWidth } from "./widths.ts";

type Font = TextElement["font"];
type Align = NonNullable<TextElement["align"]>;
type Display = "front" | "back";
type Box = [left: number, top: number, right: number, bottom: number];


// ---- Front display, 72x16

/** The picture is 14 px square at 1 px from the edges; the text starts 2 px after it. */
const ICON_X = 1;
const TEXT_X = 17;
/** To the display's edge: the last pixel of a text's width is the gap after its last letter. */
export const TEXT_W = 72 - TEXT_X;
/**
 * A tip about a control, laid out like every app's in this family: the button's picture in the 12x16 corner, the
 * words from x 15, both lines in `small`, each at most TIP_W px of letters (to x 70, keeping the 1 px right margin;
 * `smallWidth` counts the gap after the last letter too).
 */
const TIP_X = 15;
export const TIP_W = 56;
/**
 * Text starts its capitals two pixels below `y`. These put the name's capitals on rows 1 to 7 and the phrase's on
 * rows 10 to 14: 1 px from the top and bottom edges, the block centred.
 */
const TITLE_Y = -1;
const PHRASE_Y = 17;
/** Scrolling of a text too long for its room: pixels a minute, then milliseconds. */
const SCROLL = { scroll_rate: 900, scroll_start_delay: 1200, scroll_repeat_delay: 1800 };

function text(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align, display: Display, width?: number): TextElement {
  const element: TextElement = { id, type: "text", text: value, font, color, x, y, align, display };
  return width === undefined ? element : { ...element, width, ...SCROLL };
}

function animation(id: string, name: string, x: number, y: number, loop: boolean): AnimationElement {
  return { id, type: "animation", path: `animations/${name}.anim`, loop, section: "default", x, y, align: "top_left" };
}

function rect(id: string, x: number, y: number, width: number, height: number, color: string): RectangleElement {
  return { id, type: "rectangle", x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, align: "top_left", display: "back" };
}

function ring(id: string, x: number, y: number, width: number, height: number): RectangleElement {
  return { id, type: "rectangle", x, y, width, height, fill: "none", border_width: 1, border_color: WHITE, align: "top_left", display: "back" };
}

function image(id: string, name: string, x: number, y: number, z: number): ImageElement {
  return { id, type: "image", path: `images/${name}.png`, x, y, align: "top_left", display: "back", z_index: z };
}

/** A card on the front: its animated picture, its name (bold when it fits) and one phrase. */
export function card(icon: string, title: string, color: string, phrase: string): Element[] {
  const font: Font = boldWidth(title) <= TEXT_W ? "bold" : "normal";
  return [
    animation("icon", icon, ICON_X, 1, true),
    text("title", title, font, color, TEXT_X, TITLE_Y, "top_left", "front", TEXT_W),
    text("page", phrase, "small", SOFT, TEXT_X, PHRASE_Y, "bottom_left", "front", TEXT_W),
  ];
}

/** The opening animation, as large as the display, played once. */
export function intro(): Element[] {
  return [animation("intro", "intro", 0, 0, false)];
}

// ---- Back display, 160x80 (the right 12 px are the bar's status bar)

const BACK_W = 147;
const HEAD_X = 2;
/** The header's title on row 0, then lines of `small` text 8 px apart from row 11: six lines end above the help. */
const LINE_Y = [0, 11, 19, 27, 35, 43];
/** The chart: overhead at the top (lower when the header has three lines), the horizon at HORIZON. */
const TOP_2 = 24;
const TOP_3 = 30;
const HORIZON = 58;
/** The skyline picture's top row: roofs and trees from there down to the horizon. */
const SKYLINE_TOP = HORIZON - 4;
/** Half the sky, centred on the way the card faces. */
const VIEW = 180;
/**
 * The chart's words are in `small` (BUSY's guidelines: `tiny` reads poorly on the back display). Its capitals start
 * INK_TOP below `y` and are CAPS tall; descenders end before INK_BOTTOM. A label's box spans those rows.
 */
const LABEL: Font = "small";
const INK_TOP = 2;
const CAPS = 5;
const INK_BOTTOM = 9;
/** From a label's `y` to the middle row of its capitals, to centre it beside a picture. */
const MID = INK_TOP + (CAPS >> 1);
/** Clear space kept around a label: 3 px to the next label's letters, and a row above and below. */
const LABEL_PAD = 2;
/** Compass words under the horizon line (capitals on rows 61 to 65), then the two help lines (rows 68 to 72, 74 to 78). */
const COMPASS_Y = HORIZON + 1;
const HELP_Y = [66, 72] as const;
/** The help lines' room, from the left margin to the status bar. */
export const HELP_W = BACK_W - HEAD_X;
const SHORT = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
/** Fist lines at 3 and 6 fists up. */
const FIST_LINES = [30, 60];

const IN_SKY: Body[] = ["moon", ...PLANETS];
const NAMES: Record<Body, string> = { sun: "Sun", moon: "Moon", mercury: "Mercury", venus: "Venus", mars: "Mars", jupiter: "Jupiter", saturn: "Saturn" };
/** The size of each body's picture in src/images (tools/make_art.py). */
const SPRITE: Record<Body, [number, number]> = { sun: [0, 0], moon: [9, 9], mercury: [3, 3], venus: [5, 5], mars: [5, 5], jupiter: [7, 7], saturn: [11, 5] };

type Chart = { facing: number; top: number };

function chartX(c: Chart, az: number): number | null {
  const rel = wrap180(az - c.facing);
  return Math.abs(rel) > VIEW / 2 ? null : Math.round(BACK_W / 2 + (rel / VIEW) * BACK_W);
}

function chartY(c: Chart, alt: number): number {
  return Math.round(HORIZON - (Math.min(90, Math.max(0, alt)) / 90) * (HORIZON - c.top));
}

/**
 * Keeps labels apart: each takes a box, and a new one goes to the first of its spots that is free. A label asked to
 * keep off the lines prefers a spot that no fist line runs through and that stays above the skyline.
 */
class Labels {
  private readonly taken: Box[] = [];
  private readonly top: number;
  private readonly lines: number[];

  constructor(top: number, lines: number[]) {
    this.top = top;
    this.lines = lines;
  }

  take(box: Box): void {
    this.taken.push(box);
  }

  /** The first free spot for a label of this width, or null if none is free (the label is then left out). */
  place(width: number, spots: [number, number][], offLines = false): [number, number] | null {
    const free = ([x, y]: [number, number]): boolean =>
      x >= 1 &&
      x + width <= BACK_W &&
      y + INK_TOP >= this.top - 2 &&
      y + INK_BOTTOM <= HORIZON &&
      this.taken.every(([l, t, r, b]) => x + width <= l || x >= r || y + INK_BOTTOM <= t || y + INK_TOP >= b);
    const clear = ([, y]: [number, number]): boolean =>
      y + INK_BOTTOM <= SKYLINE_TOP && this.lines.every((row) => row < y + INK_TOP || row >= y + INK_BOTTOM);
    const spot = (offLines ? spots.find((s) => free(s) && clear(s)) : undefined) ?? spots.find(free) ?? null;
    if (spot) this.taken.push([spot[0] - LABEL_PAD, spot[1] + INK_TOP - 1, spot[0] + width + LABEL_PAD, spot[1] + INK_BOTTOM + 1]);
    return spot;
  }
}

function header(lines: string[]): Element[] {
  return lines
    .slice(0, LINE_Y.length)
    .map((line, i) => text(`b-line${i}`, line, i === 0 ? "normal" : "small", i === 0 ? WHITE : SOFT, HEAD_X, LINE_Y[i], "top_left", "back", BACK_W - HEAD_X));
}

/** The frame of the view: fist lines, the skyline on the horizon, compass words below it. */
function scenery(c: Chart): Element[] {
  const out: Element[] = FIST_LINES.map((alt, i) => rect(`b-fist${i}`, 0, chartY(c, alt), BACK_W, 1, FAINT));
  out.push(image("b-skyline", "skyline", 0, SKYLINE_TOP, 2));
  out.push(rect("b-horizon", 0, HORIZON + 1, BACK_W, 1, DIM));
  SHORT.forEach((word, k) => {
    const x = chartX(c, k * 45);
    // A word at the very edge of the view would be cut in half: it is left out.
    const half = smallWidth(word) >> 1;
    if (x !== null && x - half >= 0 && x + half <= BACK_W) out.push(text(`b-dir${k}`, word, LABEL, SOFT, x, COMPASS_Y, "top_mid", "back"));
  });
  return out;
}

/** Something drawn on the chart: its elements, the boxes it covers, and its name with the spots to try for it. */
type Mark = { elements: Element[]; boxes: Box[]; id: string; words: string; color: string; spots: (w: number) => [number, number][] };

/** The Moon and planets above the horizon at the card's moment, the picked one ringed and first. */
function bodyMarks(shown: Card, plan: Plan, c: Chart): Mark[] {
  const marks: Mark[] = [];
  for (const body of IN_SKY) {
    const seen = plan.track.seen(body, shown.at, plan.place);
    const x = chartX(c, seen.az);
    if (seen.alt < 0 || x === null) continue;
    const y = chartY(c, seen.alt);
    const [w, h] = SPRITE[body];
    const left = x - (w >> 1);
    const top = y - (h >> 1);
    const focus = shown.focus === body;
    const elements: Element[] = [image(`b-${body}`, body === "moon" ? moonIcon(shown.at, plan.place) : body, left, top, 1)];
    const boxes: Box[] = [[left - 1, top - 1, left + w + 1, top + h + 1]];
    if (focus) {
      elements.push(ring("b-ring", left - 2, top - 2, w + 4, h + 4));
      boxes.push([left - 3, top - 3, left + w + 3, top + h + 3]);
    }
    // 2 px between the name and its picture (or its ring): right, left, above, below.
    const gap = (w >> 1) + (focus ? 5 : 3);
    const spots = (n: number): [number, number][] => [[x + gap, y - MID], [x - gap - n, y - MID], [x - (n >> 1), y - gap - INK_BOTTOM], [x - (n >> 1), y + gap - INK_TOP]];
    const mark: Mark = { elements, boxes, id: `b-name-${body}`, words: NAMES[body], color: focus ? WHITE : SOFT, spots };
    if (focus) marks.unshift(mark);
    else marks.push(mark);
  }
  return marks;
}

/** A meteor shower's radiant: the point its meteors seem to come from. */
function radiantMarks(shown: Card, plan: Plan, c: Chart): Mark[] {
  if (!shown.radiant) return [];
  const r = horizontal({ ra: shown.radiant.ra, dec: shown.radiant.dec, dist: 1 }, plan.place, shown.at);
  const x = chartX(c, r.az);
  if (r.alt <= 0 || x === null) return [];
  const y = chartY(c, r.alt);
  return [
    {
      elements: [rect("b-rad-h", x - 3, y, 7, 1, WHITE), rect("b-rad-v", x, y - 3, 1, 7, WHITE)],
      boxes: [[x - 3, y - 3, x + 4, y + 4]],
      id: "b-rad",
      words: "meteors come from here",
      color: SOFT,
      spots: (n) => [[x + 5, y - MID], [x - 5 - n, y - MID], [x - (n >> 1), y + 5 - INK_TOP], [x - (n >> 1), y - 4 - INK_BOTTOM]],
    },
  ];
}

/** The names of the marks, in order, each in its first free spot: no picture or label is written over. */
function names(marks: Mark[], labels: Labels): Element[] {
  const out: Element[] = [];
  for (const m of marks) {
    const w = smallWidth(m.words);
    const spot = labels.place(w, m.spots(w));
    if (spot) out.push(text(m.id, m.words, LABEL, m.color, spot[0], spot[1], "top_left", "back"));
  }
  return out;
}

/** "3 fists" and "6 fists" on their lines, at the left edge or else the right, wherever no picture is. */
function fistLabels(c: Chart, labels: Labels): Element[] {
  const out: Element[] = [];
  FIST_LINES.forEach((alt, i) => {
    // The capitals end 1 px above the line.
    const y = chartY(c, alt) - 1 - CAPS - INK_TOP;
    const words = `${alt / FIST} fists`;
    const w = smallWidth(words);
    const spot = labels.place(w, [[1, y], [BACK_W - w, y]]);
    if (spot) out.push(text(`b-fistlabel${i}`, words, LABEL, DIM, spot[0], spot[1], "top_left", "back"));
  });
  return out;
}

/** The moment of the view, in a free corner. */
function moment(shown: Card, c: Chart, labels: Labels): Element[] {
  if (shown.atText === "") return [];
  const words = shown.atText === "now" ? "sky now" : `sky at ${shown.atText}`;
  const w = smallWidth(words);
  // Just above the skyline at the right if no fist line crosses it there, or else at the top of the chart.
  const low = SKYLINE_TOP - INK_BOTTOM;
  const high = c.top - 2 - INK_TOP;
  const spot = labels.place(w, [[BACK_W - w, low], [BACK_W - w, high], [BACK_W >> 1, high]], true);
  return spot ? [text("b-at", words, LABEL, DIM, spot[0], spot[1], "top_left", "back")] : [];
}

/** The two help lines at the foot of the back display. */
function helpText(help: Help): Element[] {
  return [text("b-help0", help[0], LABEL, DIM, HEAD_X, HELP_Y[0], "top_left", "back"), text("b-help1", help[1], LABEL, DIM, HEAD_X, HELP_Y[1], "top_left", "back")];
}

/** The back display for a card: header, the view and the help lines naming the controls. */
export function back(shown: Card, plan: Plan | null, help: Help): Element[] {
  const out = [...header(shown.head), ...helpText(help)];
  if (!plan || shown.chart === "none") return out;
  const c: Chart = { facing: shown.facing, top: shown.head.length >= 3 ? TOP_3 : TOP_2 };
  const labels = new Labels(c.top, FIST_LINES.map((alt) => chartY(c, alt)));
  out.push(...scenery(c));
  // The pictures first, so no label is written over one; then the names, the fist labels and the moment, in that
  // order of worth, each left out when the chart has no room for it.
  const marks = [...(shown.chart === "sky" ? bodyMarks(shown, plan, c) : []), ...radiantMarks(shown, plan, c)];
  for (const m of marks) {
    out.push(...m.elements);
    for (const box of m.boxes) labels.take(box);
  }
  out.push(...names(marks, labels));
  out.push(...fistLabels(c, labels));
  out.push(...moment(shown, c, labels));
  return out;
}

/**
 * A plain back display: a title and its lines (up to five, one sentence or part of one each), with the help lines when
 * given (tips and messages).
 */
export function backMessage(title: string, lines: string | readonly string[], help?: Help): Element[] {
  const all = [title, ...(typeof lines === "string" ? [lines] : lines)];
  return help ? [...header(all), ...helpText(help)] : header(all);
}

// ---- Help lines: every control that does something on the screen, Start/Pause first, Back always

/** Line 1: Start/Pause, OK, the wheel. Line 2: Back. */
export type Help = readonly [string, string];

/** On the cards (and messages over them): Start switches to the other list (without a town, it says to set one). */
export function cardHelp(mode: Mode): Help {
  return [`START: ${mode === "now" ? "TONIGHT" : "NOW"}   OK: FIRST   TURN: NEXT`, "BACK: LEAVE"];
}

/** On the tips: every control moves on to the next card; Back puts them away. */
export const TIP_HELP: Help = ["START: NEXT   OK: NEXT   TURN: NEXT", "BACK: END TIPS"];

// ---- Whole frames, both displays

/** A card on both displays, showing its `page`-th phrase. */
export function cardFrame(shown: Card, page: number, plan: Plan | null, help: Help): Element[] {
  return [...card(shown.icon, shown.title, shown.color, shown.pages[page % shown.pages.length]), ...back(shown, plan, help)];
}

/**
 * A tip on both displays, showing its `line`-th line. One about a control: the button's picture, the control in white
 * and what it does in the soft white, the control's name in button blue. One about an idea: the card layout with its
 * own animation. The back says the same in sentences.
 */
export function tipFrame(tip: Tip, line: number): Element[] {
  const back = backMessage(tip.title, tip.back, TIP_HELP);
  if (tip.kind === "idea") return [...card(tip.icon, tip.title, WHITE, tip.lines[line % tip.lines.length]), ...back];
  return [
    buttonPicture(tip.button),
    ...buttonLine("title", tip.title, WHITE, TIP_X, TITLE_Y, "top_left"),
    ...buttonLine("page", tip.lines[0], SOFT, TIP_X, PHRASE_Y, "bottom_left"),
    ...back,
  ];
}

/**
 * A message on both displays: a picture, a title and a line, and on the back its own lines (`back`: a title, then up
 * to five lines) and the help lines.
 */
export function messageFrame(icon: string, title: string, line: string, color: string, help: Help, back: readonly string[] = [title, line]): Element[] {
  return [...card(icon, title, color, line), ...backMessage(back[0] ?? title, back.slice(1), help)];
}
