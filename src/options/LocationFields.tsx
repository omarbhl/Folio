import { useEffect, useMemo, useRef, useState } from "react";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList, ComboboxEmpty } from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import { loadPlaces, normalize, searchPlaces, type Place } from "@/shared/locations";
import type { PersonalProfile } from "@/shared/types";

function usePlaces(key: string) {
  const [result, setResult] = useState<{ key: string; places: Place[]; failed?: boolean }>();
  useEffect(() => {
    if (!key) return;
    let active = true;
    loadPlaces(key).then(
      places => { if (active) setResult({ key, places }); },
      () => { if (active) setResult({ key, places: [], failed: true }); }
    );
    return () => { active = false; };
  }, [key]);
  return result?.key === key ? result : undefined;
}

function Flag({ code }: { code: string }) {
  return <span aria-hidden="true" className="country-flag">
    {String.fromCodePoint(...Array.from(code, c => c.charCodeAt(0) + 127397))}
  </span>;
}

type PickerProps = {
  id: "country" | "city";
  data: ReturnType<typeof usePlaces>;
  selected?: Place;
  text: string;
  disabled?: boolean;
  change: (place: Place | null) => void;
};

function PlacePicker({ id, data, selected, text, disabled, change }: PickerProps) {
  const country = id === "country";
  const anchor = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const manual = !country || data?.failed;
  const matches = useMemo(() => searchPlaces(data?.places ?? [], query ?? ""), [data, query]);
  const custom = manual && query?.trim() && !matches[0]?.keys.includes(normalize(query))
    ? { name: query.trim(), detail: "", keys: [], custom: true } : null;
  const items = country ? matches.slice() : matches.slice(0, 40);
  if (!query && selected && !items.includes(selected)) items.unshift(selected);
  if (custom) items.splice(Math.min(4, items.length), 0, custom);
  const value = selected ?? (text ? { name: text, detail: "", keys: [] } : null);
  const placeholder = disabled ? "Select country first" : !data ? "Loading…" :
    country && !manual ? "Search country" : country ? "Enter country" : "Search or enter city";
  return (
    <div className="personal-field">
      <Label htmlFor={id}>{country ? "Country" : "City"}</Label>
      <Combobox<Place> items={items} filter={null} disabled={disabled}
        value={value} inputValue={query ?? value?.name ?? ""}
        itemToStringLabel={item => item.name}
        itemToStringValue={item => JSON.stringify([item.name, item.detail])}
        isItemEqualToValue={(a, b) => a.name === b.name && a.detail === b.detail}
        onInputValueChange={(input, event) => {
          if (event.reason === "input-change" || event.reason === "input-clear") setQuery(input);
          if (event.reason === "clear-press") setQuery(null);
        }}
        onValueChange={(item, event) => {
          if (item || event.reason === "clear-press") {
            change(item);
            setQuery(null);
          }
        }}
        onOpenChange={(open, event) => {
          if (open) return;
          if (query !== null && (event.reason === "focus-out" || event.reason === "outside-press")) {
            if (!query.trim()) change(null);
            else if (matches[0]?.keys.includes(normalize(query))) change(matches[0]);
            else if (custom) change(custom);
          }
          setQuery(null);
        }}>
        <div ref={anchor} className="relative min-w-0">
          {country && selected && query === null && <span className="pointer-events-none absolute inset-y-0 left-3 z-1 flex items-center"><Flag code={selected.detail} /></span>}
          <ComboboxInput id={id} disabled={disabled} placeholder={placeholder} showClear={!!value || !!query}
            className={country && selected && query === null ? "pl-8" : ""}
            onFocus={event => event.currentTarget.select()} />
        </div>
        <ComboboxContent anchor={anchor} className="min-w-0">
          <ComboboxEmpty>{!data ? "Loading…" : data.failed ? "Suggestions unavailable. Type a value." :
            manual ? "Type your city to add it" : "No matching country"}</ComboboxEmpty>
          <ComboboxList className={!country && matches.length > 40
            ? "max-h-[min(200px,calc(var(--available-height)-40px))]"
            : "max-h-[min(240px,var(--available-height))]"}>
            {(item: Place) => (
              <ComboboxItem key={JSON.stringify([item.name, item.detail])} value={item} className="min-h-10 gap-2">
                {country && item.detail && <Flag code={item.detail} />}
                <span className="min-w-0 break-words">{item.custom ? 'Use “' + item.name + '”' : item.name}</span>
                {item.detail && <span className="ml-auto max-w-1/2 truncate text-xs text-muted-foreground" title={item.detail}>{item.detail}</span>}
              </ComboboxItem>
            )}
          </ComboboxList>
          {!country && matches.length > 40 && <p className="px-3 py-2 text-xs text-muted-foreground">Type more to narrow {matches.length.toLocaleString()} results</p>}
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

export function LocationFields({ personal, update }: {
  personal: PersonalProfile;
  update: (patch: Partial<PersonalProfile>) => void;
}) {
  const countries = usePlaces("countries");
  const name = normalize(personal.country);
  const country = countries?.places.find(p => p.keys.includes(name))
    ?? countries?.places.find(p => p.detail === personal.countryCode);
  const code = country?.detail ?? "";
  const cities = usePlaces(code);
  const city = useMemo(() => cities?.places.find(p => p.name === personal.city &&
    (!personal.region || p.detail === personal.region)), [cities, personal.city, personal.region]);
  return <>
    <PlacePicker id="country" data={countries} selected={country} text={personal.country}
      change={item => {
        const name = item?.name ?? "";
        const same = country ? code === item?.detail : name === personal.country;
        update({ country: name, countryCode: item?.detail ?? "", ...(!same && { city: "", region: "" }) });
      }} />
    <PlacePicker key={personal.country} id="city" data={code ? cities : { key: "", places: [] }}
      disabled={!personal.country} selected={city} text={personal.city}
      change={item => update({ city: item?.name ?? "", region: item?.detail ?? "", countryCode: code })} />
  </>;
}
