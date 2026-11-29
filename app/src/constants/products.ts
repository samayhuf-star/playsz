/** Store product ids from docs/PAYWALL_PLAN.md. Must match Play Console and App Store Connect. */
export const PRODUCT_IDS = {
  weekly: 'playsz_pro_weekly',
  monthly: 'playsz_pro_monthly',
  yearly: 'playsz_pro_yearly',
  lifetime: 'playsz_pro_lifetime',
} as const;

export type ProductId = (typeof PRODUCT_IDS)[keyof typeof PRODUCT_IDS];

export const SUBSCRIPTION_IDS: ProductId[] = [
  PRODUCT_IDS.weekly,
  PRODUCT_IDS.monthly,
  PRODUCT_IDS.yearly,
];

export const ALL_PRODUCT_IDS: ProductId[] = [
  PRODUCT_IDS.weekly,
  PRODUCT_IDS.monthly,
  PRODUCT_IDS.yearly,
  PRODUCT_IDS.lifetime,
];

export const FREE_EXPORTS_PER_DAY = 3;
export const FREE_PRIVATE_FOLDER_ITEMS = 10;

export const PLAN_ORDER: ProductId[] = [
  PRODUCT_IDS.yearly,
  PRODUCT_IDS.lifetime,
  PRODUCT_IDS.monthly,
  PRODUCT_IDS.weekly,
];

/** Shown only when the store price cannot be loaded. The store price always wins. */
export const FALLBACK_PRICES: Record<ProductId, string> = {
  playsz_pro_weekly: '$2.99',
  playsz_pro_monthly: '$5.99',
  playsz_pro_yearly: '$29.99',
  playsz_pro_lifetime: '$39.99',
};

export const FREE_TRIAL_TEXT = '7-day free trial';

export const PLAN_COPY: Record<
  ProductId,
  { title: string; period: string; badge?: string; trial: boolean }
> = {
  [PRODUCT_IDS.yearly]: {
    title: 'Yearly',
    period: 'per year, auto-renews',
    badge: 'Most popular',
    trial: true,
  },
  [PRODUCT_IDS.lifetime]: {
    title: 'Lifetime',
    period: 'one-time purchase',
    badge: 'Best value',
    trial: false,
  },
  [PRODUCT_IDS.monthly]: {
    title: 'Monthly',
    period: 'per month, auto-renews',
    trial: true,
  },
  [PRODUCT_IDS.weekly]: {
    title: 'Weekly',
    period: 'per week, auto-renews',
    trial: true,
  },
};
