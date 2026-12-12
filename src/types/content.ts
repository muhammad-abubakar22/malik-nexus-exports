import type { ImageMetadata } from 'astro';

export type Division = 'export' | 'import';
export type ContentStatus = 'confirmed' | 'draft';
export type IconName =
  | 'arrow'
  | 'arrow-left'
  | 'arrow-up-right'
  | 'close'
  | 'plus'
  | 'minus'
  | 'search'
  | 'whatsapp'
  | 'phone'
  | 'mail'
  | 'download'
  | 'clipboard-list'
  | 'pause'
  | 'play';

export interface MediaAsset {
  id: string;
  src: ImageMetadata;
  alt: string;
  aspect: '4/5' | '4/3' | '16/9' | '21/9' | '1/1';
  isPlaceholder: boolean;
  creditKey?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  group?: string;
  variants?: string[];
  specNote?: string;
  status: ContentStatus;
}

export interface CategorySpecs {
  origin: string;
  gradesOrVarieties: string;
  hsCode: string;
  packing: string;
  shipping: string;
  minimumOrder: string;
  documents: string;
}

export interface Category {
  slug: string;
  index: string;
  division: Division;
  title: string;
  summary: string;
  intro: string;
  draftNote?: { text: string; status: ContentStatus };
  items: CategoryItem[];
  specs: CategorySpecs;
  heroImage: MediaAsset;
  gallery: MediaAsset[];
  relatedSlugs: string[];
  regulatoryNote?: { text: string; status: ContentStatus };
  seoTitle: string;
  seoDescription: string;
}

export interface CountryTradeNode {
  id: string;
  name: string;
  region: 'Asia' | 'Middle East' | 'Europe' | 'Africa' | 'Americas';
  roles: Division[];
  anchor: [number, number];
  isMicroCountry?: boolean;
  categorySlugs?: string[];
  status: ContentStatus;
  note?: string;
}

export interface ServiceItem {
  index: string;
  title: string;
  description: string;
  status: ContentStatus;
}

export interface InquiryItem {
  id: string;
  label: string;
  categorySlug?: string;
  division?: Division;
  country?: string;
  quantityNote?: string;
  addedAt: number;
}

export interface SiteConfig {
  legalName: string;
  shortName: string;
  phones: string[];
  whatsappNumber: string;
  email: string;
  address: {
    line1: string;
    line2: string;
    city: string;
    country: string;
    coordinates: { lat: number; lon: number };
    googleMapsUrl: string;
  };
  leadership: Array<{ name: string; role: string; photo?: MediaAsset }>;
  credentials: Array<{ label: string; value: string; status: ContentStatus }>;
  inquiryEndpoint: string;
  profilePdf: { path: string; sizeLabel: string };
}
