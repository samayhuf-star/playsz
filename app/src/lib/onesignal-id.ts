/**
 * Resolves the OneSignal App ID. An empty value or the placeholder PENDING
 * means push stays off. The environment variable wins when it is set.
 */
export function resolveOneSignalAppId(envValue: string | undefined, extraValue: unknown): string {
  const env = (envValue ?? '').trim();
  if (env) return env.toUpperCase() === 'PENDING' ? '' : env;
  const extra = typeof extraValue === 'string' ? extraValue.trim() : '';
  if (!extra || extra.toUpperCase() === 'PENDING') return '';
  return extra;
}
