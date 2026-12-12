import type { ContentStatus, ServiceItem } from '../types/content';

export interface ProcessStep {
  index: string;
  title: string;
  description: string;
  status: ContentStatus;
}

export interface PrincipleItem {
  index: string;
  title: string;
  description: string;
  status: ContentStatus;
}

export interface TradeTermItem {
  label: string;
  value: string;
  status: ContentStatus;
}

export interface FaqItem {
  question: string;
  answer: string;
  status: ContentStatus;
}

export const processSteps: ProcessStep[] = [
  {
    index: '01',
    title: 'Inquiry & Specification',
    description: 'Share product requirements, quantities, and destination.',
    status: 'confirmed',
  },
  {
    index: '02',
    title: 'Sourcing & Supplier Verification',
    description: 'Matching specifications with vetted suppliers and manufacturers.',
    status: 'confirmed',
  },
  {
    index: '03',
    title: 'Quality Inspection & Assurance',
    description: 'Batch checks and quality verification prior to dispatch.',
    status: 'confirmed',
  },
  {
    index: '04',
    title: 'Trade Documentation & Compliance',
    description: 'Preparing required export or import shipping documentation.',
    status: 'confirmed',
  },
  {
    index: '05',
    title: 'Air or Sea Freight & Customs',
    description: 'Coordinating air or sea shipment and customs clearance.',
    status: 'confirmed',
  },
  {
    index: '06',
    title: 'Delivery & Warehousing',
    description: 'Onward distribution, warehousing, or door-to-door handover where required.',
    status: 'confirmed',
  },
];

export const operatingPrinciples: PrincipleItem[] = [
  {
    index: '01',
    title: 'Simultaneous import & export',
    description:
      'Operating in both directions keeps our trade network active and aligned with both buyer and supplier needs.',
    status: 'confirmed',
  },
  {
    index: '02',
    title: 'Established supplier network',
    description:
      'Products sourced from verified growers, manufacturers, and international suppliers.',
    status: 'confirmed',
  },
  {
    index: '03',
    title: 'Coordinated paperwork & freight',
    description:
      'Documentation, freight booking, and shipment tracking handled from one Karachi desk.',
    status: 'confirmed',
  },
  {
    index: '04',
    title: 'Direct communication',
    description:
      'Reach leadership and operations directly by phone or WhatsApp without layers in between.',
    status: 'confirmed',
  },
];

export const serviceItems: ServiceItem[] = [
  {
    index: '01',
    title: 'Product Sourcing & Procurement',
    description:
      'Identifying and procuring Pakistani commodities for overseas buyers and international goods for domestic clients.',
    status: 'confirmed',
  },
  {
    index: '02',
    title: 'Supplier Verification & Audits',
    description:
      'Confirming supplier capacity, product grading, and dispatch readiness prior to order placement.',
    status: 'confirmed',
  },
  {
    index: '03',
    title: 'Import & Export Documentation',
    description:
      'Coordinating commercial invoices, packing lists, and regulatory shipping paperwork.',
    status: 'confirmed',
  },
  {
    index: '04',
    title: 'Air & Sea Freight Management',
    description:
      'Arranging air cargo and bulk or containerised ocean freight from Karachi and international ports.',
    status: 'confirmed',
  },
  {
    index: '05',
    title: 'Customs Clearance',
    description:
      'Managing port customs clearance procedures for inbound and outbound consignments.',
    status: 'confirmed',
  },
  {
    index: '06',
    title: 'Warehousing & Inventory Support',
    description:
      'Temporary storage and inventory handling aligned with shipment schedules.',
    status: 'confirmed',
  },
  {
    index: '07',
    title: 'Distribution & Last-Mile Delivery',
    description:
      'Inland dispatch and local delivery coordination to designated buyer facilities.',
    status: 'confirmed',
  },
  {
    index: '08',
    title: 'Door-to-Door Logistics',
    description:
      'End-to-end freight and handover coordination from origin facility to final destination.',
    status: 'confirmed',
  },
];

// Intentionally empty until owner supplies confirmed Incoterms, payment terms, MOQs, and FAQ answers.
export const tradeTerms: TradeTermItem[] = [];
export const serviceFaqs: FaqItem[] = [];
