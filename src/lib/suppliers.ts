import { SupplierSuggestion } from '../types/quote';

/**
 * Generate supplier search links for a given material name.
 * Returns links to Screwfix, Toolstation, and a Google Shopping fallback.
 */
export function generateSupplierLinks(materialName: string): SupplierSuggestion[] {
  const encoded = encodeURIComponent(materialName);

  return [
    {
      supplier: 'Screwfix',
      search_url: `https://www.screwfix.com/search?search=${encoded}`,
    },
    {
      supplier: 'Toolstation',
      search_url: `https://www.toolstation.com/search?q=${encoded}`,
    },
    {
      supplier: 'Google',
      search_url: `https://www.google.co.uk/search?q=${encoded}+buy+uk&tbm=shop`,
    },
  ];
}

/**
 * SPT-174 — public-facing customer service / order line for the major
 * UK trade suppliers. Used by PartCard's pickup popup so the
 * electrician can dial the supplier directly (e.g. to confirm stock
 * before driving to a branch). These are corporate numbers; in the
 * future we'll let users save their preferred local-branch number
 * via Settings.
 */
export const SUPPLIER_PHONE_NUMBERS: Record<string, string> = {
  Screwfix: '03330 112 112',
  Toolstation: '0808 100 7211',
  CEF: '01992 410100',
  Edmundson: '0161 786 6300',
  YESSS: '0808 196 0100',
  Wickes: '0330 123 4123',
};

/**
 * Find the supplier's branch finder URL — useful when the electrician
 * wants the local branch's number and opening hours rather than the
 * generic order line.
 */
export const SUPPLIER_BRANCH_FINDERS: Record<string, string> = {
  Screwfix: 'https://www.screwfix.com/store-locator',
  Toolstation: 'https://www.toolstation.com/branches',
  CEF: 'https://www.cef.co.uk/branch-locator',
  Edmundson: 'https://www.edmundson-electrical.co.uk/branches',
  YESSS: 'https://www.yesss.co.uk/branch-finder',
  Wickes: 'https://www.wickes.co.uk/store-locator',
};
