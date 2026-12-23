// Every video is shown. A visitor's own clicks and watch time decide the order.
export const MAX_SHOWS = 4;     // thumbnails seen this often without a click move to the back
export const MAX_OPENS = 2;     // videos opened this often move to the back
const EXPLORE_EVERY = 4;        // every 4th slot is a newest video outside their usual taste

export const emptyProfile = () => ({ likes: {}, videos: {} });
const traits = v => [...v.tags, ...v.categories.map(c => `category:${c}`)];
const newest = (a, b) => b.createdAt - a.createdAt || b.id - a.id;
const stats = (profile, id) => (profile.videos[id] ||= { shows: 0, opens: 0, seconds: 0 });

function like(profile, v, points) {
  for (const t of traits(v)) profile.likes[t] = (profile.likes[t] || 0) + points;
}

export function opened(profile, v) {
  // older interests fade, so the feed follows what someone likes now
  for (const t in profile.likes) {
    profile.likes[t] *= 0.95;
    if (profile.likes[t] < 0.05) delete profile.likes[t];
  }
  const s = stats(profile, v.id);
  s.opens++;
  s.seconds = 0;
  like(profile, v, 1);
}

// A full watch is worth three clicks. Time beyond the video's length is ignored.
export function watched(profile, v, seconds) {
  const s = stats(profile, v.id);
  const length = Math.max(v.duration || 0, 1);
  const counted = Math.max(0, Math.min(seconds, 30, length - s.seconds));
  s.seconds += counted;
  like(profile, v, 3 * counted / length);
}

export function shown(profile, ids) {
  for (const id of ids) stats(profile, id).shows++;
}

export const hasTaste = profile => Object.keys(profile.likes).length > 0;

export function rank(rows, profile = emptyProfile(), { exclude = null } = {}) {
  const liked = [], other = [], tired = [];
  const score = v => traits(v).reduce((n, t) => n + (profile.likes[t] || 0), 0) / Math.sqrt(traits(v).length || 1);
  for (const v of rows) {
    if (v.id === exclude) continue;
    const s = profile.videos[v.id];
    if (s && (s.opens >= MAX_OPENS || (!s.opens && s.shows >= MAX_SHOWS))) tired.push(v);
    else (score(v) > 0 ? liked : other).push(v);
  }
  liked.sort((a, b) => score(b) - score(a) || newest(a, b));
  other.sort(newest);
  const times = v => profile.videos[v.id].shows + profile.videos[v.id].opens;
  tired.sort((a, b) => times(a) - times(b) || newest(a, b));
  const out = [];
  let i = 0, j = 0;
  while (i < liked.length || j < other.length) {
    const explore = (out.length + 1) % EXPLORE_EVERY === 0;
    if (i < liked.length && (!explore || j >= other.length)) out.push(liked[i++]);
    else out.push(other[j++]);
  }
  return out.concat(tired);
}
