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
