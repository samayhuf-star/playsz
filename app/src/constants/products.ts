/** Store product ids. Must match Play Console, App Store Connect, and RevenueCat. */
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
  PRODUCT_IDS.weekly,
  PRODUCT_IDS.monthly,
  PRODUCT_IDS.yearly,
  PRODUCT_IDS.lifetime,
];

/**
 * US list prices shown until RevenueCat or the store returns a localized price.
 * Weekly, monthly, and yearly include a 7-day free trial. Lifetime does not.
 */
export const FALLBACK_PRICES: Record<ProductId, string> = {
  [PRODUCT_IDS.weekly]: '$2.99',
  [PRODUCT_IDS.monthly]: '$5.99',
  [PRODUCT_IDS.yearly]: '$29.99',
  [PRODUCT_IDS.lifetime]: '$39.99',
};

export const FALLBACK_TRIAL = '7 days';

export const PLAN_COPY: Record<ProductId, { title: string; period: string; badge?: string }> = {
  [PRODUCT_IDS.weekly]: {
    title: 'Weekly',
    period: 'per week, auto-renews',
  },
  [PRODUCT_IDS.monthly]: {
    title: 'Monthly',
    period: 'per month, auto-renews',
  },
  [PRODUCT_IDS.yearly]: {
    title: 'Yearly',
    period: 'per year, auto-renews',
    badge: 'Most popular',
  },
  [PRODUCT_IDS.lifetime]: {
    title: 'Lifetime',
    period: 'one-time purchase',
    badge: 'Best value',
  },
};
