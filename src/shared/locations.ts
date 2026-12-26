export type Place = {
  name: string;
  detail: string;
  keys: string[];
  custom?: boolean;
};

const aliases: Record<string, string[]> = {
  US: ["USA", "United States of America", "America"],
  GB: ["UK", "Great Britain", "Britain"],
  AE: ["UAE"],
  MA: ["Maroc"],
};

export function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}|\./gu, "").toLowerCase().trim();
}

const cache = new Map<string, Promise<Place[]>>();

export function loadPlaces(key: string): Promise<Place[]> {
  if (key !== "countries" && !/^[A-Z]{2}$/.test(key)) return Promise.resolve([]);
  const cached = cache.get(key);
  if (cached) return cached;
  const pending = fetch("/locations/" + key + ".json").then(async response => {
    if (!response.ok) throw new Error("Location data unavailable");
    if (key === "countries") {
      const rows: [string, string, string][] = await response.json();
      return rows.map(([code, name, phone]) => ({
        name, detail: code, keys: [name, code, ...(aliases[code] ?? []), "+" + phone].map(normalize)
      }));
    }
    const groups: [string, string[]][] = await response.json();
    return groups.flatMap(([region, names]) => names.map(name => ({
      name, detail: region, keys: [normalize(name)]
    }))).sort((a, b) => a.name.localeCompare(b.name));
  }).catch(error => {
    cache.delete(key);
    throw error;
  });
  if (cache.size >= 6) {
    const oldest = [...cache.keys()].find(k => k !== "countries");
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, pending);
  return pending;
}

export function searchPlaces(places: Place[], input: string) {
  const query = normalize(input);
  if (!query) return places;
  const exact: Place[] = [], prefix: Place[] = [], other: Place[] = [];
  for (const place of places) {
    if (place.keys.includes(query)) exact.push(place);
    else if (place.keys.some(key => key.startsWith(query))) prefix.push(place);
    else if (place.keys.some(key => key.includes(query))) other.push(place);
  }
  return [...exact, ...prefix, ...other];
}
