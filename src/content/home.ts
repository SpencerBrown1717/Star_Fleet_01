/**
 * Every word on the home page, kept exactly as the first Starports site had it.
 * scripts/check-site.mjs compares the built page against legacy/index.html, so a
 * phrase can't go missing without the check failing.
 */

export const nav = {
  links: [
    { label: 'The chain', href: '#journey' },
    { label: 'Terminals', href: '#terminals' },
    { label: 'Network', href: '#network' },
    { label: 'Star Fleet', href: '#fleet' },
    { label: 'What we own', href: '#assets' },
  ],
  cta: { label: 'Contact', href: '#contact' },
};

export const hero = {
  eyebrow: 'Global shipping and starport infrastructure',
  title: ['Dock to', 'orbit.'],
  lede: 'Ships, cranes, trucks, docks, and fuel. Everything between a factory floor and a launch pad, owned and run by one company.',
  small: 'Three terminals on the Gulf and Atlantic coasts. One fleet that brings the world to them. No handoffs in between.',
  primary: { label: 'Follow the cargo', href: '#journey' },
  secondary: { label: 'See the terminals', href: '#terminals' },
  scroll: 'Scroll',
};

export const rail = [
  { n: 3, label: ['Terminals on the', 'Gulf and Atlantic'] },
  { n: 1, label: ['Company from the', 'dock to the pad'] },
  { n: 6, label: ['Steps in the chain,', 'all of them ours'] },
  { n: 0, label: ['Handoffs to anyone', 'else in between'] },
];

export type StageId = 'berth' | 'discharge' | 'yard' | 'haul' | 'integrate' | 'orbit';

export const journey = {
  index: '01',
  eyebrow: 'The chain',
  title: ['A box leaves a factory.', 'We take it the rest of the way.'],
  hudLabel: 'Jump to a step',
  stages: [
    {
      id: 'berth',
      step: 'Step 01',
      title: 'Berth',
      body: 'The ship comes alongside. Pilot aboard, tugs made fast, deepwater berth waiting.',
      tags: ['Pilotage', 'Tugs', 'Deepwater'],
    },
    {
      id: 'discharge',
      step: 'Step 02',
      title: 'Discharge',
      body: 'Our cranes take it off. Ship to shore in one move, on our clock.',
      tags: ['Gantry cranes', 'Heavy lift', 'Oversize'],
    },
    {
      id: 'yard',
      step: 'Step 03',
      title: 'Yard',
      body: 'Bonded storage, cold chain, and the propellant farm are already on site.',
      tags: ['Bonded', 'Cold chain', 'Propellant'],
    },
    {
      id: 'haul',
      step: 'Step 04',
      title: 'Haul',
      body: 'Our trucks and rail carry it to the pad. Same company, same schedule.',
      tags: ['Road', 'Rail', 'Transporters'],
    },
    {
      id: 'integrate',
      step: 'Step 05',
      title: 'Integrate',
      body: 'Processed, mated, and fueled. The vehicle goes vertical.',
      tags: ['Cleanroom', 'Mate', 'Fuel'],
    },
    {
      id: 'orbit',
      step: 'Step 06',
      title: 'Orbit',
      body: 'It leaves. The chain that started at a foreign quay ends in space.',
      tags: ['Range', 'Ascent', 'Deploy'],
    },
  ] as { id: StageId; step: string; title: string; body: string; tags: string[] }[],
};

export const terminals = {
  index: '02',
  eyebrow: 'Terminals',
  title: ['Three ports.', 'Built for one cargo.'],
  items: [
    {
      id: 'space-coast',
      coast: 'Atlantic',
      name: 'Space Coast',
      place: 'Cape Canaveral and Kennedy Space Center, Florida',
      body: 'Deepwater berths beside the busiest launch corridor on Earth. Off the ship and onto the range without leaving our gate.',
      facts: [
        ['Water', 'Port Canaveral'],
        ['Reach', 'Atlantic and Suez'],
        ['Position', '28.5° N, 80.6° W'],
      ],
      lat: 28.5,
      lon: -80.6,
    },
    {
      id: 'starbase-texas',
      coast: 'Gulf',
      name: 'Starbase Texas',
      place: 'Boca Chica, Cameron County, Texas',
      body: 'Ship channel frontage and contiguous industrial acreage next to the heaviest lift vehicle ever flown.',
      facts: [
        ['Water', 'Brownsville channel'],
        ['Reach', 'Gulf and Panama'],
        ['Position', '26.0° N, 97.2° W'],
      ],
      lat: 26.0,
      lon: -97.2,
    },
    {
      id: 'starbase-louisiana',
      coast: 'Gulf',
      name: 'Starbase Louisiana',
      place: 'Pecan Island, Vermilion Parish, Louisiana',
      body: 'Barge and offshore access through the American energy coast. Propellant, steel, and fabrication already at the door.',
      facts: [
        ['Water', 'Vermilion Bay, GIWW'],
        ['Reach', 'Gulf and Panama'],
        ['Position', '29.6° N, 92.5° W'],
      ],
      lat: 29.6,
      lon: -92.5,
    },
  ],
};

/** The chart's dossier copy. It differs a little from the cards, as it did on the first site. */
export const network = {
  index: '03',
  eyebrow: 'Network',
  title: ['Every port on Earth', 'feeds three of ours.'],
  legend: ['Starports terminal', 'Origin port and chokepoint', 'To orbit'],
  corner: 'Equirectangular · WGS 84',
  pickLabel: 'Pick a terminal',
  sites: [
    {
      name: 'Space Coast',
      kicker: 'Atlantic Terminal',
      place: 'Cape Canaveral and Kennedy Space Center, Florida',
      body: 'Deepwater berths beside the busiest launch corridor on Earth. Cargo comes off the ship and onto the range.',
      meta: [
        ['Water', 'Port Canaveral'],
        ['Reach', 'Atlantic and Suez'],
        ['Role', 'Primary terminal'],
      ],
    },
    {
      name: 'Starbase Texas',
      kicker: 'Gulf Terminal',
      place: 'Boca Chica, Cameron County, Texas',
      body: 'Ship channel frontage and contiguous industrial acreage next to the heaviest lift vehicle ever flown.',
      meta: [
        ['Water', 'Brownsville ship channel'],
        ['Reach', 'Gulf and Panama'],
        ['Role', 'Heavy lift'],
      ],
    },
    {
      name: 'Starbase Louisiana',
      kicker: 'Gulf Terminal',
      place: 'Pecan Island, Vermilion Parish, Louisiana',
      body: 'Barge and offshore access through the heart of the American energy coast. Propellant, steel, and fabrication at the door.',
      meta: [
        ['Water', 'Vermilion Bay and GIWW'],
        ['Reach', 'Gulf and Panama'],
        ['Role', 'Energy and fabrication'],
      ],
    },
  ],
};

/** Origin ports and chokepoints, for the globe. Positions match the chart. */
export const ports = [
  { name: 'Shanghai', lat: 31.2, lon: 121.5 },
  { name: 'Busan', lat: 35.1, lon: 129.0 },
  { name: 'Yokohama', lat: 35.4, lon: 139.6 },
  { name: 'Singapore', lat: 1.3, lon: 103.8 },
  { name: 'Jebel Ali', lat: 25.0, lon: 55.1 },
  { name: 'Rotterdam', lat: 51.9, lon: 4.5 },
  { name: 'Hamburg', lat: 53.5, lon: 10.0 },
  { name: 'Santos', lat: -23.9, lon: -46.3 },
  { name: 'Durban', lat: -29.9, lon: 31.0 },
  { name: 'Los Angeles', lat: 33.7, lon: -118.2 },
];

export const chokepoints = [
  { name: 'Panama', lat: 9.0, lon: -79.5 },
  { name: 'Suez', lat: 30.5, lon: 32.3 },
];

export const fleet = {
  index: '04',
  eyebrow: 'The fleet',
  wordmark: ['Star', 'Fleet'],
  body: [
    'Star Fleet is the arm that brings the world to the starport. Ships, barges, tugs, and the crews who run them.',
    'Ocean freight built for the cargo spaceflight actually moves: oversize structures, hazardous propellant, temperature controlled payloads, and hardware coming back the other way.',
  ],
  tags: ['Ocean freight', 'Heavy lift', 'Barge and offshore', 'Tugs', 'Hazmat', 'Recovery and return'],
};

export const assets = {
  index: '05',
  eyebrow: 'What we own',
  title: ['We own the', 'whole chain.'],
  items: [
    { n: '01', title: 'Vessels', body: 'Star Fleet. Ships, barges, and tugs on our own schedule.', icon: 'vessel' },
    { n: '02', title: 'Cranes', body: 'Ship to shore gantries and heavy lift built for oversize.', icon: 'crane' },
    { n: '03', title: 'Docks', body: 'Berths, bonded warehousing, cold chain, and cleanrooms.', icon: 'dock' },
    { n: '04', title: 'Trucks', body: 'Road, rail, and transporters from the yard to the pad.', icon: 'truck' },
    { n: '05', title: 'Energy', body: 'Propellant, power, and water. The gas station at the end of the road.', icon: 'energy' },
    { n: '06', title: 'Land', body: 'Acreage, entitlement, and the industrial development around it.', icon: 'land' },
    { n: '07', title: 'Risk', body: 'Cargo, marine, terminal, and launch cover on the chain we run.', icon: 'risk' },
    { n: '08', title: 'Operations', body: 'One control room holding the berth, the road, and the window together.', icon: 'ops' },
  ] as { n: string; title: string; body: string; icon: AssetIcon }[],
};

export type AssetIcon = 'vessel' | 'crane' | 'dock' | 'truck' | 'energy' | 'land' | 'risk' | 'ops';

export const scale = {
  index: '06',
  eyebrow: 'Scale',
  figures: [
    { value: '44.66M', label: 'Containers through the busiest port on Earth in 2025' },
    { value: '315', label: 'Rockets launched worldwide in the same year' },
    { value: '16,000', label: 'Tonnes of mass in Earth orbit, all of history' },
  ],
  punch: ['Shipping already moves the planet.', 'We are building the ramp that takes it off the planet.'],
};

export const consortium = {
  index: '07',
  eyebrow: 'Consortium',
  title: ['Nobody builds', 'this alone.'],
  body: 'Ports of this size get built when government and private capital sit at the same table. We put the table together, then we operate what comes out of it.',
  tags: [
    'Parishes and counties',
    'State authorities',
    'Port districts',
    'Federal agencies',
    'Launch providers',
    'Infrastructure capital',
    'Reinsurance',
  ],
};

export const contact = {
  index: '08',
  eyebrow: 'Contact',
  title: ['Bring us', 'your cargo.'],
  body: 'If you move something that ends up in space, or you own the water, the land, or the capital that gets it there, talk to us.',
  routes: [
    { id: 'shippers', title: 'Shippers and launch providers', detail: 'Berths · slots' },
    { id: 'ports', title: 'Ports, states, and parishes', detail: 'Land · jobs' },
    { id: 'capital', title: 'Capital partners', detail: 'Structure · phasing' },
    { id: 'energy', title: 'Energy and propellant', detail: 'Supply · storage' },
    { id: 'insurance', title: 'Insurance and reinsurance', detail: 'Risk · capacity' },
    { id: 'careers', title: 'Careers', detail: 'Marine · terminal · engineering' },
  ],
};

export const footer = {
  mission: 'Connecting man to the stars.',
  columns: [
    {
      title: 'Company',
      links: [
        { label: 'The chain', href: '#journey' },
        { label: 'Terminals', href: '#terminals' },
        { label: 'Star Fleet', href: '#fleet' },
        { label: 'What we own', href: '#assets' },
      ],
    },
    {
      title: 'Contact',
      links: [
        { label: 'Write to us', href: '#contact' },
        { label: 'Partnerships', href: '#contact' },
        { label: 'Capital', href: '#contact' },
        { label: 'Careers', href: '#contact' },
      ],
    },
  ],
  base: ['© 2026 Starports', 'starports.ai', 'Dock to orbit'],
  note: 'Cited figures come from published third party sources: 2025 container throughput from the Maritime and Port Authority of Singapore, total catalogued mass in Earth orbit as of 1 January 2026 from the ESA Space Environment Report, and 2025 orbital launch counts from published launch records. Statements about terminals, corridors, and capacity are forward looking plans, not results or guarantees. Nothing here is an offer to sell or a solicitation to buy any security.',
};
