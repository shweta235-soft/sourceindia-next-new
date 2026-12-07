/** Maps India Post post-office locations to SourceIndia's existing city IDs.
 * Never invent a city ID and never choose arbitrarily among multiple matches.
 */
export type RegistrationCity = { id: number | string; name: string };
type PostalOffice = Record<string, unknown>;

function normalizedName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.normalize('NFKC').trim()
    .replace(/\s+(?:S\.?\s*O\.?|B\.?\s*O\.?|H\.?\s*O\.?)$/i, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-zA-Z0-9]+/g, ' ').trim().toLowerCase();
}

function oneCity(cities: RegistrationCity[], candidates: unknown[]): RegistrationCity | null {
  const keys = new Set(candidates.map(normalizedName).filter(Boolean));
  const matches = cities.filter(city => keys.has(normalizedName(city.name)));
  const ids = new Set(matches.map(city => String(city.id)));
  return ids.size === 1 ? matches[0] : null;
}

export function matchRegistrationPostalCity(cities: RegistrationCity[], rawOffices: unknown[]): RegistrationCity | null {
  const offices = rawOffices.filter((v): v is PostalOffice => Boolean(v) && typeof v === 'object' && !Array.isArray(v));
  // Prefer the main post office; the postal District is often NOT the city.
  const main = offices.filter(o => /^(?:sub|head)\s+post\s+office$/i.test(String(o.BranchType ?? '').trim()));
  if (main.length) {
    const city = oneCity(cities, main.map(o => o.Name));
    if (city) return city;
    // An ambiguous main-office match must be chosen by the user, not guessed.
    const found = cities.filter(c => new Set(main.map(o => normalizedName(o.Name))).has(normalizedName(c.name)));
    if (new Set(found.map(c => String(c.id))).size > 1) return null;
  }
  // A unique post-office town match is more specific than a district label.
  const officeCity = oneCity(cities, offices.map(o => o.Name));
  if (officeCity) return officeCity;
  const officeKeys = new Set(offices.map(o => normalizedName(o.Name)).filter(Boolean));
  if (new Set(cities.filter(c => officeKeys.has(normalizedName(c.name))).map(c => String(c.id))).size > 1) return null;
  // Some areas only have their district in the city catalog.
  return oneCity(cities, offices.map(o => o.District));
}
