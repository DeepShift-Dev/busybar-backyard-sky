// The one sound: a soft click of the app's own (tools/make_sounds.py), played on every control so each press is
// answered at once.

import { device } from "@shared/device";

const CLICK = "sounds/click.snd";

export function click(app: string, enabled: boolean): void {
  if (!enabled) return;
  // A click that cannot play is not worth a word: the screen answers the press anyway.
  void device.AudioPlay({ application_name: app, path: CLICK }).catch(() => undefined);
}
