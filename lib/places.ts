// Countries, states and cities for the Search page. City lists come from GeoNames (geonames.org, CC BY 4.0):
// places with more than 15,000 people. Only the server reads the file; the page asks for one list at a time.
import places from "./places.json";

const data = places as Record<string, { name: string; states: Record<string, string[]> }>;

export const countries = () => Object.entries(data).map(([code, c]) => ({ code, name: c.name }));
export const countryName = (code: string) => data[code]?.name ?? "";
export const statesOf = (code: string) => Object.keys(data[code]?.states ?? {});
export const citiesOf = (code: string, state: string) => data[code]?.states[state] ?? [];
