import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { PRODUCT_IDS, type ProductId } from '@/constants/products';

const KEY = 'playsz:entitlement:pro';

export type Entitlement = {
  isPro: boolean;
  productId: ProductId | null;
  updatedAt: number;
};

const EMPTY: Entitlement = { isPro: false, productId: null, updatedAt: 0 };

export async function loadEntitlement(): Promise<Entitlement> {
  // Android is 100% free with ads: every Pro feature is unlocked and no paywall is shown.
  if (Platform.OS === 'android') {
    return { isPro: true, productId: null, updatedAt: 0 };
  }
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) {
    return EMPTY;
  }
  try {
    const parsed = JSON.parse(raw) as Entitlement;
    if (typeof parsed.isPro !== 'boolean') {
      return EMPTY;
    }
    return {
      isPro: parsed.isPro,
      productId: parsed.productId ?? null,
      updatedAt: parsed.updatedAt ?? 0,
    };
  } catch {
    return EMPTY;
  }
}

export async function saveEntitlement(
  next: Omit<Entitlement, 'updatedAt'>
): Promise<Entitlement> {
  const value: Entitlement = { ...next, updatedAt: Date.now() };
  await AsyncStorage.setItem(KEY, JSON.stringify(value));
  return value;
}

export async function clearEntitlement(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

export function isKnownProductId(id: string | null | undefined): id is ProductId {
  return (
    id === PRODUCT_IDS.weekly ||
    id === PRODUCT_IDS.monthly ||
    id === PRODUCT_IDS.yearly ||
    id === PRODUCT_IDS.lifetime
  );
}
