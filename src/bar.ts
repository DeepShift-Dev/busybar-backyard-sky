// What the app asks the bar: its settings, its time zone (for a rough place when no town is set) and its address
// (for the "set your town" card). The last two may be refused; the app then does without.

import { device } from "@shared/device";
import { loadValues } from "@shared/settings";
import { type Settings, parseSettings } from "./settings.ts";

/** The city the bar's time zone is named after, e.g. "Los Angeles"; null if the bar will not say. */
export async function timeZoneName(): Promise<string | null> {
  try {
    const tz = await device.TimeTimezoneGet();
    return typeof tz.name === "string" && tz.name !== "" ? tz.name : null;
  } catch {
    return null;
  }
}

/** The bar's web page, e.g. "http://192.168.1.20"; null when not on Wi-Fi or not known. */
export async function webAddress(): Promise<string | null> {
  try {
    const wifi = await device.WifiStatusGet();
    const ip = wifi.ip_config?.address;
    return ip ? `http://${ip}` : null;
  } catch {
    return null;
  }
}

/** The app's settings as the bar has them now, checked (see settings.ts); null when the bar did not answer. */
export async function readSettings(timeZone: string | null): Promise<Settings | null> {
  const values = await loadValues();
  return values ? parseSettings(values, timeZone) : null;
}
