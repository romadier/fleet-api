/**
 * Resolves to true when the operation succeeds before the timeout, and to
 * false when it fails or takes longer. Used by health checks, which must
 * answer quickly even when a dependency hangs.
 */
export async function succeedsWithin(
  operation: () => Promise<unknown>,
  timeoutMs: number,
): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
  });

  try {
    await Promise.race([operation(), timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
