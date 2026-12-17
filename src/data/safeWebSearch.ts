/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Kids Browser Search & Site Access Engine
 * Respects parent website allow/block rules, blocked keywords, and SafeSearch settings.
 */

import { SafeWebArticle } from './types';
import { roomDb } from './roomDatabase';

const KNOWLEDGE_BASE: Record<
  string,
  {
    title: string;
    domain: string;
    url: string;
    snippet: string;
    facts: string[];
    content: string;
  }
> = {
  volcano: {
    title: 'Volcanoes: Earth Science & Magma Chambers',
    domain: 'kids.nationalgeographic.com',
    url: 'https://kids.nationalgeographic.com/earth/article/volcanoes',
    snippet:
      'A volcano is an opening in the crust of Earth through which lava, ash, and gases erupt from magma chambers below.',
    facts: [
      'Magma is molten rock underground; once it reaches the surface, it is called lava.',
      'Roughly 1,500 potentially active volcanoes exist on land worldwide.',
      'Olympus Mons on Mars is the tallest volcano in our solar system.',
    ],
    content:
      'Volcanoes act as geologic pressure vents. Below the Earth’s crust lies the mantle, where intense heat melts mineral rock into buoyant magma. When tectonic plates pull apart or collide, magma rises through fractures. As lava cools on the surface, it forms mineral-rich basalt that eventually nourishes thriving forests and volcanic islands.',
  },
  cheetah: {
    title: 'Cheetahs: Fastest Land Mammals on Earth',
    domain: 'kids.nationalgeographic.com',
    url: 'https://kids.nationalgeographic.com/animals/mammals/facts/cheetah',
    snippet:
      'Cheetahs accelerate from 0 to 60 mph in about 3 seconds thanks to a flexible spine and semi-retractable claws.',
    facts: [
      'Top sprint speed reaches 65 to 70 miles per hour.',
      'Long muscular tails work like a boat rudder during sharp turns.',
      'Dark tear marks under their eyes reduce harsh savanna sunlight glare.',
    ],
    content:
      'The cheetah (Acinonyx jubatus) is uniquely adapted for short, explosive sprints. Slender bones, enlarged heart and lungs, and cleat-like paw pads give it extraordinary traction across tall grasslands.',
  },
  airplane: {
    title: 'How Airplanes Fly: Lift, Thrust, Weight, and Drag',
    domain: 'nasa.gov',
    url: 'https://www.nasa.gov/stem/aerodynamics-for-students.html',
    snippet:
      'Curved aircraft wings shape airflow so lower pressure above the wing and higher pressure beneath generate upward lift.',
    facts: [
      'Four forces act on every aircraft: lift, weight, thrust, and drag.',
      'Curved upper wing camber speeds airflow over the top surface.',
      'Ailerons and elevators tilt to steer pitch and roll smoothly.',
    ],
    content:
      'Airplanes stay aloft by balancing four aerodynamic forces. Engines create forward thrust, while air flowing smoothly around curved airfoil wings deflects downward and drops pressure above the wing, producing lift strong enough to carry passengers high above clouds.',
  },
  space: {
    title: 'Solar System & Deep Space — NASA Kids Club',
    domain: 'nasa.gov',
    url: 'https://www.nasa.gov/kidsclub/solar-system-explorer.html',
    snippet:
      'Explore our eight planets, moons, asteroid belt, and distant galaxies imaged by modern space telescopes.',
    facts: [
      'The Sun accounts for 99.8% of all mass in the solar system.',
      'Sunlight travels roughly 8 minutes and 20 seconds to reach Earth.',
      'Saturn’s iconic rings are composed mostly of ice crystals and rock fragments.',
    ],
    content:
      'Our solar system formed 4.6 billion years ago from a rotating cloud of interstellar gas and dust. Rocky inner planets orbit close to the Sun while giant gas and ice worlds sweep through outer space.',
  },
  branham: {
    title: 'William Marrion Branham: Ministry & Historical Biography',
    domain: 'en.wikipedia.org',
    url: 'https://en.wikipedia.org/wiki/William_M._Branham',
    snippet:
      'William Marrion Branham (1909–1965) was an American Christian minister associated with the post-World War II healing revival.',
    facts: [
      'Born in Kentucky in 1909 and began pastoral work in Jeffersonville, Indiana.',
      'Held interdenominational revival campaigns across North America, Europe, Africa, and India.',
      'Over 1,100 recorded sermons from his ministry remain archived for study.',
    ],
    content:
      'William Marrion Branham (1909–1965) was a 20th-century American Christian evangelist whose post-war campaigns drew widespread international attention. Religious historians note his influence on mid-century revival movements, emphasizing scripture study, prayer, and faith.',
  },
  tabernacle: {
    title: 'Seed of Life Tabernacle: Fellowship & Scripture Study',
    domain: 'seedoflifetabernacle.org',
    url: 'https://seedoflifetabernacle.org/about',
    snippet:
      'Seed of Life Tabernacle is a Christian congregation focused on Bible exposition, acoustic worship hymns, and family youth fellowship.',
    facts: [
      'Hosts Sunday worship gatherings, youth Bible lessons, and choir hymns.',
      'Provides accessible sermon notes and family study guides.',
    ],
    content:
      'Seed of Life Tabernacle brings families together around scriptural teaching, peaceful congregational worship, and community care.',
  },
  mrbeast: {
    title: 'MrBeast (Jimmy Donaldson): Philanthropy & Creator Projects',
    domain: 'en.wikipedia.org',
    url: 'https://en.wikipedia.org/wiki/MrBeast',
    snippet:
      'Jimmy Donaldson, known as MrBeast, produces large-scale engineering challenges and global humanitarian projects through Beast Philanthropy.',
    facts: [
      'Co-founded TeamTrees and TeamSeas environmental restoration initiatives.',
      'Beast Philanthropy funds clean water wells, vision surgeries, and food banks.',
    ],
    content:
      'Known for large-scale challenges and charitable philanthropy, MrBeast reinvests production revenue into ambitious creative builds and humanitarian relief.',
  },
  coding: {
    title: 'Learn to Code with Visual Algorithms & Scratch',
    domain: 'scratch.mit.edu',
    url: 'https://scratch.mit.edu/ideas/getting-started',
    snippet:
      'Programming teaches sequences, loops, conditionals, and creative problem solving by snapping together visual code blocks.',
    facts: [
      'Ada Lovelace wrote the earliest published computer algorithm in the 1840s.',
      'Loops let a program repeat instructions cleanly without manual repetition.',
    ],
    content:
      'Visual block coding lets young learners animate stories, simulate physics, and design interactive games while building foundational computer science fluency.',
  },
};

const ADULT_DOMAIN_OR_TERMS = [
  'pornhub',
  'xvideos',
  'xnxx',
  'onlyfans',
  'xhamster',
  'nsfw',
  'porn',
  'xxx',
  'nude',
  'adult site',
  'erotica',
  '18+',
];

const DOWNLOAD_BLOCK_PATTERNS = [
  '.apk',
  '.xapk',
  '.apkm',
  '.exe',
  '.msi',
  'apkpure',
  'apkmirror',
  'aptoide',
  'happymod',
  'f-droid',
  'download apk',
  'sideload',
  'mod apk',
];

export interface SearchResponse {
  isBlocked: boolean;
  blockReasonType?: 'keyword' | 'domain' | 'download' | 'adult';
  blockedValue?: string;
  enforcementMechanism?: string;
  query: string;
  instantAnswer?: {
    title: string;
    description: string;
    facts: string[];
    sourceDomain: string;
  };
  results: SafeWebArticle[];
}

export function performSafeWebSearch(rawQuery: string): SearchResponse {
  const query = rawQuery.trim();
  if (!query) {
    return { isBlocked: false, query: '', results: [] };
  }

  const snapshot = roomDb.getSnapshot();
  const activeDevice = roomDb.getChildDevice(snapshot.activeChildId);
  const lowerQuery = query.toLowerCase();

  // 0. Check App / Binary Download Interception (.apk, sideload hosts, executable files)
  const downloadHit = DOWNLOAD_BLOCK_PATTERNS.find((pat) => lowerQuery.includes(pat));
  if (downloadHit) {
    const mechanism =
      activeDevice.device_mode === 'DEVICE_OWNER'
        ? 'DevicePolicyManager (DISALLOW_INSTALL_APPS & DISALLOW_INSTALL_UNKNOWN_SOURCES) + Always-On VPN Sinkhole'
        : 'BrambleVpnFilterService Local DNS Sinkhole & WebView DownloadListener';
    roomDb.logActivity({
      child_id: snapshot.activeChildId,
      device_id: activeDevice.id,
      event_type: 'DOWNLOAD_BLOCKED',
      title: `Blocked download / installer attempt: "${query}"`,
      detail_text: `${mechanism} · Matched rule: ${downloadHit}`,
      severity: 'ALERT',
    });
    return {
      isBlocked: true,
      blockReasonType: 'download',
      blockedValue: downloadHit,
      enforcementMechanism: mechanism,
      query,
      results: [],
    };
  }

  // 0b. Check Adult / FamilyShield DNS Category & SafeSearch VIP
  const adultHit = ADULT_DOMAIN_OR_TERMS.find((term) => lowerQuery.includes(term));
  if (adultHit) {
    const mechanism = activeDevice.capabilities.always_on_vpn
      ? 'BrambleVpnFilterService (Cloudflare FamilyShield 1.1.1.3 + Forced SafeSearch VIP · Always-On)'
      : 'Bramble Browser SafeSearch Strict + Local DNS Filter';
    roomDb.logActivity({
      child_id: snapshot.activeChildId,
      device_id: activeDevice.id,
      event_type: 'ADULT_BLOCKED',
      title: `Adult site / search intercepted: "${query}"`,
      detail_text: mechanism,
      severity: 'ALERT',
    });
    return {
      isBlocked: true,
      blockReasonType: 'adult',
      blockedValue: adultHit,
      enforcementMechanism: mechanism,
      query,
      results: [],
    };
  }

  // 1. Check explicit blocked domain rules (if user entered a domain or searches a blocked site name)
  const blockedSite = snapshot.websiteRules.find(
    (r) =>
      r.rule === 'BLOCK' &&
      (lowerQuery.includes(r.domain.toLowerCase()) ||
        lowerQuery.includes(r.domain.split('.')[0].toLowerCase()))
  );
  if (blockedSite) {
    roomDb.logActivity({
      child_id: snapshot.activeChildId,
      device_id: activeDevice.id,
      event_type: 'KEYWORD_FILTER_TRIGGERED',
      title: `Site paused by family rule: ${blockedSite.domain}`,
      detail_text: 'BrambleVpnFilterService DNS NXDOMAIN + Browser Guard',
      severity: 'WARNING',
    });
    return {
      isBlocked: true,
      blockReasonType: 'domain',
      blockedValue: blockedSite.domain,
      enforcementMechanism: 'BrambleVpnFilterService (DNS NXDOMAIN response)',
      query,
      results: [],
    };
  }

  // 2. Check Guardian blocked keywords
  const hitKeyword = snapshot.keywords.find((k) =>
    lowerQuery.includes(k.keyword.toLowerCase().trim())
  );
  if (hitKeyword) {
    roomDb.logActivity({
      child_id: snapshot.activeChildId,
      device_id: activeDevice.id,
      event_type: 'KEYWORD_FILTER_TRIGGERED',
      title: `Search paused: "${query}"`,
      detail_text: `Matched filtered keyword "${hitKeyword.keyword}"`,
      severity: 'WARNING',
    });
    return {
      isBlocked: true,
      blockReasonType: 'keyword',
      blockedValue: hitKeyword.keyword,
      enforcementMechanism: 'Bramble Browser Keyword Guard + SafeSearch',
      query,
      results: [],
    };
  }

  roomDb.logActivity({
    child_id: snapshot.activeChildId,
    device_id: activeDevice.id,
    event_type: 'SEARCH_ATTEMPT',
    title: `Searched "${query}"`,
    detail_text: snapshot.settings.safe_search_strict
      ? `Bramble Browser · ${snapshot.settings.search_provider} (Strict VIP)`
      : `Bramble Browser · ${snapshot.settings.search_provider}`,
    severity: 'NORMAL',
  });

  // 3. Inline Math Calculator
  const mathMatch = query.match(/^(\d+(?:\.\d+)?)\s*([\+\-\*\/])\s*(\d+(?:\.\d+)?)$/);
  if (mathMatch) {
    const a = parseFloat(mathMatch[1]);
    const op = mathMatch[2];
    const b = parseFloat(mathMatch[3]);
    const ans =
      op === '+'
        ? a + b
        : op === '-'
        ? a - b
        : op === '*'
        ? a * b
        : b !== 0
        ? Number((a / b).toFixed(4))
        : NaN;

    return {
      isBlocked: false,
      query,
      instantAnswer: {
        title: `${a} ${op} ${b} = ${Number.isNaN(ans) ? 'Undefined' : ans}`,
        description: 'Quick calculation inside Bramble Browser.',
        facts: [`Expression: ${a} ${op} ${b}`, `Result: ${ans}`],
        sourceDomain: 'bramble.browser/calculator',
      },
      results: [
        {
          id: 'res-math-1',
          url: 'https://en.wikipedia.org/wiki/Arithmetic',
          domain: 'en.wikipedia.org',
          title: 'Arithmetic & Number Operations — Reference Guide',
          snippet:
            'Overview of addition, subtraction, multiplication, and division rules for school study.',
          category: 'Mathematics',
          content:
            'Arithmetic provides the core operations for science, measurements, and everyday problem solving.',
          verifiedSafe: true,
        },
      ],
    };
  }

  // 4. Match knowledge entries or dynamically build rich educational results
  const words = lowerQuery.split(/\s+/);
  const matchedKey = Object.keys(KNOWLEDGE_BASE).find(
    (k) => lowerQuery.includes(k) || words.some((w) => w.length >= 3 && k.startsWith(w))
  );

  const cap = query.charAt(0).toUpperCase() + query.slice(1);

  if (matchedKey && KNOWLEDGE_BASE[matchedKey]) {
    const kb = KNOWLEDGE_BASE[matchedKey];
    return {
      isBlocked: false,
      query,
      instantAnswer: {
        title: kb.title,
        description: kb.snippet,
        facts: kb.facts,
        sourceDomain: kb.domain,
      },
      results: [
        {
          id: `res-${matchedKey}-1`,
          url: kb.url,
          domain: kb.domain,
          title: kb.title,
          snippet: kb.snippet,
          category: 'Featured Reference',
          content: kb.content,
          verifiedSafe: true,
        },
        {
          id: `res-${matchedKey}-2`,
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(matchedKey)}`,
          domain: 'en.wikipedia.org',
          title: `${cap} — Encyclopedia Overview`,
          snippet: `Background history, key discoveries, and structured notes about ${query}.`,
          category: 'Encyclopedia',
          content: kb.content,
          verifiedSafe: true,
        },
      ],
    };
  }

  // Dynamic educational synthesis for any open query
  return {
    isBlocked: false,
    query,
    instantAnswer: {
      title: `Exploring "${cap}"`,
      description: `Verified study summaries and reference pages for ${query} with SafeSearch active.`,
      facts: [
        'SafeSearch filtering active across results',
        'Ad trackers and pop-ups disabled by Bramble Browser',
      ],
      sourceDomain: 'en.wikipedia.org',
    },
    results: [
      {
        id: 'res-open-1',
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(query.replace(/\s+/g, '_'))}`,
        domain: 'en.wikipedia.org',
        title: `${cap} — Student Encyclopedia Article`,
        snippet: `Readable reference guide explaining ${query}, historical context, and key concepts.`,
        category: 'Reference',
        content: `${cap} is a topic covered in reference libraries and school study guides. Reading primary definitions alongside real-world examples helps connect concepts clearly across science, history, and everyday life.`,
        verifiedSafe: true,
      },
      {
        id: 'res-open-2',
        url: `https://kids.britannica.com/kids/search?query=${encodeURIComponent(query)}`,
        domain: 'kids.britannica.com',
        title: `Britannica Study Notes: ${cap}`,
        snippet: `Age-appropriate background summary and vocabulary highlights for ${query}.`,
        category: 'Education',
        content: `Britannica Study Notes present reviewed summaries written clearly for elementary and middle-school learners researching ${query}.`,
        verifiedSafe: true,
      },
    ],
  };
}
