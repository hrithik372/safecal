export interface ReadinessInput {
  checksDueLast90d: number;
  checksCompletedOnTime: number;
  totalTrackedSupplies: number;
  nonExpiredSupplies: number;
  hasEmergencyContact: boolean;
  hasRallyPoint: boolean;
  hasUtilityShutoff: boolean;
}

export interface ReadinessResult {
  score: number; // 0..100 integer
  breakdown: {
    checks: number; // 0..40
    supplies: number; // 0..35
    vault: number; // 0..25
  };
  nextHighestImpactTip: string;
}

function clampRatio(numerator: number, denominator: number): number {
  if (denominator <= 0) return 1;
  return Math.max(0, Math.min(1, numerator / denominator));
}

/**
 * Transparent weighted readiness calculation:
 * 40% recurring checks + 35% non-expired supplies + 25% Vault essentials.
 */
export function calculateReadinessScore(input: ReadinessInput): ReadinessResult {
  const checksRatio = clampRatio(input.checksCompletedOnTime, input.checksDueLast90d);
  const suppliesRatio = clampRatio(input.nonExpiredSupplies, input.totalTrackedSupplies);

  const vaultFlags = [
    input.hasEmergencyContact,
    input.hasRallyPoint,
    input.hasUtilityShutoff,
  ];
  const vaultComplete = vaultFlags.filter(Boolean).length;
  const vaultRatio = vaultComplete / vaultFlags.length;

  const checks = Math.round(checksRatio * 40);
  const supplies = Math.round(suppliesRatio * 35);
  const vault = Math.round(vaultRatio * 25);
  const score = Math.max(0, Math.min(100, checks + supplies + vault));

  let nextHighestImpactTip = 'All core readiness areas look up to date.';
  if (!input.hasEmergencyContact) {
    nextHighestImpactTip = 'Add at least one emergency contact to your Vault.';
  } else if (!input.hasUtilityShutoff) {
    nextHighestImpactTip = 'Save your main water or gas shut-off location in the Vault.';
  } else if (!input.hasRallyPoint) {
    nextHighestImpactTip = 'Set a primary household evacuation rally point.';
  } else if (input.totalTrackedSupplies > input.nonExpiredSupplies) {
    const expired = input.totalTrackedSupplies - input.nonExpiredSupplies;
    nextHighestImpactTip = `Rotate or restock ${expired} expired safety ${expired === 1 ? 'item' : 'items'}.`;
  } else if (input.checksDueLast90d > input.checksCompletedOnTime) {
    const pending = input.checksDueLast90d - input.checksCompletedOnTime;
    nextHighestImpactTip = `Complete ${pending} overdue safety ${pending === 1 ? 'check' : 'checks'}.`;
  }

  return {
    score,
    breakdown: { checks, supplies, vault },
    nextHighestImpactTip,
  };
}
