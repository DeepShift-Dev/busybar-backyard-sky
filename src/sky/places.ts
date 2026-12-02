// The cities the BUSY Bar names its time zones after (GET /api/time/tzlist on firmware 1.4.1: 115 names), with
// their coordinates. With no town set, the app takes the city of the bar's time zone as a rough place, the same
// guess the bar's own web page fills in ("Based on your time zone"). "Universal" has no place.
//
// One string rather than an object of 114 keys: it costs the bar's small heap one string.

import type { Place } from "./astro.ts";

const CITIES =
  ";Midway=28.21,-177.38;Adak=51.88,-176.66;Honolulu=21.31,-157.86;Anchorage=61.22,-149.90;Gambier=-23.12,-134.97" +
  ";Inland Empire=33.95,-117.40;Los Angeles=34.05,-118.24;San Francisco=37.77,-122.42;Tijuana=32.51,-117.04" +
  ";Chihuahua=28.63,-106.07;Denver=39.74,-104.99;Phoenix=33.45,-112.07;Chicago=41.88,-87.63;Costa Rica=9.93,-84.08" +
  ";Guadalajara=20.67,-103.35;Houston=29.76,-95.37;Mexico City=19.43,-99.13;Regina=50.45,-104.62;Atlanta=33.75,-84.39" +
  ";Bogota=4.71,-74.07;Boston=42.36,-71.06;Miami=25.77,-80.19;New York=40.71,-74.01;Philadelphia=39.95,-75.17" +
  ";Washington, D.C.=38.90,-77.04;Barbados=13.10,-59.61;Caracas=10.49,-66.88;Halifax=44.65,-63.58;Manaus=-3.10,-60.02" +
  ";St Johns=47.56,-52.71;Buenos Aires=-34.61,-58.38;Godthab=64.18,-51.72;Montevideo=-34.90,-56.19" +
  ";Santiago=-33.45,-70.67;Belo Horizonte=-19.92,-43.94;Rio de Janeiro=-22.91,-43.17;Sao Paulo=-23.55,-46.63" +
  ";South Georgia=-54.28,-36.51;Azores=37.74,-25.67;Cape Verde=14.93,-23.51;Casablanca=33.57,-7.59;London=51.51,-0.13" +
  ";Amsterdam=52.37,4.90;Belgrade=44.79,20.45;Berlin=52.52,13.40;Brazzaville=-4.27,15.28;Brussels=50.85,4.35" +
  ";Madrid=40.42,-3.70;Milan=45.46,9.19;Rome=41.90,12.50;Sarajevo=43.86,18.41;Amman=31.95,35.93;Athens=37.98,23.73" +
  ";Beirut=33.89,35.50;Cairo=30.04,31.24;Harare=-17.83,31.05;Helsinki=60.17,24.94;Jerusalem=31.77,35.21" +
  ";Kaliningrad=54.71,20.51;Kyiv=50.45,30.52;Windhoek=-22.56,17.08;Ankara=39.93,32.86;Baghdad=33.31,44.36" +
  ";Istanbul=41.01,28.98;Kuwait=29.38,47.99;Minsk=53.90,27.57;Moscow=55.76,37.62;Nairobi=-1.29,36.82" +
  ";Tehran=35.69,51.39;Baku=40.41,49.87;Dubai=25.20,55.27;Samara=53.20,50.15;Tbilisi=41.72,44.79;Yerevan=40.18,44.51" +
  ";Kabul=34.53,69.17;Almaty=43.24,76.89;Ashgabat=37.95,58.38;Dushanbe=38.56,68.77;Karachi=24.86,67.01" +
  ";Lahore=31.55,74.34;Yekaterinburg=56.84,60.61;Colombo=6.93,79.85;Delhi=28.61,77.21;Katmandu=27.70,85.32" +
  ";Bishkek=42.87,74.59;Omsk=54.99,73.37;Rangoon=16.87,96.20;Bangkok=13.76,100.50;Jakarta=-6.21,106.85" +
  ";Krasnoyarsk=56.01,92.87;Novosibirsk=55.03,82.92;Beijing=39.90,116.41;Hong Kong=22.32,114.17;Irkutsk=52.29,104.28" +
  ";Kuala Lumpur=3.14,101.69;Perth=-31.95,115.86;Taipei=25.03,121.57;Ulaanbaatar=47.89,106.91;Zhengzhou=34.75,113.65" +
  ";Seoul=37.57,126.98;Tokyo=35.69,139.69;Yakutsk=62.03,129.73;Darwin=-12.46,130.84;Brisbane=-27.47,153.03" +
  ";Guam=13.44,144.79;Vladivostok=43.12,131.89;Adelaide=-34.93,138.60;Hobart=-42.88,147.33;Magadan=59.56,150.80" +
  ";Sydney=-33.87,151.21;Majuro=7.09,171.38;Auckland=-36.85,174.76;Fiji=-18.14,178.44;Tongatapu=-21.14,-175.20;";

/** The coordinates of a time zone's city, or null for a name the table does not have. */
export function timeZonePlace(name: string): Place | null {
  const at = CITIES.indexOf(`;${name}=`);
  if (at < 0) return null;
  const start = at + name.length + 2;
  const [lat, lon] = CITIES.slice(start, CITIES.indexOf(";", start)).split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}
