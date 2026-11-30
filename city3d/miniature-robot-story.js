// An illustrative example set in the model city; no live listings, orders or test results.
const story = {
  24: {
    section: 'Pricing and pilot', title: 'Example: a restaurant orders through Hyperpure',
    notes: 'Illustrative example only: there is no live Hyperpure listing, order or test result. A restaurant orders packaging, and the robot picks the product that fits each food. Dry snacks suit a starch box. Hot curry would need CPLA, which is only a candidate until the hot-food and leak tests pass, so that line is held.',
    stages: [
      {
        label: 'A restaurant orders packaging',
        caption: '“We need packaging for dry snacks and for hot curry.” An illustrative order placed through Hyperpure; the robot reads what each food needs.',
        tool: '01 / ORDER', position: [19.4, .15, 21],
      },
      {
        label: 'The robot matches product to food',
        caption: 'Dry snacks: a starch (TPS) box. Hot curry: CPLA is only a candidate, pending heat, leak and food-contact tests. Foam is for dry protective packing only.',
        tool: '02 / PRODUCT FIT', position: [19.4, .15, 16],
      },
      {
        label: 'The order goes ahead, with limits',
        caption: 'The snack boxes are confirmed. The curry line is held until the tests pass. This is an example, not a live listing.',
        tool: '03 / CONFIRM', position: [19.4, .15, 10.9],
      },
    ],
  },
  28: {
    section: 'Operations and next steps', title: 'Example: the order arrives at Parkside',
    notes: 'Illustrative example only: no live order or result. The delivery reaches the restaurant at Parkside and is checked against the food-safe line, the compost wording and the usage guide. Reorders are what the three-month pilot is designed to measure.',
    stages: [
      {
        label: 'The delivery reaches the restaurant',
        caption: 'A bulk shipment comes through the platform, stored dry and cool on the way, with a usage guide on the listing.',
        tool: '04 / DELIVERY', position: [19.4, .15, 5],
      },
      {
        label: 'The order is checked',
        caption: 'Only food-safe lines are in the box: starch boxes for dry food, and CPLA for hot food only once tested. Any compost claim says “industrial composting only”.',
        tool: '05 / CHECK', position: [19.4, .16, -6],
      },
      {
        label: 'The restaurant can reorder',
        caption: 'The restaurant at Parkside can reorder, or raise a complaint to be answered within 24 hours. Reorders are what the pilot measures.',
        tool: '06 / REORDER', position: [24.4, .19, -15.8],
        via: [[19.55, .13, -10.55], [20.6, .17, -15.8]],
      },
    ],
  },
};

const headings = [
  '', 'Cora: packaging grown from corn', 'Why Cora exists',
  'Our mission', 'The problem: cost and performance', 'Parity is the vision, not a claim',
  'Three products, one starting point', 'Boxes: thermoplastic starch', 'Film: PLA, chemically made from starch',
  'Foam: starch that pops like popcorn', 'Every material has a limit', 'Match the product to the job',
  'Heat sets the limit', 'Hot food: CPLA is a candidate', 'Wet food rules out foam',
  'Compost claims say industrial only', 'Who buys first: food businesses', 'Cloud kitchens: delivery-heavy',
  'Restaurants: predictable case price', 'Competitors: global and Indian', 'Zomato Hyperpure as our sales channel',
  'Price must carry the platform margin', 'A sample order (assumptions)', 'Three months in Bengaluru',
  '', 'Operations: bulk, dry and cool', 'Customer service: guide and 24-hour reply',
  'Pilot gates decide what comes next', '', 'Decisions and next steps',
  'Sources',
];

// Section names come straight from the manifest; the map stays for renames.
const sections = {};

export function withRobotExample(slides) {
  return slides.map((slide) => {
    const chapter = story[slide.n];
    if (!chapter) return {
      ...slide, title: headings[slide.n] || slide.title, section: sections[slide.section] || slide.section,
      body: slide.n === 1 ? [
        'Corn-derived boxes, film and foam for food businesses.',
        'Next: a 3-month Bengaluru pilot to test whether restaurants will reorder.',
      ] : slide.body,
    };
    return { ...slide, section: chapter.section, title: chapter.title,
      subtitle: 'Illustrative city example', body: [], notes: chapter.notes, steps: chapter.stages,
      demo: undefined };
  });
}

export function isRobotChapter(number) {
  return Boolean(story[number]);
}

export function robotStage(stop) {
  return story[stop.slide]?.stages[stop.step];
}
