import type { LocalizedRecord } from '../language/catalog';
export type ProductVariantKey = string;

export interface ProductVariant extends LocalizedRecord {
  id: string;
  name: string;
  persianName?: string;
  subtitle: string;
  tagline: string;
  slug: string;
  description: string;
  persianDescription?: string;
  ingredients: string[];
  flavorProfile?: string[];
  origin: string;
  weight: string;
  dimensions?: string;
  price?: number;
  glassSpecs?: {
    material: string;
    lidType: string;
    seal: string;
    uvProtection: string;
  };
  nutritionalHighlights?: {
    protein: string;
    healthyFats: string;
    caloriesPerServing: string;
    keyMineral: string;
  };
  pairingSuggestion?: string;
  idealMoment?: string;
  defaultImage?: string;
  imageUrl?: string;
  galleryImages?: string[];
  tags?: string[];
  accentColor: string;
}

export interface LeadSubmission {
  id: string;
  mobile: string;
  countryCode: string;
  fullName: string;
  email?: string;
  variantInterest: string;
  inquiryType: 'private_tasting' | 'corporate_gifting' | 'vip_reserve' | 'event_curation';
  notes?: string;
  createdAt: string;
  status: 'new' | 'contacted' | 'reserved';
  // Order specific fields for customer jar purchases
  orderType?: 'custom_jar' | 'catalog_inquiry' | 'showroom_lead' | 'prefilled_jar' | 'single_nut_jar';
  orderCategory?: string;
  jarName?: string;
  jarId?: string;
  productId?: string;
  jarSize?: string;
  totalGrams?: number;
  totalPrice?: number;
  totalAmount?: string;
  currency?: string;
  shippingAddress?: string;
  addressId?: string;
  addressRevision?: number;
  delivery?: {method: 'courier' | 'post'; payment: 'on_delivery'; fee: null; city: string};
  customLabel?: string;
  customLabelImageKey?: string;
  ingredientsBreakdown?: {
    id: string;
    name: string;
    persianName?: string;
    grams: number;
    price: number;
  }[];
}
