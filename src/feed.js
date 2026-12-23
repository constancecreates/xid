import { COUNTRIES, REGIONS, REGION_TAGS, MINOR_EVERY } from './config.js';

export const regionFor = country =>
  Object.keys(COUNTRIES).find(r => COUNTRIES[r].has(country)) || null;

const newest = (a, b) => b.createdAt - a.createdAt || b.id - a.id;

function applyRegion(rows, region) {
  const rule = REGIONS[region];
  if (!rule) return rows;
  const main = [], minor = [];
  for (const v of rows) {
    const regional = v.tags.filter(t => REGION_TAGS.includes(t));
    if (!regional.length || regional.some(t => rule.only.includes(t))) main.push(v);
    else if (rule.minor && regional.some(t => rule.minor.includes(t))) minor.push(v);
  }
  if (!minor.length) return main;
  const out = [];
  let i = 0, j = 0;
  while (i < main.length || j < minor.length) {
    const minorTurn = (out.length + 1) % MINOR_EVERY === 0;
    if (j < minor.length && (minorTurn || i >= main.length)) {
      out.push(minor[j++]);
    } else out.push(main[i++]);
  }
  return out;
}

// Newest first; after clicks, videos sharing tags with them come first, then everything else by date.
export function rank(rows, { region = null, watched = [], exclude = null } = {}) {
  const sorted = rows.filter(v => v.id !== exclude).sort(newest);
  const weight = new Map();
  watched.forEach((id, i) => {
    const v = rows.find(r => r.id === id);
    v?.tags.forEach(t => weight.set(t, (weight.get(t) || 0) + 1 + i / watched.length));
  });
  if (!weight.size) return applyRegion(sorted, region);
  const score = v => v.tags.reduce((n, t) => n + (weight.get(t) || 0), 0);
  const liked = [], rest = [];
  for (const v of applyRegion(sorted, region)) (score(v) > 0 ? liked : rest).push(v);
  liked.sort((a, b) => score(b) - score(a) || newest(a, b));
  return liked.concat(rest);
}

// Names of the regions whose visitors will not be shown a video with these tags.
const NAMES = { africaCaribbean: 'Africa and the Caribbean', europeAsia: 'Europe and Asia', americas: 'the Americas' };
export const hiddenIn = tags => Object.keys(NAMES)
  .filter(region => !rank([{ id: 1, tags, createdAt: 0 }], { region }).length).map(region => NAMES[region]);
