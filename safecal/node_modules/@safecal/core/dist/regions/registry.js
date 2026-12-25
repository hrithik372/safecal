const REGIONS = {
    US: {
        code: 'US',
        label: 'United States',
        emergencyNumber: '911',
        poisonControlHint: '1-800-222-1222',
        tempUnit: 'F',
        distanceUnit: 'mi',
    },
    CA: {
        code: 'CA',
        label: 'Canada',
        emergencyNumber: '911',
        poisonControlHint: '1-844-764-7669',
        tempUnit: 'C',
        distanceUnit: 'km',
    },
    UK: {
        code: 'UK',
        label: 'United Kingdom',
        emergencyNumber: '999',
        poisonControlHint: '111 (NHS non-emergency)',
        tempUnit: 'C',
        distanceUnit: 'mi',
    },
    GB: {
        code: 'GB',
        label: 'United Kingdom',
        emergencyNumber: '999',
        poisonControlHint: '111 (NHS non-emergency)',
        tempUnit: 'C',
        distanceUnit: 'mi',
    },
    EU: {
        code: 'EU',
        label: 'European Union',
        emergencyNumber: '112',
        poisonControlHint: null,
        tempUnit: 'C',
        distanceUnit: 'km',
    },
    IN: {
        code: 'IN',
        label: 'India',
        emergencyNumber: '112',
        poisonControlHint: '1800-116-117 (AIIMS NPIC)',
        tempUnit: 'C',
        distanceUnit: 'km',
    },
    AU: {
        code: 'AU',
        label: 'Australia',
        emergencyNumber: '000',
        poisonControlHint: '13 11 26',
        tempUnit: 'C',
        distanceUnit: 'km',
    },
    NZ: {
        code: 'NZ',
        label: 'New Zealand',
        emergencyNumber: '111',
        poisonControlHint: '0800 764 766',
        tempUnit: 'C',
        distanceUnit: 'km',
    },
    JP: {
        code: 'JP',
        label: 'Japan',
        emergencyNumber: '119',
        poisonControlHint: '110 (Police) / 119 (Fire & EMS)',
        tempUnit: 'C',
        distanceUnit: 'km',
    },
    SG: {
        code: 'SG',
        label: 'Singapore',
        emergencyNumber: '995',
        poisonControlHint: '999 (Police) / 995 (Fire & EMS)',
        tempUnit: 'C',
        distanceUnit: 'km',
    },
};
const INTERNATIONAL_FALLBACK = {
    code: 'GLOBAL',
    label: 'International Default',
    emergencyNumber: '112',
    poisonControlHint: null,
    tempUnit: 'C',
    distanceUnit: 'km',
};
export function resolveRegionConfig(regionCode) {
    const normalized = regionCode.trim().toUpperCase();
    return REGIONS[normalized] ?? INTERNATIONAL_FALLBACK;
}
export function listSupportedRegions() {
    const seen = new Set();
    return Object.values(REGIONS).filter((region) => {
        if (region.code === 'GB')
            return false;
        if (seen.has(region.code))
            return false;
        seen.add(region.code);
        return true;
    });
}
//# sourceMappingURL=registry.js.map