import { Platform } from 'react-native';
import Purchases, {
  PACKAGE_TYPE,
  PRODUCT_CATEGORY,
  type PurchasesIntroPrice,
  type PurchasesPackage,
  type PurchasesStoreProduct,
} from 'react-native-purchases';

import { ALL_PRODUCT_IDS, PRODUCT_IDS, SUBSCRIPTION_IDS, type ProductId } from '@/constants/products';
import { trialLength } from '@/lib/offer-copy';

/** Same entitlement the on-device paywall already grants. */
export const PRO_ENTITLEMENT = 'pro';

const PACKAGE_FOR: Record<ProductId, PACKAGE_TYPE> = {
  [PRODUCT_IDS.weekly]: PACKAGE_TYPE.WEEKLY,
  [PRODUCT_IDS.monthly]: PACKAGE_TYPE.MONTHLY,
  [PRODUCT_IDS.yearly]: PACKAGE_TYPE.ANNUAL,
  [PRODUCT_IDS.lifetime]: PACKAGE_TYPE.LIFETIME,
};

export type RevenueCatPlan = {
  price: string;
  trial: string | null;
  package?: PurchasesPackage;
  product?: PurchasesStoreProduct;
};

let configured = false;
const loaded = new Map<ProductId, RevenueCatPlan>();

export function revenueCatApiKey(): string {
  if (Platform.OS === 'ios') {
    return (process.env.EXPO_PUBLIC_RC_IOS_KEY ?? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '').trim();
  }
  if (Platform.OS === 'android') {
    return (
      process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? ''
    ).trim();
  }
  return '';
}

/** True only for a public SDK key. A missing key leaves billing on expo-iap. */
export function revenueCatConfigured(): boolean {
  const key = revenueCatApiKey();
  if (Platform.OS === 'ios') return key.startsWith('appl_');
  if (Platform.OS === 'android') return key.startsWith('goog_');
  return false;
}

export async function initRevenueCat(): Promise<boolean> {
  if (configured) return true;
  if (!revenueCatConfigured()) return false;
  try {
    Purchases.configure({ apiKey: revenueCatApiKey() });
    configured = true;
    return true;
  } catch {
    return false;
  }
}

function sameProduct(identifier: string, productId: string): boolean {
  return identifier === productId || identifier.startsWith(`${productId}:`);
}

function trialFromIntro(intro: PurchasesIntroPrice | null): string | null {
  if (!intro || intro.price > 0) return null;
  return trialLength({
    price: 0,
    periodNumberOfUnits: intro.periodNumberOfUnits,
    periodUnit: intro.periodUnit,
  });
}

function remember(id: ProductId, plan: RevenueCatPlan) {
  loaded.set(id, plan);
}

export function revenueCatPlan(id: ProductId): RevenueCatPlan | undefined {
  return loaded.get(id);
}

export async function loadRevenueCatPlans(): Promise<Partial<Record<ProductId, RevenueCatPlan>>> {
  loaded.clear();
  if (!(await initRevenueCat())) return {};
  try {
    const offerings = await Purchases.getOfferings();
    const lists = Object.values(offerings.all).map((offering) => offering.availablePackages);
    if (offerings.current) lists.unshift(offerings.current.availablePackages);
    const pkgs = lists.flat();
    const result: Partial<Record<ProductId, RevenueCatPlan>> = {};

    for (const id of ALL_PRODUCT_IDS) {
      const pkg =
        pkgs.find((item) => sameProduct(item.product.identifier, id)) ??
        pkgs.find((item) => item.packageType === PACKAGE_FOR[id]);
      if (!pkg) continue;
      const plan: RevenueCatPlan = {
        price: pkg.product.priceString,
        trial: id === PRODUCT_IDS.lifetime ? null : trialFromIntro(pkg.product.introPrice),
        package: pkg,
      };
      result[id] = plan;
      remember(id, plan);
    }

    const missingSubs = SUBSCRIPTION_IDS.filter((id) => !result[id]);
    if (missingSubs.length > 0) {
      const products = await Purchases.getProducts(missingSubs, PRODUCT_CATEGORY.SUBSCRIPTION);
      for (const id of missingSubs) {
        const product = products.find((item) => sameProduct(item.identifier, id));
        if (!product) continue;
        const plan: RevenueCatPlan = {
          price: product.priceString,
          trial: trialFromIntro(product.introPrice),
          product,
        };
        result[id] = plan;
        remember(id, plan);
      }
    }

    if (!result[PRODUCT_IDS.lifetime]) {
      const products = await Purchases.getProducts(
        [PRODUCT_IDS.lifetime],
        PRODUCT_CATEGORY.NON_SUBSCRIPTION
      );
      const product = products.find((item) => sameProduct(item.identifier, PRODUCT_IDS.lifetime));
      if (product) {
        const plan: RevenueCatPlan = { price: product.priceString, trial: null, product };
        result[PRODUCT_IDS.lifetime] = plan;
        remember(PRODUCT_IDS.lifetime, plan);
      }
    }

    return result;
  } catch {
    loaded.clear();
    return {};
  }
}

export async function revenueCatIsPro(): Promise<boolean | null> {
  if (!(await initRevenueCat())) return null;
  try {
    const info = await Purchases.getCustomerInfo();
    return Boolean(info.entitlements.active[PRO_ENTITLEMENT]);
  } catch {
    return null;
  }
}

/** Returns purchased, cancelled, or unavailable. Does nothing when RevenueCat is not configured. */
export async function purchaseRevenueCat(
  id: ProductId
): Promise<'purchased' | 'cancelled' | 'unavailable'> {
  const plan = loaded.get(id);
  if (!plan || !(await initRevenueCat())) return 'unavailable';
  try {
    const result = plan.package
      ? await Purchases.purchasePackage(plan.package)
      : plan.product
        ? await Purchases.purchaseStoreProduct(plan.product)
        : null;
    if (!result) return 'unavailable';
    return 'purchased';
  } catch (error) {
    if (isCancelled(error)) return 'cancelled';
    throw error;
  }
}

export async function restoreRevenueCat(): Promise<boolean | null> {
  if (!(await initRevenueCat())) return null;
  const info = await Purchases.restorePurchases();
  return Boolean(info.entitlements.active[PRO_ENTITLEMENT]);
}

function isCancelled(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'userCancelled' in error &&
    Boolean((error as { userCancelled?: boolean | null }).userCancelled)
  );
}
