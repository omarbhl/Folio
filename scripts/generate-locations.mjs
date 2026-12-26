import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { City, Country, State } from "country-state-city";

const output = new URL("../public/locations/", import.meta.url);
mkdirSync(output, { recursive: true });
const write = (name, data) => writeFileSync(new URL(name + ".json", output), JSON.stringify(data));
const countries = Country.getAllCountries();
write("countries", countries.map(({ isoCode, name, phonecode }) => [isoCode, name, phonecode]));

// Store each region once, even when it contains thousands of cities.
const regions = new Map(State.getAllStates().map(s => [s.countryCode + ":" + s.isoCode, s.name]));
const groups = new Map(countries.map(c => [c.isoCode, new Map()]));
for (const { name, countryCode, stateCode } of City.getAllCities()) {
  const country = groups.get(countryCode);
  if (!country.has(stateCode)) country.set(stateCode, []);
  country.get(stateCode).push(name);
}
for (const [code, states] of groups) {
  write(code, Array.from(states, ([id, cities]) => [regions.get(code + ":" + id) || id, cities]));
}

const assets = {
  "country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2": "flags.woff2",
  "country-flag-emoji-polyfill/LICENSE.md": "flags-license.md",
  "country-state-city/LICENSE": "locations-license.txt",
};
for (const [source, target] of Object.entries(assets)) {
  copyFileSync(new URL("../node_modules/" + source, import.meta.url), new URL(target, output));
}
