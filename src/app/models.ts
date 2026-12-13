export const CATEGORIES = ['תווי קנייה', 'טכנולוגיה', 'קולינריה', 'חוויות', 'לבית ולמשרד', 'לייף סטייל'] as const;
export type Category = string;

export interface Gift {
  id: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  whyItsGreat: string;
  price: number;
  categories: Category[];
  occasion: string;
  gradient: string;
  iconSvg: string;
  whatsIncluded: string[];
  suitableFor: string[];
  deliveryInfo: string;
  rating: number;
  reviewsCount: number;
  badge?: string;
  imageUrl?: string;
  /** Organizations whose users can see this gift. */
  orgIds: string[];
  createdAt: number;
  /** If true, gift is hidden from users (soft delete/unassigned) */
  suspended?: boolean;
  /** Global ordering number for display */
  order?: number;
}

export interface Organization {
  id: string;
  name: string;
  logoUrl?: string;
  createdAt: number;
}

export type UserRole = 'manager' | 'org-manager' | 'user';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  orgId: string | null;
  createdAt: number;
  userId?: string; // User ID number
  birthday?: string; // Birthday in YYYY-MM-DD format
  amount?: number; // Amount/budget allocated
}

const text = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);
const list = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const num = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export function parseCategories(value: unknown): Category[] {
  const names = Array.isArray(value) ? list(value) : text(value).split(/[|;]/);
  const trimmed = names.map(name => name.trim()).filter(name => name.length > 0);
  return [...new Set(trimmed)];
}

/** Builds a complete Gift from stored or imported data, including the legacy single `category` field. */
export function normalizeGift(input: object): Gift {
  const raw = input as Record<string, unknown>;
  const categories = parseCategories(raw['categories'] ?? raw['category']);
  return {
    id: text(raw['id']),
    title: text(raw['title']),
    shortDescription: text(raw['shortDescription']),
    fullDescription: text(raw['fullDescription']),
    whyItsGreat: text(raw['whyItsGreat']),
    price: num(raw['price'], 0),
    categories: categories.length > 0 ? categories : ['לייף סטייל'],
    occasion: text(raw['occasion']),
    gradient: text(raw['gradient']),
    iconSvg: text(raw['iconSvg']),
    whatsIncluded: list(raw['whatsIncluded']),
    suitableFor: list(raw['suitableFor']),
    deliveryInfo: text(raw['deliveryInfo']),
    rating: num(raw['rating'], 5),
    reviewsCount: num(raw['reviewsCount'], 0),
    badge: text(raw['badge']) || undefined,
    imageUrl: text(raw['imageUrl']) || undefined,
    orgIds: list(raw['orgIds']),
    createdAt: num(raw['createdAt'], 0),
    suspended: raw['suspended'] === true,
    order: typeof raw['order'] === 'number' ? raw['order'] : undefined
  };
}

export function normalizeOrganization(id: string, input: object): Organization {
  const raw = input as Record<string, unknown>;
  return {
    id,
    name: text(raw['name']),
    logoUrl: text(raw['logoUrl']) || undefined,
    createdAt: num(raw['createdAt'], 0)
  };
}

export function normalizeUser(uid: string, input: object): AppUser {
  const raw = input as Record<string, unknown>;
  return {
    uid,
    email: text(raw['email']),
    displayName: text(raw['displayName']),
    role: raw['role'] === 'manager' || raw['role'] === 'org-manager' ? raw['role'] : 'user',
    orgId: text(raw['orgId']) || null,
    createdAt: num(raw['createdAt'], 0),
    userId: text(raw['userId']) || undefined,
    birthday: text(raw['birthday']) || undefined,
    amount: raw['amount'] !== undefined && raw['amount'] !== null && raw['amount'] !== ''
      ? num(raw['amount'], 0) : undefined
  };
}
