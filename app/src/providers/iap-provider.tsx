// Purchases via RevenueCat (react-native-purchases). The public iOS SDK key comes from
// EXPO_PUBLIC_RC_IOS_KEY at build time. Without a key the store is reported unavailable and the
// paywall shows fallback prices; the rest of the app keeps working.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import Purchases, {
  PRODUCT_CATEGORY,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesStoreProduct,
} from 'react-native-purchases';

import {
  ALL_PRODUCT_IDS,
  PRODUCT_IDS,
  SUBSCRIPTION_IDS,
  type ProductId,
} from '@/constants/products';
import {
  isKnownProductId,
  loadEntitlement,
  saveEntitlement,
  type Entitlement,
} from '@/lib/entitlement';
import { friendlyStoreMessage, isStoreUserCancel } from '@/lib/store-errors';

export type OfferProduct = PurchasesStoreProduct & { id: string; displayPrice: string };

type IapContextValue = {
  isPro: boolean;
  entitlement: Entitlement;
  connected: boolean;
  storeReady: boolean;
  products: OfferProduct[];
  selectedId: ProductId;
  setSelectedId: (id: ProductId) => void;
  priceLabel: (id: ProductId) => string | null;
  productAvailable: (id: ProductId) => boolean;
  anyPriceLoaded: boolean;
  busy: boolean;
  catalogBusy: boolean;
  message: string | null;
  buy: (id?: ProductId) => Promise<void>;
  restore: () => Promise<void>;
  refreshProducts: () => Promise<void>;
};

const IapContext = createContext<IapContextValue | null>(null);

const FETCH_ATTEMPTS = 3;
const FETCH_RETRY_MS = 800;

let configured = false;

function apiKey(): string {
  const key =
    Platform.OS === 'ios'
      ? process.env.EXPO_PUBLIC_RC_IOS_KEY
      : process.env.EXPO_PUBLIC_RC_ANDROID_KEY;
  const trimmed = (key ?? '').trim();
  return trimmed && trimmed.toUpperCase() !== 'PENDING' ? trimmed : '';
}

function configureOnce(): boolean {
  if (configured) return true;
  if (Platform.OS === 'web') return false;
  const key = apiKey();
  if (!key) return false;
  try {
    Purchases.configure({ apiKey: key });
    configured = true;
  } catch {
    configured = false;
  }
  return configured;
}

/** Returns the owned Pro product (lifetime first), or null. */
function ownedProduct(info: CustomerInfo): ProductId | null {
  const lifetime = info.nonSubscriptionTransactions.some(
    (tx) => tx.productIdentifier === PRODUCT_IDS.lifetime
  );
  if (lifetime || info.allPurchasedProductIdentifiers.includes(PRODUCT_IDS.lifetime)) {
    return PRODUCT_IDS.lifetime;
  }
  for (const id of info.activeSubscriptions) {
    const base = id.split(':')[0];
    if (isKnownProductId(base) && SUBSCRIPTION_IDS.includes(base)) return base;
  }
  for (const ent of Object.values(info.entitlements.active)) {
    const base = ent.productIdentifier.split(':')[0];
    if (isKnownProductId(base)) return base;
  }
  return null;
}

function isCancel(error: unknown): boolean {
  const rec = error as { userCancelled?: boolean; code?: unknown } | null;
  if (rec?.userCancelled) return true;
  if (rec?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return true;
  return isStoreUserCancel(error);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toOffer(product: PurchasesStoreProduct): OfferProduct {
  return { ...product, id: product.identifier, displayPrice: product.priceString };
}

export function IapProvider({ children }: { children: ReactNode }) {
  const [entitlement, setEntitlement] = useState<Entitlement>({
    isPro: false,
    productId: null,
    updatedAt: 0,
  });
  const [connected, setConnected] = useState(false);
  const [selectedId, setSelectedId] = useState<ProductId>(PRODUCT_IDS.yearly);
  const [busy, setBusy] = useState(false);
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<OfferProduct[]>([]);
  const fetchingRef = useRef(false);

  const applyInfo = useCallback(async (info: CustomerInfo): Promise<boolean> => {
    const owned = ownedProduct(info);
    if (owned) {
      setEntitlement(await saveEntitlement({ isPro: true, productId: owned }));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    void loadEntitlement().then(setEntitlement);
    if (!configureOnce()) return;
    setConnected(true);
    const listener = (info: CustomerInfo) => {
      void applyInfo(info);
    };
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, [applyInfo]);

  const loadCatalogOnce = useCallback(async (): Promise<number> => {
    const subs = await Purchases.getProducts(
      [...SUBSCRIPTION_IDS],
      PRODUCT_CATEGORY.SUBSCRIPTION
    );
    const lifetime = await Purchases.getProducts(
      [PRODUCT_IDS.lifetime],
      PRODUCT_CATEGORY.NON_SUBSCRIPTION
    );
    const merged = new Map<string, OfferProduct>();
    for (const item of [...lifetime, ...subs]) merged.set(item.identifier, toOffer(item));
    const list = [...merged.values()];
    setCatalog(list);
    return list.filter((item) => ALL_PRODUCT_IDS.includes(item.id as ProductId)).length;
  }, []);

  const refreshProducts = useCallback(async () => {
    if (Platform.OS === 'web' || fetchingRef.current) return;
    if (!configureOnce()) {
      setMessage('The store is not available on this device yet.');
      return;
    }
    fetchingRef.current = true;
    setCatalogBusy(true);
    setMessage(null);
    try {
      let lastError: unknown;
      for (let attempt = 0; attempt < FETCH_ATTEMPTS; attempt += 1) {
        try {
          const loaded = await loadCatalogOnce();
          lastError = undefined;
          if (loaded >= ALL_PRODUCT_IDS.length) break;
        } catch (err) {
          lastError = err;
        }
        if (attempt < FETCH_ATTEMPTS - 1) await wait(FETCH_RETRY_MS * (attempt + 1));
      }
      if (lastError) {
        setMessage(
          friendlyStoreMessage(lastError, 'Could not load prices from the store. Please try again.')
        );
      }
    } finally {
      fetchingRef.current = false;
      setCatalogBusy(false);
    }
  }, [loadCatalogOnce]);

  useEffect(() => {
    if (connected) void refreshProducts();
  }, [connected, refreshProducts]);

  const productAvailable = useCallback(
    (id: ProductId) => catalog.some((item) => item.id === id),
    [catalog]
  );

  const priceLabel = useCallback(
    (id: ProductId) => catalog.find((entry) => entry.id === id)?.displayPrice ?? null,
    [catalog]
  );

  const anyPriceLoaded = catalog.some((item) => ALL_PRODUCT_IDS.includes(item.id as ProductId));

  const buy = useCallback(
    async (id?: ProductId) => {
      const productId = id ?? selectedId;
      setMessage(null);
      if (!connected) {
        setMessage('The store is not available on this device yet.');
        return;
      }
      const item = catalog.find((entry) => entry.id === productId);
      if (!item) {
        setMessage('This plan is unavailable from the store right now.');
        return;
      }
      setBusy(true);
      try {
        const { customerInfo } = await Purchases.purchaseStoreProduct(item);
        if (await applyInfo(customerInfo)) {
          setMessage('Pro is unlocked on this device.');
        } else {
          setEntitlement(await saveEntitlement({ isPro: true, productId }));
          setMessage('Pro is unlocked on this device.');
        }
      } catch (err) {
        if (isCancel(err)) {
          setMessage(null);
        } else {
          setMessage(friendlyStoreMessage(err, 'Purchase failed. Please try again.'));
        }
      } finally {
        setBusy(false);
      }
    },
    [applyInfo, catalog, connected, selectedId]
  );

  const restore = useCallback(async () => {
    setMessage(null);
    if (!configureOnce()) {
      setMessage('The store is not available on this device yet.');
      return;
    }
    setBusy(true);
    try {
      const info = await Purchases.restorePurchases();
      setMessage(
        (await applyInfo(info))
          ? 'Purchases restored. Pro is unlocked on this device.'
          : 'No Pro purchase was found for this store account.'
      );
    } catch (err) {
      if (isCancel(err)) setMessage(null);
      else setMessage(friendlyStoreMessage(err, 'Restore failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }, [applyInfo]);

  const value = useMemo<IapContextValue>(
    () => ({
      isPro: entitlement.isPro,
      entitlement,
      connected,
      storeReady: connected,
      products: catalog,
      selectedId,
      setSelectedId,
      priceLabel,
      productAvailable,
      anyPriceLoaded,
      busy,
      catalogBusy,
      message,
      buy,
      restore,
      refreshProducts,
    }),
    [
      anyPriceLoaded,
      busy,
      buy,
      catalog,
      catalogBusy,
      connected,
      entitlement,
      message,
      priceLabel,
      productAvailable,
      refreshProducts,
      restore,
      selectedId,
    ]
  );

  return <IapContext.Provider value={value}>{children}</IapContext.Provider>;
}

export function useIapContext(): IapContextValue {
  const value = useContext(IapContext);
  if (!value) {
    throw new Error('useIapContext must be used inside IapProvider');
  }
  return value;
}
