# Paywall plan — Playsz

**App name (final):** Playsz - All In One Player. Android application id `com.allinone.videoplayer`; iOS bundle identifier `com.samayvashsht.playsz` (com.allinone.videoplayer was taken on Apple) (final).

**USD list prices:** $2.99 a week, $5.99 a month, $29.99 a year, $39.99 lifetime. The paywall shows the localized price from RevenueCat or the store when that price loads, and these US amounts until then. Regional prices are set in App Store Connect and Play Console, not hardcoded.

**Billing:** purchases complete through Google Play Billing and Apple StoreKit. expo-iap is the on-device path. When a public RevenueCat SDK key is set (`EXPO_PUBLIC_RC_IOS_KEY` / `EXPO_PUBLIC_RC_ANDROID_KEY`, or the `EXPO_PUBLIC_REVENUECAT_*` aliases), the same product ids are also read from RevenueCat offerings. There is no billing backend. OneSignal push initializes only when `EXPO_PUBLIC_ONESIGNAL_APP_ID` or `extra.oneSignalAppId` is a real App ID. `PENDING` or a missing id leaves push off. No ad networks.

## Principles

- The player is complete for free. Playback quality is never paywalled.
- **No ads in any tier**, including pause, resume, seek, next/previous, exit, offline, background audio, and the library.
- Free includes a **capped set of extras**. Pro unlocks the rest (uncapped extras and Pro-only features as they ship).
- Pro is sold as weekly, monthly, yearly, or a one-time lifetime purchase. Lifetime is always available; Pro is never subscription-only.
- Trials are opt-in, priced in the clear, and reminded before a charge. Restore purchases is always visible.
- Paywalls never appear on the player surface.
- Purchases go only through **Google Play Billing** and **Apple StoreKit**, via an open-source on-device library. Entitlements are checked on the device.

## Free vs Pro matrix

There is no ad-removal row: there are no ads.

| Capability | Free | Pro (weekly, monthly, yearly, or lifetime) |
| --- | --- | --- |
| Local library, folders, recents, search | Yes | Yes |
| Playback of supported formats, 4K/EAC3 as the engine allows | Yes | Yes |
| Resume position, playlists, Bluetooth continuation | Yes | Yes |
| Gestures, speed control, screen lock | Yes | Yes |
| Embedded subtitles, local SRT/ASS, manual import, per-file sync | Yes | Yes |
| Online subtitle APIs (OpenSubtitles or similar) | Not offered | Not offered |
| Background audio play | Yes | Yes |
| Picture-in-picture / popup player | Yes | Yes |
| Video-to-M4A (on-device AAC remux) | Capped (3 successful exports per day; failures are not counted) | Unlimited |
| Play PLAYit/VidMate files where supported; convert own files to MP4/MKV | Yes | Yes |
| Private folder in app-private storage (list, remove, restore to the library) | Capped (10 real items) | Unlimited |
| Local encrypted export/import of the private folder (AES-256-GCM, password, on-device) | No | Yes |
| Cloud backup | Not offered | Not offered |
| On-device AI subtitles and translation (v2, whisper.cpp or similar OSS) | No | Yes, when shipped |
| SMB and DLNA/UPnP streaming (v2, open-source implementation only) | No | Yes, when shipped |
| Google Cast / vendor cast SDKs | Not offered | Not offered |
| Equalizer / advanced audio UX | Basic | Full, when shipped |

If a v2 row has not shipped, it must not appear on the live paywall. The paywall should only sell features that work today.

## Price points

USD list prices are the fallbacks shown before a localized store price loads. Other currencies come from the store.

| SKU | USD list price | Trial |
| --- | --- | --- |
| `playsz_pro_weekly` | **$2.99** / week | 7 days |
| `playsz_pro_monthly` | **$5.99** / month | 7 days |
| `playsz_pro_yearly` | **$29.99** / year | 7 days |
| `playsz_pro_lifetime` | **$39.99** once | none |

Yearly is the default selected plan. Lifetime is marked "Best value" and does not renew.

Use the same product ids on Play and App Store where the stores allow it. Create the products in each store console; do not use a third-party product catalog.

## Entitlements

One entitlement: `pro`. Weekly, monthly, yearly, and lifetime all grant `pro` while valid. Weekly, monthly, and yearly follow store auto-renewal and end when the store says they have ended. Lifetime never expires.

A user who buys yearly or monthly and later lifetime should be treated as `pro` for life; do not stack charges. Cross-grade rules follow each store's own subscription groups and a single lifetime non-consumable (or non-renewing equivalent). There is no account to merge purchases across a Play device and an iPhone — each store's purchase restores on that store's platform. Do not add a login system to sync entitlements (that would need a backend).

Entitlement checks:

- Ask Play Billing or StoreKit 2 for current purchases / renewal state on launch, on foreground, and on Restore.
- Cache the result in on-device storage (AsyncStorage or encrypted platform storage).
- Trust the store APIs. There is no receipt-validation server. Jailbreak/root tampering is an accepted risk.
- A visible **Restore purchases** button lives on the paywall and in Settings.

## Paywall triggers

Show the paywall **off the player screen only**:

1. **After onboarding**, once, for anyone who is not already Pro. It appears before the library. Close, Skip's destination, and Restore all have a path into the app. Pro users go straight to the library.
2. **Settings → Unlock Pro** (always available, with Restore).
3. **User hits a cap or taps a Pro feature** (fourth export of the day, 11th private-folder item, encrypted export). Explain the cap or feature, then the paywall.
4. **Soft prompt after 3 completed playbacks**, once per session, dismissible for 7 days. Never mid-video.

Do not: auto-start a trial, put a paywall behind play, interrupt pause/resume, or require an account to buy.

## Trial rules

- Trial applies to **weekly, monthly, and yearly**. Lifetime has no trial.
- Length: **7 days**, opt-in. The purchase button for a trial plan is labeled "Start 7-day free trial" and the selected plan states the post-trial price and that it renews unless cancelled at least 24 hours before the trial ends. If the store returns a different intro length, the plan line uses that length.
- Do not start a trial on app open or on an accidental tap. Default selected plan on the paywall is **yearly**, with lifetime marked "Best value."
- The paywall states the trial length, the price charged when it ends, and that the plan renews unless cancelled at least 24 hours before then. A local reminder before the first charge is still a follow-up; it is not a reason to hide the trial terms.
- Cancel any time during the trial from the store's subscription settings. The paywall says where.
- No dark patterns: no pre-checked boxes, no hidden auto-renew text, no "continue" that means "subscribe."

## Ad placement rules

There are **no ads** and **no ad SDKs** in any build, free or Pro. Do not add rewarded ads, banners, interstitials, or "watch an ad to lift a cap." Caps are lifted only by Pro.

## Billing recommendation: store billing only, on-device

**Use Google Play Billing on Android and Apple StoreKit on iOS**, which both stores require for digital goods. The app uses **expo-iap** for that. There is still no receipt-validation server.

RevenueCat is optional. With a public SDK key, `getOfferings` supplies the localized price and the same product ids can be purchased through RevenueCat. Without a key, RevenueCat is not initialized and expo-iap remains the only billing path. Entitlements are still saved on the device.

Implementation notes:

- Product ids: `playsz_pro_weekly`, `playsz_pro_monthly`, `playsz_pro_yearly`, `playsz_pro_lifetime`.
- iOS: StoreKit 2, a subscription group for monthly/yearly, and a non-consumable (or equivalent) for lifetime. Follow Apple's offer codes and tax settings in App Store Connect — no third-party commerce tool.
- Android: Play Billing one-time product for lifetime and auto-renewing subscriptions for monthly/yearly, in a single base plan group as Play requires.
- Do not build or submit with placeholder SKUs that are not created in the consoles. The EAS project already exists (@krosz/openplay); do not start a paid store listing until the hosted privacy policy and trial reminder are real.
- expo-iap is integrated. Create all four product ids in Play Console and App Store Connect before a sandbox purchase test. Map the same ids in RevenueCat when a public SDK key is added.
