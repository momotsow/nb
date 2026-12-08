// Runs once when the Next.js server starts (not during the production build).
// A future Inventory spec must call registerAvailabilityProvider() before this guard runs.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { assertAvailabilityConfiguredForBoot } =
    await import("@/integrations/availability/config");
  assertAvailabilityConfiguredForBoot();
}
