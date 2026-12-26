import { z } from 'zod';
import type { EventCategory } from '../schemas/domain.js';

export const GuidanceCategoryIdSchema = z.enum([
  'floods',
  'storms',
  'earthquakes',
  'fire',
  'medical',
  'power_outage',
  'road_accidents',
  'chemical_exposure',
  'extreme_heat',
  'general_preparedness',
]);
export type GuidanceCategoryId = z.infer<typeof GuidanceCategoryIdSchema>;

export const GuidanceSeveritySchema = z.enum(['critical', 'high', 'moderate']);
export type GuidanceSeverity = z.infer<typeof GuidanceSeveritySchema>;

export const GuidanceSourceSchema = z.object({
  organization: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  requiresInternet: z.literal(true),
});
export type GuidanceSource = z.infer<typeof GuidanceSourceSchema>;

export const GuidanceEntrySchema = z.object({
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  category: GuidanceCategoryIdSchema,
  title: z.string().min(1),
  shortTitle: z.string().min(1),
  severity: GuidanceSeveritySchema,
  offlineAvailable: z.literal(true),
  linkedPlaybookSlug: z.string().nullable(),
  lastReviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  keywords: z.array(z.string().min(1)).min(1),
  overview: z.string().min(1),
  warningSigns: z.array(z.string().min(1)).min(1),
  immediateActions: z.array(z.string().min(1)).min(1),
  steps: z.array(z.string().min(1)).min(1),
  avoid: z.array(z.string().min(1)).min(1),
  supplies: z.array(z.string().min(1)).min(1),
  seekHelpWhen: z.array(z.string().min(1)).min(1),
  recoverySteps: z.array(z.string().min(1)).min(1),
  sources: z.array(GuidanceSourceSchema).min(1),
});
export type GuidanceEntry = z.infer<typeof GuidanceEntrySchema>;

export interface GuidanceCategoryMeta {
  id: GuidanceCategoryId;
  title: string;
  shortTitle: string;
  description: string;
}

export const GUIDANCE_CATEGORIES: readonly GuidanceCategoryMeta[] = [
  {
    id: 'floods',
    title: 'Floods & Heavy Rainfall',
    shortTitle: 'Floods',
    description: 'Flash flood safety, high water avoidance, and post-flood precautions.',
  },
  {
    id: 'storms',
    title: 'Cyclones & Severe Storms',
    shortTitle: 'Storms',
    description: 'High winds, sheltering indoors, and safe recovery after all-clear.',
  },
  {
    id: 'earthquakes',
    title: 'Earthquakes',
    shortTitle: 'Earthquakes',
    description: 'Drop, Cover, and Hold On plus aftershock and utility safety.',
  },
  {
    id: 'fire',
    title: 'Fire Emergencies',
    shortTitle: 'Fire',
    description: 'Evacuation, smoke safety, rally points, and post-fire precautions.',
  },
  {
    id: 'medical',
    title: 'Medical Emergencies',
    shortTitle: 'Medical',
    description: 'Recognizing life-threatening signs and supporting emergency responders.',
  },
  {
    id: 'power_outage',
    title: 'Power Outages',
    shortTitle: 'Power',
    description: 'Lighting, food safety, medications, and generator precautions.',
  },
  {
    id: 'road_accidents',
    title: 'Road Accidents',
    shortTitle: 'Road Safety',
    description: 'Scene safety, contacting responders, and avoiding secondary crashes.',
  },
  {
    id: 'chemical_exposure',
    title: 'Chemical Exposure',
    shortTitle: 'Chemical',
    description: 'Evacuation, sheltering in place, and basic decontamination principles.',
  },
  {
    id: 'extreme_heat',
    title: 'Extreme Heat',
    shortTitle: 'Heat',
    description: 'Heat exhaustion vs. heat stroke warning signs and cooling actions.',
  },
  {
    id: 'general_preparedness',
    title: 'General Emergency Preparedness',
    shortTitle: 'Preparedness',
    description: 'Household plans, emergency kits, communication, and routine checks.',
  },
] as const;

const RAW_GUIDANCE_CATALOG: GuidanceEntry[] = [
  {
    slug: 'floods-heavy-rainfall',
    category: 'floods',
    title: 'Floods & Heavy Rainfall',
    shortTitle: 'Floods',
    severity: 'critical',
    offlineAvailable: true,
    linkedPlaybookSlug: 'severe-storm-hurricane',
    lastReviewed: '2026-12-26',
    keywords: ['flood', 'rain', 'flash flood', 'water', 'storm drain', 'inundation', 'monsoon'],
    overview:
      'Flooding can develop rapidly during intense rainfall, storm surges, or dam/river overflow. Rapidly moving shallow water can knock down people and carry vehicles away. Always prioritize local evacuation orders.',
    warningSigns: [
      'Official flood watch or flash flood warning issued by local meteorological authorities.',
      'Water rising quickly in streams, drainage ditches, streets, or basements.',
      'Muddy water, floating debris, or pooling near roadways and underpasses.',
      'Sounds of rushing water upstream during heavy rain.',
    ],
    immediateActions: [
      'Move immediately to higher ground if instructed or if water starts rising near you.',
      'Turn around, do not drown — never walk, swim, or drive through floodwater.',
      'Avoid touching electrical equipment if you are wet or standing in water.',
      'Follow evacuation routes designated by local emergency management.',
    ],
    steps: [
      'Monitor official weather and local authority alerts via radio, mobile alerts, or trusted news.',
      'Disconnect non-essential appliances only if safe and dry; turn off main power if authorities advise.',
      'Move important documents, medications, and electronics to upper floors.',
      'Take your emergency kit and evacuate early before roads become impassable.',
      'If trapped inside a building by rapidly rising water, move to the highest level (not a closed attic where water can trap you) and call emergency services.',
    ],
    avoid: [
      'Driving through flooded roads or around barricades — water can conceal washed-out pavement.',
      'Walking through moving water even if it appears shallow.',
      'Using tap water for drinking or cooking if local authorities issue a contamination advisory.',
      'Returning home before officials confirm the area is safe.',
    ],
    supplies: [
      'Bottled drinking water (safe supply for several days)',
      'Battery-powered radio and flashlights',
      'Waterproof bag for IDs, cash, and insurance records',
      'First-aid kit and prescription medications',
      'Sturdy waterproof boots and dry clothing',
    ],
    seekHelpWhen: [
      'Anyone is trapped by rising water, injured, or in immediate danger — call local emergency services immediately.',
      'You smell gas or notice downed power lines near flooded property.',
      'Medical devices require power and flooding disrupts electricity.',
    ],
    recoverySteps: [
      'Wait for official clearance before re-entering flood-affected structures.',
      'Watch for snakes, sharp debris, weakened floors, and standing water hazards.',
      'Wear protective gloves and boots during cleanup; discard food or porous items exposed to floodwater.',
      'Document visible damage with photos before clearing debris for insurance records.',
    ],
    sources: [
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Floods — Preparedness & Safety',
        url: 'https://www.ready.gov/floods',
        requiresInternet: true,
      },
      {
        organization: 'American Red Cross',
        title: 'Flood Safety',
        url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/flood.html',
        requiresInternet: true,
      },
      {
        organization: 'World Health Organization (WHO)',
        title: 'Floods Health Risks & Guidance',
        url: 'https://www.who.int/health-topics/floods',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'cyclones-severe-storms',
    category: 'storms',
    title: 'Cyclones & Severe Storms',
    shortTitle: 'Storms',
    severity: 'critical',
    offlineAvailable: true,
    linkedPlaybookSlug: 'severe-storm-hurricane',
    lastReviewed: '2026-12-26',
    keywords: ['cyclone', 'hurricane', 'typhoon', 'storm', 'wind', 'tornado', 'lightning', 'hail'],
    overview:
      'Severe storms, cyclones, and hurricanes bring destructive winds, heavy rainfall, lightning, and coastal storm surge. Early preparation and sheltering in a sturdy interior space dramatically reduce risk.',
    warningSigns: [
      'Official cyclone, hurricane, severe thunderstorm, or tornado watches and warnings.',
      'Rapidly darkening sky, sustained high gusts, or sudden pressure drops.',
      'Frequent lightning, hail, or rotating funnel clouds.',
    ],
    immediateActions: [
      'If authorities order evacuation, leave promptly along designated routes.',
      'Move everyone indoors into an interior room away from windows and skylights.',
      'Avoid using corded landline phones and stay away from plumbing during lightning.',
      'Keep emergency lighting, shoes, and go-bag within arm’s reach.',
    ],
    steps: [
      'Bring loose outdoor furniture, tools, and bins inside before winds strengthen.',
      'Charge mobile phones, power banks, and backup batteries fully.',
      'Store safe drinking water and non-perishable food.',
      'Shelter in place until officials issue an official all-clear.',
      'Check on household members and stay tuned to official weather radio updates.',
    ],
    avoid: [
      'Going outside during a temporary calm (such as the eye of a cyclone/hurricane).',
      'Standing near windows, glass doors, or tall trees during high winds.',
      'Running portable generators indoors, in garages, or near doors/windows.',
      'Driving through storm debris, downed wires, or standing water.',
    ],
    supplies: [
      'Portable weather radio and spare batteries',
      'Flashlights or lanterns (avoid open flames)',
      'Emergency water and non-perishable food',
      'Power banks and vehicle chargers',
      'First-aid supplies and essential medications',
    ],
    seekHelpWhen: [
      'Structural collapse, severe injury, or life-threatening emergency occurs — call local emergency services.',
      'Downed power lines or gas leaks are present near your home (evacuate to a safe distance first).',
    ],
    recoverySteps: [
      'Treat all downed or hanging power lines as energized and stay well away.',
      'Watch for weakened branches, damaged roofs, and broken glass.',
      'Check carbon monoxide alarms if operating any outdoor backup generator.',
      'Photograph damage carefully before making temporary repairs.',
    ],
    sources: [
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Hurricanes & Severe Weather',
        url: 'https://www.ready.gov/hurricanes',
        requiresInternet: true,
      },
      {
        organization: 'NDMA India',
        title: 'Cyclone Safety Guidelines',
        url: 'https://ndma.gov.in/Natural-Hazards/Cyclone',
        requiresInternet: true,
      },
      {
        organization: 'American Red Cross',
        title: 'Hurricane & Severe Storm Safety',
        url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/hurricane.html',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'earthquakes',
    category: 'earthquakes',
    title: 'Earthquakes',
    shortTitle: 'Earthquakes',
    severity: 'critical',
    offlineAvailable: true,
    linkedPlaybookSlug: 'earthquake-response',
    lastReviewed: '2026-12-26',
    keywords: ['earthquake', 'quake', 'shaking', 'tremor', 'aftershock', 'tsunami', 'drop cover hold'],
    overview:
      'Earthquakes strike without advance warning. Most injuries occur from falling objects and rushing out of buildings during shaking. The safest universal action indoors is Drop, Cover, and Hold On.',
    warningSigns: [
      'Sudden ground shaking, rumbling, or swaying of buildings and light fixtures.',
      'Earthquake early-warning alerts on mobile devices (seconds of notice where available).',
      'Following a strong coastal quake, long rolling shaking may signal tsunami risk.',
    ],
    immediateActions: [
      'DROP to your hands and knees.',
      'COVER your head and neck under a sturdy table or desk (or against an interior wall away from glass).',
      'HOLD ON until the shaking completely stops.',
      'If outdoors, stay in an open area clear of buildings, streetlights, and utility wires.',
    ],
    steps: [
      'Stay where you are during shaking; do not run outside while debris may be falling.',
      'Once shaking stops, put on sturdy closed-toe shoes before stepping over broken glass.',
      'Check yourself and others for injuries.',
      'Inspect for gas odors or visible fire hazards before staying inside.',
      'If near the coast after a long or strong quake, move promptly to high ground and await official guidance.',
    ],
    avoid: [
      'Standing in doorways (not safer than sturdy cover in modern buildings).',
      'Using elevators after shaking stops.',
      'Lighting matches or flipping electrical switches if you smell gas.',
      'Making non-urgent voice calls — use SMS text messages to keep lines open.',
    ],
    supplies: [
      'Sturdy shoes and flashlight kept beside each bed',
      'Whistle to signal for help if trapped',
      'First-aid kit and emergency water',
      'Adjustable wrench near gas valve (for suspected leaks only)',
      'Dust masks and work gloves',
    ],
    seekHelpWhen: [
      'Severe bleeding, trapped individuals, structural collapse, or fire — call local emergency services.',
      'You smell gas or hear hissing — leave immediately and contact your gas utility or emergency services from outside.',
    ],
    recoverySteps: [
      'Expect aftershocks and repeat Drop, Cover, and Hold On whenever shaking resumes.',
      'Avoid severely cracked walls, leaning chimneys, or damaged staircases.',
      'Have qualified utility personnel restore gas service if turned off.',
      'Check official notices before re-entering damaged buildings.',
    ],
    sources: [
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Earthquakes',
        url: 'https://www.ready.gov/earthquakes',
        requiresInternet: true,
      },
      {
        organization: 'CDC',
        title: 'Earthquake Safety',
        url: 'https://www.cdc.gov/earthquakes/safety/index.html',
        requiresInternet: true,
      },
      {
        organization: 'NDMA India',
        title: 'Earthquake Preparedness',
        url: 'https://ndma.gov.in/Natural-Hazards/Earthquakes',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'fire-emergencies',
    category: 'fire',
    title: 'Fire Emergencies',
    shortTitle: 'Fire',
    severity: 'critical',
    offlineAvailable: true,
    linkedPlaybookSlug: 'house-fire-evacuation',
    lastReviewed: '2026-12-26',
    keywords: ['fire', 'smoke', 'evacuation', 'burn', 'alarm', 'extinguisher', 'carbon monoxide'],
    overview:
      'House fires spread far faster than most people expect, and toxic smoke is often more dangerous than flames. Early smoke-alarm warning, low crawling through smoke, and leaving immediately save lives.',
    warningSigns: [
      'Sounding smoke or carbon monoxide alarm.',
      'Smell of burning wiring, plastic, or visible haze/smoke.',
      'Warm door handles, flickering lights, or crackling sounds behind walls.',
    ],
    immediateActions: [
      'Alert everyone in the home and exit immediately — leave personal belongings behind.',
      'Stay low under smoke where cooler, cleaner air remains.',
      'Use stairs only; never use elevators.',
      'Call emergency services once you are safely outside.',
    ],
    steps: [
      'Before opening any closed door, feel it with the back of your hand; if hot, use an alternate exit.',
      'Close doors behind you as you exit to slow fire spread (if safe to do so).',
      'Gather every household member at your pre-arranged outdoor rally point.',
      'Give emergency responders your exact address and report anyone still inside.',
      'Use a fire extinguisher only on very small, contained fires if you are trained and your exit path is clear.',
    ],
    avoid: [
      'Re-entering a burning building for pets, phones, or valuables.',
      'Throwing water on grease or electrical fires.',
      'Opening windows unnecessarily where draft can feed flames.',
    ],
    supplies: [
      'Working smoke alarms on every floor and inside/outside sleeping areas',
      'Carbon monoxide alarms near sleeping areas',
      'ABC-rated fire extinguisher (inspected regularly)',
      'Saved Vault rally point and insurance policy details',
    ],
    seekHelpWhen: [
      'Any uncontrolled fire, smoke inside a living space, or suspected burn/smoke-inhalation injury — call emergency services immediately from outside.',
    ],
    recoverySteps: [
      'Do not re-enter until fire officials declare the property safe.',
      'Request the official incident report number for insurance.',
      'Keep receipts for temporary lodging, medications, and essential items.',
      'Have licensed professionals inspect wiring, structure, and appliances before use.',
    ],
    sources: [
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Home Fires',
        url: 'https://www.ready.gov/home-fires',
        requiresInternet: true,
      },
      {
        organization: 'American Red Cross',
        title: 'Home Fire Safety',
        url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/fire.html',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'medical-emergencies',
    category: 'medical',
    title: 'Medical Emergencies',
    shortTitle: 'Medical',
    severity: 'critical',
    offlineAvailable: true,
    linkedPlaybookSlug: 'family-medical-emergency',
    lastReviewed: '2026-12-26',
    keywords: ['medical', 'chest pain', 'stroke', 'bleeding', 'breathing', 'allergy', 'poison', 'ambulance'],
    overview:
      'Safecal does not replace medical training or professional emergency care. In any sudden life-threatening event, fast recognition and immediate activation of local emergency medical services is the highest priority.',
    warningSigns: [
      'Chest pain or pressure, sudden shortness of breath, or fainting.',
      'Stroke signs: face drooping, arm weakness, or difficulty speaking.',
      'Uncontrolled bleeding, severe head injury, seizures, or unresponsiveness.',
      'Severe allergic reaction (swelling of face/throat, trouble breathing).',
    ],
    immediateActions: [
      'Call local emergency medical services immediately — follow the dispatcher’s instructions.',
      'Do not hang up until the dispatcher instructs you to.',
      'If trained, apply appropriate basic first aid (such as direct pressure for heavy bleeding) while waiting.',
      'Send someone to unlock the entrance and guide responders inside if another person is available.',
    ],
    steps: [
      'Confirm the scene is safe before approaching the injured or ill person.',
      'Open your Safecal Vault Medical Summary (allergies, current medications, emergency contacts) for responders.',
      'Note the exact time symptoms started or medication was last taken.',
      'Keep the person comfortable and avoid giving food, drink, or unprescribed medication unless directed by professionals.',
      'Bring photo ID, insurance information, and current medication list if going to the hospital.',
    ],
    avoid: [
      'Delaying emergency calls while searching online for diagnoses.',
      'Moving someone with suspected neck or spine injury unless they face immediate danger (e.g., fire).',
      'Driving a severely ill or actively unstable patient yourself when emergency ambulance care is available.',
    ],
    supplies: [
      'Well-stocked household first-aid kit (checked regularly for expirations)',
      'Updated written/Vault list of allergies, dosages, and primary physicians',
      'Disposable gloves and clean dressings',
      'Emergency contact phone numbers stored offline',
    ],
    seekHelpWhen: [
      'Always call local emergency services immediately for chest pain, trouble breathing, stroke signs, severe trauma, suspected poisoning, or unresponsiveness.',
      'For non-life-threatening illnesses, contact your physician or official regional health helpline.',
    ],
    recoverySteps: [
      'Follow written discharge instructions from the treating medical team.',
      'Schedule follow-up appointments and update Safecal Vault medication records.',
      'Restock any used first-aid supplies and track refill dates.',
    ],
    sources: [
      {
        organization: 'American Red Cross',
        title: 'First Aid & Emergency Preparedness',
        url: 'https://www.redcross.org/take-a-class/first-aid',
        requiresInternet: true,
      },
      {
        organization: 'CDC',
        title: 'Emergency Preparedness & Health',
        url: 'https://www.cdc.gov/prepyourhealth/index.html',
        requiresInternet: true,
      },
      {
        organization: 'World Health Organization (WHO)',
        title: 'Emergency Care & Safety Guidance',
        url: 'https://www.who.int/health-topics/emergency-care',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'power-outages',
    category: 'power_outage',
    title: 'Power Outages',
    shortTitle: 'Power',
    severity: 'high',
    offlineAvailable: true,
    linkedPlaybookSlug: 'extended-power-outage',
    lastReviewed: '2026-12-26',
    keywords: ['power', 'blackout', 'outage', 'electricity', 'generator', 'fridge', 'insulin', 'battery'],
    overview:
      'Power outages can affect heating, cooling, refrigeration, water pumps, and medical devices. Conserving battery power, protecting temperature-sensitive medicine, and preventing carbon monoxide hazards are critical.',
    warningSigns: [
      'Flickering lights, localized brownouts, or utility outage advisories.',
      'Severe storms, heatwaves, or winter freezes that strain power grids.',
    ],
    immediateActions: [
      'Use flashlights or battery lanterns rather than open-flame candles.',
      'Keep refrigerator and freezer doors closed as much as possible.',
      'Unplug sensitive electronics to guard against voltage surges when power returns.',
      'Monitor battery backup levels for critical medical equipment.',
    ],
    steps: [
      'Check breakers and confirm whether neighbors are also without power.',
      'Report the outage to your electricity utility using saved offline contact numbers.',
      'Switch mobile devices to Low Power Mode and dim screen brightness.',
      'Transfer temperature-sensitive medications to an insulated cooler with ice packs if outage extends.',
      'Leave one lamp on to signal when utility power is restored.',
    ],
    avoid: [
      'Running generators, charcoal grills, or camp stoves indoors or inside garages (fatal carbon monoxide risk).',
      'Connecting a generator directly to household wall outlets (backfeed hazard to line workers).',
      'Opening fridges/freezers repeatedly — a closed fridge keeps food safe roughly 4 hours; a full freezer roughly 48 hours.',
    ],
    supplies: [
      'Flashlights, headlamps, and spare batteries',
      'Charged power banks and battery radio',
      'Insulated cooler and ice packs',
      'Working battery-backed carbon monoxide alarm',
      'Non-perishable ready-to-eat food and drinking water',
    ],
    seekHelpWhen: [
      'A power outage threatens powered medical equipment (oxygen, ventilators, dialysis) — contact emergency services or your utility priority desk.',
      'Carbon monoxide alarms sound or anyone develops headache, dizziness, or nausea — exit to fresh air immediately and call emergency services.',
    ],
    recoverySteps: [
      'Discard perishable food kept above 40°F (4°C) for 2 hours or longer — when in doubt, throw it out.',
      'Recharge power banks, flashlights, and medical backup batteries right away.',
      'Reset clocks and test smoke/CO alarms after power stabilizes.',
    ],
    sources: [
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Power Outages',
        url: 'https://www.ready.gov/power-outages',
        requiresInternet: true,
      },
      {
        organization: 'CDC',
        title: 'Food Safety & Power Outages',
        url: 'https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'road-accidents',
    category: 'road_accidents',
    title: 'Road Accidents',
    shortTitle: 'Road Safety',
    severity: 'critical',
    offlineAvailable: true,
    linkedPlaybookSlug: null,
    lastReviewed: '2026-12-26',
    keywords: ['road', 'car', 'crash', 'accident', 'traffic', 'vehicle', 'collision', 'highway'],
    overview:
      'Secondary collisions are a major danger after road crashes. Prioritizing visibility, moving safely out of traffic where possible, and alerting emergency services immediately protects everyone at the scene.',
    warningSigns: [
      'Sudden braking, debris, poor visibility, fog, or slippery road conditions.',
      'Fluid leaks, smoke, or damaged electrical components following a collision.',
    ],
    immediateActions: [
      'Turn on hazard warning lights immediately and check yourself for injuries.',
      'Call local emergency services if anyone is hurt, traffic is blocked, or hazards exist.',
      'If safe and minor, move vehicles off the active roadway; otherwise move people behind a barrier well away from traffic.',
      'Never stand between stopped vehicles or walk across active high-speed lanes.',
    ],
    steps: [
      'Assess injuries from a safe position without pulling people from damaged vehicles unless immediate fire/danger exists.',
      'Place warning triangles or reflective markers well behind the vehicle only if it is safe to do so.',
      'Provide emergency dispatchers with exact road markers, direction of travel, and number of vehicles/people involved.',
      'Wait for official traffic or emergency personnel before clearing wreckage.',
      'When safe, exchange contact and insurance details and document the scene with photos.',
    ],
    avoid: [
      'Remaining inside a disabled vehicle sitting in active fast traffic when a safe shoulder/barrier exists.',
      'Approaching vehicles emitting smoke, strong fuel odors, or downed power lines.',
      'Moving a person with suspected neck/back injury unless facing imminent life threat.',
    ],
    supplies: [
      'Reflective warning triangle and high-visibility vest',
      'Compact vehicle first-aid kit',
      'Flashlight with spare batteries',
      'Seatbelt cutter / window tool kept reachable',
      'Emergency contact card and insurance details',
    ],
    seekHelpWhen: [
      'Any injury, unresponsiveness, suspected head/spine trauma, trapped passenger, fire, or roadway blockage — call emergency services immediately.',
    ],
    recoverySteps: [
      'Seek prompt medical evaluation even if adrenaline masks initial pain or soreness.',
      'File required police and insurer reports within applicable deadlines.',
      'Restock any used vehicle emergency supplies and reflective gear.',
    ],
    sources: [
      {
        organization: 'NHTSA',
        title: 'Emergency Roadside & Crash Safety',
        url: 'https://www.nhtsa.gov/road-safety',
        requiresInternet: true,
      },
      {
        organization: 'World Health Organization (WHO)',
        title: 'Road Traffic Injuries',
        url: 'https://www.who.int/health-topics/road-safety',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'chemical-exposure',
    category: 'chemical_exposure',
    title: 'Chemical Exposure',
    shortTitle: 'Chemical',
    severity: 'critical',
    offlineAvailable: true,
    linkedPlaybookSlug: null,
    lastReviewed: '2026-12-26',
    keywords: ['chemical', 'hazmat', 'spill', 'toxic', 'gas', 'fumes', 'vapor', 'poison', 'shelter in place'],
    overview:
      'Chemical spills, industrial leaks, or household cleaning-product reactions can cause rapid respiratory, skin, or eye injury. Local emergency authorities determine whether to evacuate or shelter in place.',
    warningSigns: [
      'Visible chemical plume, vapor cloud, or unexplained irritating odors.',
      'Emergency hazmat alert or sudden burning sensation in eyes, nose, throat, or skin.',
      'Spilled unlabeled containers or mixed household bleach/ammonia fumes.',
    ],
    immediateActions: [
      'Move away from the source immediately — upwind and uphill if outdoors.',
      'Call local emergency services or poison control if exposure occurred.',
      'Follow official instructions on whether to evacuate or shelter in place indoors.',
      'If instructed to shelter indoors, close all windows/doors and shut off HVAC/ventilation drawing outside air.',
    ],
    steps: [
      'Move to fresh air immediately if fumes are indoors.',
      'Remove outer clothing carefully if liquid chemicals contacted skin/clothes (avoid pulling contaminated cloth over the face).',
      'Rinse affected skin or eyes gently with plenty of clean running water as advised by poison control or emergency personnel.',
      'Bring chemical container label or name to show responders — never handle leaking containers barehanded.',
      'Stay tuned to official emergency broadcasts until the area is declared clear.',
    ],
    avoid: [
      'Mixing household cleaning chemicals (especially bleach with ammonia or acids).',
      'Inducing vomiting or applying creams/ointments unless specifically told by medical professionals.',
      'Entering plumes, basements, or low-lying areas where heavy vapors can collect.',
      'Driving through an unverified chemical spill area.',
    ],
    supplies: [
      'Clean drinking/flushing water supply',
      'Plastic sheeting and duct tape (if advised to seal an interior room)',
      'Disposable gloves and sealed trash bags for contaminated clothes',
      'Battery radio for official hazmat all-clear notices',
    ],
    seekHelpWhen: [
      'Difficulty breathing, eye/skin chemical burns, dizziness, ingestion, or outdoor hazmat release — call emergency services or poison control immediately.',
    ],
    recoverySteps: [
      'Wait for official clearance before ventilating or returning to an affected zone.',
      'Follow disposal instructions from local authorities for contaminated clothing or debris.',
      'Seek follow-up medical care if cough, rash, or irritation persists.',
    ],
    sources: [
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Hazardous Materials Incidents',
        url: 'https://www.ready.gov/hazmat',
        requiresInternet: true,
      },
      {
        organization: 'CDC',
        title: 'Chemical Emergencies',
        url: 'https://emergency.cdc.gov/chemical/',
        requiresInternet: true,
      },
      {
        organization: 'OSHA',
        title: 'Chemical Hazards & Safety',
        url: 'https://www.osha.gov/chemical-hazards',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'extreme-heat',
    category: 'extreme_heat',
    title: 'Extreme Heat',
    shortTitle: 'Heat',
    severity: 'high',
    offlineAvailable: true,
    linkedPlaybookSlug: null,
    lastReviewed: '2026-12-26',
    keywords: ['heat', 'heatwave', 'heat stroke', 'exhaustion', 'dehydration', 'sun', 'cooling'],
    overview:
      'Prolonged extreme heat and high humidity can overwhelm the body’s ability to cool itself, especially for older adults, infants, outdoor workers, and people with chronic medical conditions.',
    warningSigns: [
      'Heat exhaustion: heavy sweating, weakness, dizziness, nausea, headache, clammy skin.',
      'Heat stroke (life-threatening): confusion, slurred speech, fainting, high body temperature, hot dry or very damp skin.',
    ],
    immediateActions: [
      'Move out of direct sun into air conditioning or shade immediately.',
      'For suspected heat stroke (confusion, fainting, very high temp): call emergency services immediately and begin cooling with cool wet cloths/ice packs.',
      'Loosen tight clothing and rest calmly.',
    ],
    steps: [
      'Drink cool water consistently — do not wait until you feel intensely thirsty.',
      'Schedule outdoor activity or errands during early morning or evening hours.',
      'Use fans, cool showers, and damp cloths on neck, armpits, and wrists to lower heat load.',
      'Check on elderly relatives, neighbors, and pets daily during heat advisories.',
      'Visit official community cooling centers if indoor temperatures become unsafe.',
    ],
    avoid: [
      'Never leave children, older adults, or pets inside a parked vehicle — even briefly.',
      'Giving fluids to someone who is confused, drowsy, or unconscious.',
      'Heavy alcoholic or sugary caffeinated drinks during severe heatwaves.',
      'Relying solely on electric fans in extreme high heat/humidity (above ~95°F / 35°C) when air conditioning is available.',
    ],
    supplies: [
      'Abundant safe drinking water and oral rehydration salts',
      'Lightweight breathable clothing and sun protection',
      'Battery-operated small fans and cool packs',
      'Saved list of nearby official cooling centers',
    ],
    seekHelpWhen: [
      'Confusion, fainting, vomiting, worsening symptoms, or symptoms lasting longer than 1 hour — call local emergency services immediately.',
    ],
    recoverySteps: [
      'Continue hydrating and resting indoors even after peak temperatures decline.',
      'Check refrigerated medications that may have experienced high room temperatures.',
      'Plan shade, cooling backups, and neighbor check-ins for future heat alerts.',
    ],
    sources: [
      {
        organization: 'CDC',
        title: 'Extreme Heat Safety & Symptoms',
        url: 'https://www.cdc.gov/extreme-heat/about/index.html',
        requiresInternet: true,
      },
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Extreme Heat',
        url: 'https://www.ready.gov/heat',
        requiresInternet: true,
      },
      {
        organization: 'World Health Organization (WHO)',
        title: 'Heat and Health',
        url: 'https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health',
        requiresInternet: true,
      },
    ],
  },
  {
    slug: 'general-emergency-preparedness',
    category: 'general_preparedness',
    title: 'General Emergency Preparedness',
    shortTitle: 'Preparedness',
    severity: 'moderate',
    offlineAvailable: true,
    linkedPlaybookSlug: 'annual-home-safety-audit',
    lastReviewed: '2026-12-26',
    keywords: ['kit', 'plan', 'checklist', 'go-bag', 'contacts', 'preparedness', 'readiness', 'drill'],
    overview:
      'Strong household readiness relies on four basics: staying informed through official alerts, knowing your shelter/evacuation plan, maintaining a 72-hour kit, and reviewing everything on a predictable schedule.',
    warningSigns: [
      'Expired water, food, first-aid items, or backup batteries.',
      'Outdated phone numbers, missing rally points, or untested smoke/CO alarms.',
    ],
    immediateActions: [
      'Save at least one local and one out-of-area emergency contact in your Safecal Vault.',
      'Agree on a primary and backup family evacuation rally point.',
      'Confirm everyone in the household knows how to call local emergency services.',
    ],
    steps: [
      'Assemble a basic emergency supply kit covering water, non-perishable food, light, radio, and first aid.',
      'Photograph utility shut-off valves (water, gas, electrical breaker) and store locations in Safecal.',
      'Keep copies of critical IDs, insurance policies, and medication lists secured.',
      'Practice a short evacuation walk-through with household members twice a year.',
      'Set recurring calendar reminders to rotate supplies and test alarms.',
    ],
    avoid: [
      'Relying solely on cloud-only notes or online websites during disasters.',
      'Assuming everyone remembers contact numbers without writing them down.',
      'Waiting until an active warning is issued to gather water, meds, or flashlights.',
    ],
    supplies: [
      'Water (1 gal / 4 L per person per day for at least 3 days)',
      'Non-perishable food and manual can opener',
      'Battery/hand-crank radio and flashlights with extra batteries',
      'First-aid kit, whistle, dust masks, and basic tools',
      'Prescription medications, ID copies, and small cash reserve',
    ],
    seekHelpWhen: [
      'Consult your local municipal emergency management office for hazard maps, shelter lists, and community alert sign-ups.',
    ],
    recoverySteps: [
      'Review what worked and what was missing after every drill or real incident.',
      'Update Safecal reminders and Vault contacts whenever household needs change.',
    ],
    sources: [
      {
        organization: 'Ready.gov (FEMA)',
        title: 'Build A Kit & Make A Plan',
        url: 'https://www.ready.gov/kit',
        requiresInternet: true,
      },
      {
        organization: 'American Red Cross',
        title: 'Emergency Preparedness Checklist',
        url: 'https://www.redcross.org/get-help/how-to-prepare-for-emergencies/make-a-plan.html',
        requiresInternet: true,
      },
    ],
  },
];

export const GUIDANCE_CATALOG: readonly GuidanceEntry[] = RAW_GUIDANCE_CATALOG.map((entry) =>
  GuidanceEntrySchema.parse(entry),
);

export function getGuidanceBySlug(slug: string): GuidanceEntry | undefined {
  return GUIDANCE_CATALOG.find((entry) => entry.slug === slug);
}

export function getGuidanceByPlaybookSlug(playbookSlug: string): GuidanceEntry | undefined {
  return GUIDANCE_CATALOG.find((entry) => entry.linkedPlaybookSlug === playbookSlug);
}

const EVENT_CATEGORY_TO_GUIDANCE: Readonly<Record<EventCategory, string>> = {
  severe_weather: 'cyclones-severe-storms',
  flood_rain: 'floods-heavy-rainfall',
  fire_safety: 'fire-emergencies',
  medical: 'medical-emergencies',
  power_outage: 'power-outages',
  personal_safety: 'general-emergency-preparedness',
  drills: 'general-emergency-preparedness',
  general: 'general-emergency-preparedness',
};

export function getGuidanceSlugForEventCategory(eventCategory: EventCategory): string {
  return EVENT_CATEGORY_TO_GUIDANCE[eventCategory];
}

export function searchGuidance(
  query: string,
  categoryFilter: GuidanceCategoryId | 'all' = 'all',
): GuidanceEntry[] {
  const q = query.trim().toLowerCase();
  return GUIDANCE_CATALOG.filter((entry) => {
    if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
      return false;
    }
    if (!q) return true;
    return (
      entry.title.toLowerCase().includes(q) ||
      entry.category.toLowerCase().includes(q) ||
      entry.overview.toLowerCase().includes(q) ||
      entry.keywords.some((k) => k.toLowerCase().includes(q)) ||
      entry.warningSigns.some((w) => w.toLowerCase().includes(q)) ||
      entry.immediateActions.some((a) => a.toLowerCase().includes(q))
    );
  });
}
