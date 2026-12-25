export interface RegionConfig {
    code: string;
    label: string;
    emergencyNumber: string;
    poisonControlHint: string | null;
    tempUnit: 'F' | 'C';
    distanceUnit: 'mi' | 'km';
}
export declare function resolveRegionConfig(regionCode: string): RegionConfig;
export declare function listSupportedRegions(): RegionConfig[];
