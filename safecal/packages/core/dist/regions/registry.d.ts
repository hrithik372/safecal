export interface OfficialEmergencyService {
    label: string;
    number: string;
    description: string;
}
export interface RegionConfig {
    code: string;
    label: string;
    emergencyNumber: string;
    poisonControlHint: string | null;
    tempUnit: 'F' | 'C';
    distanceUnit: 'mi' | 'km';
    verified: boolean;
    sourceName: string | null;
    sourceUrl: string | null;
    services: readonly OfficialEmergencyService[];
    verificationNote: string;
}
export declare function resolveRegionConfig(regionCode: string): RegionConfig;
export declare function listSupportedRegions(): RegionConfig[];
