import { trialLength, type IntroLike } from '@/lib/offer-copy';

type LoosePhase = {
  priceAmountMicros?: string;
  billingPeriod?: string;
  billingCycleCount?: number;
};

type LooseOffer = {
  paymentMode?: string | null;
  price?: number;
  period?: { unit?: string; value?: number } | null;
  periodCount?: number | null;
  pricingPhasesAndroid?: { pricingPhaseList?: LoosePhase[] } | null;
};

type LooseProduct = {
  introductoryPricePaymentModeIOS?: string | null;
  introductoryPriceNumberOfPeriodsIOS?: string | null;
  introductoryPriceSubscriptionPeriodIOS?: string | null;
  subscriptionOffers?: LooseOffer[] | null;
};

/** ISO-8601 billing period such as P1W or P7D, times the free cycle count. */
export function trialFromBillingPeriod(period: string, cycles: number): string | null {
  const match = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$/.exec(period);
  if (!match) return null;
  const years = Number(match[1] ?? 0);
  const months = Number(match[2] ?? 0);
  const weeks = Number(match[3] ?? 0);
  const days = Number(match[4] ?? 0);
  const parts = [years, months, weeks, days].filter((n) => n > 0);
  if (parts.length !== 1) return null;
  const count = cycles > 0 ? cycles : 1;
  if (years) return trialLength({ price: 0, periodNumberOfUnits: years * count, periodUnit: 'YEAR' });
  if (months) return trialLength({ price: 0, periodNumberOfUnits: months * count, periodUnit: 'MONTH' });
  if (weeks) return trialLength({ price: 0, periodNumberOfUnits: weeks * count, periodUnit: 'WEEK' });
  return trialLength({ price: 0, periodNumberOfUnits: days * count, periodUnit: 'DAY' });
}

function iosIntro(item: LooseProduct): IntroLike {
  if (item.introductoryPricePaymentModeIOS !== 'free-trial') return null;
  const n = Number(item.introductoryPriceNumberOfPeriodsIOS);
  const unit = (item.introductoryPriceSubscriptionPeriodIOS ?? '').toUpperCase();
  if (!Number.isFinite(n) || n <= 0 || !unit || unit === 'EMPTY') return null;
  return { price: 0, periodNumberOfUnits: n, periodUnit: unit };
}

/** Free-trial length reported by StoreKit or Play Billing. Paid intros return null. */
export function trialFromStoreProduct(product: unknown): string | null {
  if (!product || typeof product !== 'object') return null;
  const item = product as LooseProduct;
  const fromIos = trialLength(iosIntro(item));
  if (fromIos) return fromIos;
  for (const offer of item.subscriptionOffers ?? []) {
    if (offer.paymentMode === 'free-trial' && offer.price === 0 && offer.period?.unit) {
      const units = (offer.periodCount && offer.periodCount > 0 ? offer.periodCount : 1) * (offer.period.value ?? 1);
      const length = trialLength({
        price: 0,
        periodNumberOfUnits: units,
        periodUnit: offer.period.unit.toUpperCase(),
      });
      if (length) return length;
    }
    for (const phase of offer.pricingPhasesAndroid?.pricingPhaseList ?? []) {
      if (Number(phase.priceAmountMicros) !== 0) continue;
      const length = trialFromBillingPeriod(phase.billingPeriod ?? '', phase.billingCycleCount ?? 1);
      if (length) return length;
    }
  }
  return null;
}
