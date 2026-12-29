const REGIONS = {
    US: {
        code: 'US',
        label: 'United States',
        emergencyNumber: '911',
        poisonControlHint: '1-800-222-1222',
        tempUnit: 'F',
        distanceUnit: 'mi',
        verified: true,
        sourceName: '911.gov & Poison.org (HRSA)',
        sourceUrl: 'https://www.911.gov/',
        services: [
            { label: 'Emergency (Police / Fire / EMS)', number: '911', description: 'Nationwide immediate emergencies' },
            { label: 'Poison Control', number: '1-800-222-1222', description: '24/7 poison exposure helpline' },
        ],
        verificationNote: 'General national reference — confirm any local non-emergency numbers with your municipality.',
    },
    CA: {
        code: 'CA',
        label: 'Canada',
        emergencyNumber: '911',
        poisonControlHint: '1-844-764-7669',
        tempUnit: 'C',
        distanceUnit: 'km',
        verified: true,
        sourceName: 'Get Prepared Canada (Government of Canada)',
        sourceUrl: 'https://www.getprepared.gc.ca/',
        services: [
            { label: 'Emergency (Police / Fire / EMS)', number: '911', description: 'Available in most Canadian communities' },
            { label: 'Poison Control (National Toll-Free)', number: '1-844-764-7669', description: 'Connects to provincial poison centers' },
        ],
        verificationNote: 'General national reference — remote areas may use local 7-digit dispatch numbers.',
    },
    UK: {
        code: 'UK',
        label: 'United Kingdom',
        emergencyNumber: '999',
        poisonControlHint: '111 (NHS non-emergency)',
        tempUnit: 'C',
        distanceUnit: 'mi',
        verified: true,
        sourceName: 'GOV.UK & NHS',
        sourceUrl: 'https://www.gov.uk/guidance/emergency-services',
        services: [
            { label: 'Emergency (Police / Fire / Ambulance)', number: '999', description: 'Life-threatening emergencies (112 also routes here)' },
            { label: 'NHS Urgent Medical Advice', number: '111', description: 'Non-life-threatening urgent medical help' },
        ],
        verificationNote: 'General national reference — follow local authority guidance during incidents.',
    },
    GB: {
        code: 'GB',
        label: 'United Kingdom',
        emergencyNumber: '999',
        poisonControlHint: '111 (NHS non-emergency)',
        tempUnit: 'C',
        distanceUnit: 'mi',
        verified: true,
        sourceName: 'GOV.UK & NHS',
        sourceUrl: 'https://www.gov.uk/guidance/emergency-services',
        services: [
            { label: 'Emergency (Police / Fire / Ambulance)', number: '999', description: 'Life-threatening emergencies (112 also routes here)' },
            { label: 'NHS Urgent Medical Advice', number: '111', description: 'Non-life-threatening urgent medical help' },
        ],
        verificationNote: 'General national reference — follow local authority guidance during incidents.',
    },
    EU: {
        code: 'EU',
        label: 'European Union',
        emergencyNumber: '112',
        poisonControlHint: null,
        tempUnit: 'C',
        distanceUnit: 'km',
        verified: true,
        sourceName: 'European Commission — 112 Emergency Number',
        sourceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
        services: [
            { label: 'Single European Emergency Number', number: '112', description: 'Free across all EU member states' },
        ],
        verificationNote: 'Individual EU countries also maintain national poison/non-emergency lines; verify for your specific country.',
    },
    IN: {
        code: 'IN',
        label: 'India',
        emergencyNumber: '112',
        poisonControlHint: '1800-116-117 (AIIMS NPIC)',
        tempUnit: 'C',
        distanceUnit: 'km',
        verified: true,
        sourceName: 'ERSS India (MHA) & NDMA',
        sourceUrl: 'https://112.gov.in/',
        services: [
            { label: 'All-in-One Emergency (ERSS)', number: '112', description: 'Police, Fire, Ambulance & Disaster response' },
            { label: 'National Poisons Info Centre (AIIMS)', number: '1800-116-117', description: 'Verify availability with local medical facilities' },
        ],
        verificationNote: 'General national reference — state and city disaster helplines vary by district.',
    },
    AU: {
        code: 'AU',
        label: 'Australia',
        emergencyNumber: '000',
        poisonControlHint: '13 11 26',
        tempUnit: 'C',
        distanceUnit: 'km',
        verified: true,
        sourceName: 'Australian Government — Triple Zero',
        sourceUrl: 'https://www.triplezero.gov.au/',
        services: [
            { label: 'Triple Zero (Police / Fire / Ambulance)', number: '000', description: 'Primary Australian emergency number' },
            { label: 'Poisons Information Centre', number: '131126', description: '24/7 national poisons advice' },
        ],
        verificationNote: 'General national reference — check state emergency service (SES) numbers for storm/flood assistance.',
    },
    NZ: {
        code: 'NZ',
        label: 'New Zealand',
        emergencyNumber: '111',
        poisonControlHint: '0800 764 766',
        tempUnit: 'C',
        distanceUnit: 'km',
        verified: true,
        sourceName: 'New Zealand Police / Get Ready NZ',
        sourceUrl: 'https://getready.govt.nz/',
        services: [
            { label: 'Emergency (Police / Fire / Ambulance)', number: '111', description: 'Primary New Zealand emergency number' },
            { label: 'National Poisons Centre', number: '0800764766', description: '24/7 poisons advice line' },
        ],
        verificationNote: 'General national reference — follow Civil Defence Emergency Management instructions.',
    },
    JP: {
        code: 'JP',
        label: 'Japan',
        emergencyNumber: '119',
        poisonControlHint: '110 (Police) / 119 (Fire & EMS)',
        tempUnit: 'C',
        distanceUnit: 'km',
        verified: true,
        sourceName: 'Fire and Disaster Management Agency (Japan)',
        sourceUrl: 'https://www.fdma.go.jp/',
        services: [
            { label: 'Fire & Ambulance', number: '119', description: 'Medical and fire emergencies' },
            { label: 'Police', number: '110', description: 'Crime and traffic emergencies' },
        ],
        verificationNote: 'General national reference — confirm local multilingual support availability.',
    },
    SG: {
        code: 'SG',
        label: 'Singapore',
        emergencyNumber: '995',
        poisonControlHint: '999 (Police) / 995 (Fire & EMS)',
        tempUnit: 'C',
        distanceUnit: 'km',
        verified: true,
        sourceName: 'Singapore Civil Defence Force (SCDF)',
        sourceUrl: 'https://www.scdf.gov.sg/',
        services: [
            { label: 'Fire & Emergency Ambulance', number: '995', description: 'SCDF life-threatening emergencies' },
            { label: 'Police', number: '999', description: 'Singapore Police Force emergency line' },
        ],
        verificationNote: 'General national reference — confirm current advisories with official local agencies.',
    },
};
const INTERNATIONAL_FALLBACK = {
    code: 'GLOBAL',
    label: 'Unverified / Other Region',
    emergencyNumber: '112',
    poisonControlHint: null,
    tempUnit: 'C',
    distanceUnit: 'km',
    verified: false,
    sourceName: null,
    sourceUrl: null,
    services: [],
    verificationNote: 'Official emergency numbers for this region have NOT been verified in Safecal. Confirm local numbers with your government or mobile carrier before relying on them. (112 works on many GSM networks internationally but is not universal.)',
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