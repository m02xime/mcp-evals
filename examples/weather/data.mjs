// FICTIONAL weather network: made-up stations, deterministic made-up readings (year 2031).
export const STATIONS = {
  "Valmoret": { altitude_m: 1240, region: "North ridge" },
  "Port-Aurel": { altitude_m: 4, region: "Coast" },
  "Brisange": { altitude_m: 310, region: "River valley" },
  "Hautcombe": { altitude_m: 2015, region: "North ridge" },
};

export function reading(station, date) {
  let h = 2166136261;
  for (const ch of `${station}|${date}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const alt = STATIONS[station].altitude_m;
  const tmax = Math.round((18 - alt / 150 + (h % 90) / 10) * 10) / 10;
  const tmin = Math.round((tmax - 6 - ((h >>> 8) % 50) / 10) * 10) / 10;
  const rain = (h >>> 16) % 4 === 0 ? Math.round(((h >>> 4) % 300) / 10 * 3) / 10 : 0;
  return { station, date, temp_max_c: tmax, temp_min_c: tmin, rain_mm: rain };
}
