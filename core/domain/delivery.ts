import { z } from "zod";

export const coordinates = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type Point = z.infer<typeof coordinates>;
export const zoneSchema = z.object({
  id: z.string().min(1).max(64),
  parent: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(55),
  ar: z.string().trim().min(1).max(55),
  fee: z.int().min(0).max(99999999),
  enabled: z.boolean(),
  popular: z.boolean(),
  center: coordinates.optional(),
  version: z.int().nonnegative(),
});
export type Zone = z.infer<typeof zoneSchema>;
export const zonesSchema = z.array(zoneSchema).refine((rows) => {
  const byId = new Map(rows.map((z) => [z.id, z]));
  if (byId.size !== rows.length) return false;
  const names = new Set<string>();
  for (const zone of rows) {
    if (zone.parent) {
      const parent = byId.get(zone.parent);
      if (
        !parent ||
        (parent.parent && !byId.has(parent.parent)) ||
        (parent.parent && byId.get(parent.parent)?.parent)
      )
        return false;
    }
    for (const value of new Set([
      zone.name.toLowerCase(),
      zone.ar.toLowerCase(),
    ])) {
      const key = JSON.stringify([zone.parent, value]);
      if (names.has(key)) return false;
      names.add(key);
    }
  }
  return true;
});
export function sampleZones(): Zone[] {
  function zone(
    id: string,
    parent: string | undefined,
    name: string,
    ar: string,
    fee: number,
    latitude: number,
    longitude: number,
    popular = false,
  ): Zone {
    return {
      id,
      parent,
      name,
      ar,
      fee: fee * 100,
      center: { latitude, longitude },
      enabled: true,
      popular,
      version: 1,
    };
  }
  return [
    zone("eg", undefined, "Egypt", "مصر", 85, 26.8, 30.8),
    zone("cairo", "eg", "Cairo", "القاهرة", 45, 30.0444, 31.2357),
    zone("giza", "eg", "Giza", "الجيزة", 50, 30.013, 31.21),
    zone("alex", "eg", "Alexandria", "الإسكندرية", 65, 31.2, 29.92),
    zone("maadi", "cairo", "Maadi", "المعادي", 35, 29.96, 31.255, true),
    zone("nasr", "cairo", "Nasr City", "مدينة نصر", 40, 30.054, 31.345, true),
    zone("helio", "cairo", "Heliopolis", "مصر الجديدة", 45, 30.091, 31.321),
    zone("zamalek", "cairo", "Zamalek", "الزمالك", 40, 30.062, 31.218),
    zone(
      "new-cairo",
      "cairo",
      "New Cairo",
      "القاهرة الجديدة",
      55,
      30.018,
      31.49,
      true,
    ),
    zone("dokki", "giza", "Dokki", "الدقي", 35, 30.038, 31.211, true),
    zone("mohandessin", "giza", "Mohandessin", "المهندسين", 45, 30.053, 31.201),
    zone("zayed", "giza", "Sheikh Zayed", "الشيخ زايد", 60, 30.05, 30.98),
    zone(
      "october",
      "giza",
      "6th of October",
      "السادس من أكتوبر",
      65,
      29.97,
      30.94,
    ),
    zone("smouha", "alex", "Smouha", "سموحة", 55, 31.21, 29.946, true),
    zone("sidi", "alex", "Sidi Gaber", "سيدي جابر", 60, 31.219, 29.944),
    zone("montaza", "alex", "Montaza", "المنتزه", 70, 31.285, 30.014),
  ];
}
export function quote(
  zones: Zone[],
  country: string,
  city: string,
  district: string,
) {
  const match = (name: string, parent?: string) =>
    zones.find(
      (z) =>
        z.parent === parent &&
        [z.name, z.ar].some(
          (n) => n.toLowerCase() === name.trim().toLowerCase(),
        ),
    );
  const nation = match(country);
  const town = nation && match(city, nation.id);
  const area = town && match(district, town.id);
  const valid =
    nation?.enabled && town?.enabled !== false && area?.enabled !== false;
  const rate = area ?? town ?? nation;
  const center = area?.center ?? town?.center ?? nation?.center;
  return {
    nation,
    town,
    area,
    rate,
    center,
    fee: valid ? rate?.fee : undefined,
  };
}
