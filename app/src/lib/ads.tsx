/** Default (iOS / non-ads platform) build: nothing is free-with-ads, no ad slots. Android has its own platform file. */
export const FREE_WITH_ADS = false;
export async function initAds(): Promise<void> {}
export function maybeShowInterstitial(): void {}
export function rewardedReady(): boolean { return false; }
export function showRewarded(_onReward: () => void): Promise<boolean> { return Promise.resolve(false); }
export async function logEvent(_name: string, _params?: Record<string, string | number>): Promise<void> {}
export function BannerSlot() { return null; }
