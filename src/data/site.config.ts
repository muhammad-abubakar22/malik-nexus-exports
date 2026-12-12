import type { SiteConfig } from '../types/content';

export interface NavCategoryEntry {
  index: string;
  slug: string;
  title: string;
}

export const siteConfig: SiteConfig = {
  legalName: 'Malik Nexus Exports SMC Pvt Ltd',
  shortName: 'Malik Nexus Exports',
  phones: ['+92 330 6142442', '+92 330 8354178'],
  whatsappNumber: '923306142442',
  email: 'maliknexusexport@gmail.com',
  address: {
    line1: 'Office No. 36A, 4th Floor, RJ Shopping Mall',
    line2: 'Rashid Minhas Road, Gulshan-e-Iqbal',
    city: 'Karachi',
    country: 'Pakistan',
    coordinates: { lat: 24.8607, lon: 67.0011 },
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=RJ+Shopping+Mall+Rashid+Minhas+Road+Gulshan-e-Iqbal+Karachi+Pakistan',
  },
  leadership: [
    { name: 'Malik Attiq ur Rehman', role: 'CEO' },
    { name: 'Kashif Malik', role: 'Director' },
  ],
  credentials: [],
  inquiryEndpoint: 'https://example.invalid/api/inquiry-placeholder',
  profilePdf: {
    path: '/docs/Malik-Nexus-Exports-Company-Profile-2026.pdf',
    sizeLabel: '1.8 MB PDF',
  },
};

export const PRIMARY_NAV = [
  { label: 'Exports', href: '/exports' },
  { label: 'Imports', href: '/imports' },
  { label: 'Network', href: '/network' },
  { label: 'Services', href: '/services' },
  { label: 'About', href: '/about' },
] as const;

export const EXPORT_NAV_CATEGORIES: readonly NavCategoryEntry[] = [
  { index: '01', slug: 'rice', title: 'Rice' },
  { index: '02', slug: 'onions-potatoes', title: 'Onions & Potatoes' },
  { index: '03', slug: 'mangoes', title: 'Mangoes' },
  { index: '04', slug: 'kinnow', title: 'Kinnow' },
  { index: '05', slug: 'sesame-groundnuts', title: 'Sesame & Groundnuts' },
  { index: '06', slug: 'salt', title: 'Himalayan & Sea Salt' },
  { index: '07', slug: 'animal-feed-dairy', title: 'Animal Feed & Dairy' },
  { index: '08', slug: 'textile-leather', title: 'Textile & Leather' },
  { index: '09', slug: 'seafood', title: 'Seafood' },
];

export const IMPORT_NAV_CATEGORIES: readonly NavCategoryEntry[] = [
  { index: '01', slug: 'scrap-tyres', title: 'Scrap & Tyres' },
  { index: '02', slug: 'chemicals', title: 'Industrial Chemicals' },
  { index: '03', slug: 'animal-feed', title: 'Animal Feed' },
  { index: '04', slug: 'betel-nuts-coconut', title: 'Betel Nuts & Coconut' },
  { index: '05', slug: 'biomedical', title: 'Biomedical Equipment' },
  { index: '06', slug: 'fire-safety', title: 'Fire & Safety' },
  { index: '07', slug: 'electronics', title: 'Electronics & Mobile' },
  { index: '08', slug: 'solar-energy', title: 'Solar & Energy' },
  { index: '09', slug: 'machinery-hardware', title: 'Machinery, Hardware & Sanitary Ware' },
];

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
