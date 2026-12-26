import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { City, Country } from "country-state-city";
import { loadPlaces, searchPlaces } from "../src/shared/locations.ts";

const read = path => JSON.parse(readFileSync(new URL("../public" + path, import.meta.url), "utf8"));

test("generated country files preserve every city, including empty country lists", () => {
  const countries = read("/locations/countries.json");
  assert.equal(countries.length, Country.getAllCountries().length);
  const expected = new Map();
  for (const city of City.getAllCities()) {
    if (!expected.has(city.countryCode)) expected.set(city.countryCode, []);
    expected.get(city.countryCode).push(city.name);
  }
  for (const [code] of countries) {
    const names = read("/locations/" + code + ".json").flatMap(([, names]) => names);
    assert.deepEqual(names.sort(), (expected.get(code) ?? []).sort(), code);
  }
});

test("offline lookup caches requests and ranks codes, aliases and accents", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async path => Response.json(read(path)));
  const countries = await loadPlaces("countries");
  for (const [query, code] of [["eg", "EG"], ["U.S.A.", "US"], ["UK", "GB"], ["UAE", "AE"]]) {
    assert.equal(searchPlaces(countries, query)[0].detail, code);
  }
  const cities = await loadPlaces("US");
  assert.equal(await loadPlaces("US"), cities);
  assert.equal(fetch.mock.callCount(), 2);
  const results = searchPlaces(cities, "Springfield");
  assert.ok(results.some(item => item.detail === "Illinois"));
  assert.ok(results.some(item => item.detail === "Colorado"));
  assert.equal(searchPlaces(await loadPlaces("BR"), "sao paulo")[0].name, "São Paulo");
});
