import { FALLBACK_TRIAL, PRODUCT_IDS, type ProductId } from '@/constants/products';

export type IntroLike = {
  price: number;
  periodNumberOfUnits: number;
  periodUnit: string;
} | null;

export type LivePlanPrice = {
  price: string;
  trial: string | null;
};

const PERIOD: Record<Exclude<ProductId, typeof PRODUCT_IDS.lifetime>, { per: string; billed: string }> = {
  [PRODUCT_IDS.weekly]: { per: 'week', billed: 'Billed once a week' },
  [PRODUCT_IDS.monthly]: { per: 'month', billed: 'Billed once a month' },
  [PRODUCT_IDS.yearly]: { per: 'year', billed: 'Billed once a year' },
};

/** Free-trial length, e.g. "7 days". A paid intro price is not described as free. */
export function trialLength(intro: IntroLike): string | null {
  if (!intro || intro.price > 0 || intro.periodNumberOfUnits <= 0) return null;
  const unit = intro.periodUnit.toUpperCase();
  if (unit === 'WEEK' && intro.periodNumberOfUnits === 1) return '7 days';
  const units: Record<string, [string, string]> = {
    DAY: ['day', 'days'],
    WEEK: ['week', 'weeks'],
    MONTH: ['month', 'months'],
    YEAR: ['year', 'years'],
  };
  const pair = units[unit];
  if (!pair) return null;
  const n = intro.periodNumberOfUnits;
  return `${n} ${n === 1 ? pair[0] : pair[1]}`;
}

export type PlanCopy = {
  price: string;
  headline: string;
  note: string;
  trial: string | null;
};

/**
 * `live` is a store or RevenueCat price. When it is missing, the US list price
 * and the configured 7-day trial are used. A loaded product with no intro offer
 * does not invent a trial.
 */
export function planCopy(
  id: ProductId,
  live: LivePlanPrice | null,
  fallbackPrice: string,
  fallbackTrial: string | null = id === PRODUCT_IDS.lifetime ? null : FALLBACK_TRIAL
): PlanCopy {
  const price = live?.price || fallbackPrice;
  if (id === PRODUCT_IDS.lifetime) {
    return {
      price,
      headline: `${price} one-time`,
      note: 'Pay once. Yours to keep. Does not renew.',
      trial: null,
    };
  }
  const trial = live ? live.trial : fallbackTrial;
  const { per, billed } = PERIOD[id];
  if (trial) {
    return {
      price,
      headline: `Try ${trial} free, then ${price}/${per}`,
      note: `${billed} after the trial`,
      trial,
    };
  }
  return {
    price,
    headline: `${price} / ${per}`,
    note: id === PRODUCT_IDS.yearly ? billed : 'Cancel any time',
    trial: null,
  };
}

export function ctaLabel(id: ProductId, copy: PlanCopy): string {
  if (id === PRODUCT_IDS.lifetime) return `Continue · ${copy.price} one-time`;
  if (copy.trial === '7 days') return 'Start 7-day free trial';
  if (copy.trial) return `Start ${copy.trial} free trial`;
  return `Subscribe · ${copy.price}`;
}

export type StoreAccount = 'apple' | 'google';

/** Price, period, and renewal terms for the plan the button will buy. */
export function selectionDisclosure(id: ProductId, copy: PlanCopy, store: StoreAccount): string {
  const account = store === 'apple' ? 'your Apple ID' : 'your Google Play account';
  if (id === PRODUCT_IDS.lifetime) {
    return `${copy.price} one-time purchase. Charged to ${account} at confirmation. Does not renew.`;
  }
  const per = PERIOD[id].per;
  if (copy.trial) {
    return `${copy.trial} free for eligible new subscribers, then ${copy.price} per ${per}. Renews automatically unless you cancel at least 24 hours before the trial ends. Payment is charged to ${account} when the trial ends.`;
  }
  return `${copy.price} per ${per}. Renews automatically unless you cancel at least 24 hours before the period ends. Payment is charged to ${account} at confirmation.`;
}
