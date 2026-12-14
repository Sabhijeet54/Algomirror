/**
 * The company name shown in the browser tab, picked from the domain the page was opened on. Each brand has its own
 * domain (the same app serves them all); anything else, including localhost, shows the default company.
 */
const BRAND_NAMES: { domain: string; name: string }[] = [
  { domain: 'silverlinesolution.in', name: 'Silverline Solution' },
  { domain: 'traderichtechnologies.com', name: 'Trader Technologies' },
];
export const DEFAULT_BRAND_NAME = 'Sanchay Technologies';

export function brandNameFor(host: string | null | undefined): string {
  const h = (host ?? '').split(',')[0]!.split(':')[0]!.trim().toLowerCase();
  const hit = BRAND_NAMES.find((b) => h === b.domain || h.endsWith(`.${b.domain}`));
  return hit?.name ?? DEFAULT_BRAND_NAME;
}
