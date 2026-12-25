/**
 * Gives requests and leave transitions time to happen. Use before asserting that something did NOT happen.
 */
export function waitForSideEffects() {
  return new Promise((resolve) => setTimeout(resolve, 100));
}
