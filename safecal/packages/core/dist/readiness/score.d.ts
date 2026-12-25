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
    score: number;
    breakdown: {
        checks: number;
        supplies: number;
        vault: number;
    };
    nextHighestImpactTip: string;
}
/**
 * Transparent weighted readiness calculation:
 * 40% recurring checks + 35% non-expired supplies + 25% Vault essentials.
 */
export declare function calculateReadinessScore(input: ReadinessInput): ReadinessResult;
