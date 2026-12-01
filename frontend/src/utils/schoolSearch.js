/**
 * Smart Tamil Nadu school normalization, abbreviation expansion & relevance ranking.
 * Handles UDISE shorthand (PUPS, PUMS, GHSS, GHS, Mat HSS, N&P), dotted acronyms (D.A.V., K.V., S.B.O.A.),
 * spaced initials (D A V, C S I), curly apostrophes, and common UDISE spellings (Punchayat -> Panchayat).
 */

const searchIndexCache = new WeakMap();

const ABBREVIATION_RULES = [
  [/\bpups\b/g, 'panchayat union primary school'],
  [/\bpums\b/g, 'panchayat union middle school'],
  [/\bpunchayat\b/g, 'panchayat'],
  [/\b(?:gghss|gbhss|ghss|g b h s s|g g h s s)\b/g, 'government govt higher secondary school'],
  [/\b(?:gghs|gbhs|ghs)\b/g, 'government govt high school'],
  [/\b(?:cghss|cbhss|chss|chs)\b/g, 'chennai corporation higher secondary school government govt'],
  [/\badw(?:hss|hs|ps|ms)?\b/g, 'adi dravidar welfare government govt school'],
  [/\b(?:mhss|mhs|mat)\b/g, 'matriculation matric higher secondary school'],
  [/\b(?:hr\s*sec|hss|sss)\b/g, 'higher senior secondary school'],
  [/\b(?:n\s*&\s*p|np|nur\s*&\s*pri|nps)\b/g, 'nursery and primary school'],
  [/\bkv\b/g, 'kendriya vidyalaya'],
  [/\bpsbb\b/g, 'padma seshadri bala bhavan'],
  [/\bcbse\b/g, 'cbse central board'],
  [/\bgovt\b/g, 'government'],
  [/\bcpt\b/g, 'chengalpattu chengalpet'],
  [/\bmdu\b/g, 'madurai'],
  [/\bcbe\b/g, 'coimbatore'],
  [/\bslm\b/g, 'salem'],
  [/\btry\b/g, 'trichy tiruchirappalli'],
  [/\btvl\b/g, 'tirunelveli'],
  [/\btnj\b/g, 'thanjavur'],
  [/\bvpm\b/g, 'viluppuram'],
  [/\bkpm\b/g, 'kanchipuram'],
  [/\btrichy\b/g, 'tiruchirappalli'],
  [/\btiruchirappalli\b/g, 'trichy'],
  [/\btanjore\b/g, 'thanjavur'],
  [/\booty\b/g, 'udhagamandalam udagamandalam nilgiris'],
  [/\bu(?:dh)?agamandalam\b/g, 'ooty nilgiris'],
];

/**
 * Normalizes punctuation, curly quotes, dots inside acronyms (D.A.V -> dav),
 * glued apostrophes/dots, and common Tamil Nadu spelling variants.
 */
export function normalizeSchoolText(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/&/g, ' and ')
    // Collapse dotted initials: "D.A.V." -> "dav", "K.V." -> "kv", "S.R.K.M.V.Girls" -> "srkmv girls"
    .replace(/\b(?:[a-z]\.){2,}(?:[a-z](?![a-z]))?/gi, (m) => `${m.replace(/\./g, '')} `)
    .replace(/\./g, ' ')
    // Collapse single-letter spaced initials: "D A V" -> "dav", "C S I" -> "csi"
    .replace(/\b([a-z])\s+([a-z])(?:\s+([a-z]))?(?:\s+([a-z]))?\b/gi, (full, a, b, c, d) =>
      `${a}${b}${c || ''}${d || ''} ${full}`
    )
    // Preserve possessive "s" (Mary's -> marys) while splitting glued apostrophes (St'Mary's -> st marys)
    .replace(/'s\b/gi, 's')
    .replace(/'/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    // Harmonize common UDISE / TN spelling variants & typos
    .replace(/\bkattank[ou]lathur\b/g, 'kattankolathur')
    .replace(/\b(?:chengalpet|chengelput|chingelput)\b/g, 'chengalpattu')
    .replace(/\bkancheepuram\b/g, 'kanchipuram')
    .replace(/\bvillupuram\b/g, 'viluppuram')
    .replace(/\btuticorin\b/g, 'thoothukudi')
    .replace(/\btirupattur\b/g, 'tirupathur')
    .replace(/\bvidhyashram\b/g, 'vidyashram')
    .replace(/\bvid[h]?ay?alaya+\b/g, 'vidyalaya')
    .replace(/\bchirst\b/g, 'christ')
    .replace(/\bmarrys?\b/g, (m) => (m.endsWith('s') ? 'marys' : 'mary'))
    .replace(/\bsteohan\b/g, 'stephen')
    .replace(/\bscho+ol\b|\bscool\b/g, 'school')
    .replace(/\b(?:secondry|scondary)\b/g, 'secondary')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSearchEntry(school) {
  if (!school || typeof school !== 'object') {
    return { normName: '', compactName: '', expandedHaystack: '', areaNorm: '' };
  }
  const cached = searchIndexCache.get(school);
  if (cached) return cached;

  const normName = normalizeSchoolText(school.name || '');
  const areaNorm = normalizeSchoolText(school.area || '');
  const boardNorm = normalizeSchoolText(school.board || '');
  let expanded = `${normName} ${areaNorm} ${boardNorm}`.trim();

  for (const [rx, expansion] of ABBREVIATION_RULES) {
    if (rx.test(expanded)) {
      expanded += ` ${expansion}`;
    }
    rx.lastIndex = 0;
  }

  const compactName = normName.replace(/\s+/g, '');
  const entry = {
    normName,
    compactName,
    expandedHaystack: expanded,
    expandedWords: expanded.split(' '),
  };
  searchIndexCache.set(school, entry);
  return entry;
}

/**
 * Matches a school against tokenized user query and assigns relevance tier:
 * -1 = no match, 0 = name starts with query, 1 = whole-word match in name, 2 = substring/expansion match.
 */
export function scoreSchoolMatch(school, rawQuery = '') {
  const normQ = normalizeSchoolText(rawQuery);
  if (!normQ) return 0;

  const entry = buildSearchEntry(school);
  const tokens = normQ.split(' ').filter(Boolean);
  const compactQ = normQ.replace(/\s+/g, '');

  const allTokensMatch = tokens.every(
    (t) => entry.expandedHaystack.includes(t) || (compactQ.length >= 2 && entry.compactName.includes(compactQ))
  );
  if (!allTokensMatch) return -1;

  if (entry.normName.startsWith(normQ) || entry.compactName.startsWith(compactQ)) {
    return 0;
  }

  // Prefer true standalone word hits (so "DAV" ranks D.A.V./DAV above "Madhav"/"Yadav")
  const nameWords = entry.normName.split(' ');
  const allWordsStartToken = tokens.every((t) => nameWords.some((w) => w.startsWith(t)));
  if (allWordsStartToken) {
    return 1;
  }

  return 2;
}

export function filterAndRankSchools(schools = [], { query = '', area = 'All Areas', board = 'All' } = {}) {
  const trimmedQ = query.trim();
  const scored = [];

  for (const s of schools) {
    if (area && area !== 'All Areas' && s.area !== area) {
      continue;
    }

    if (board && board !== 'All') {
      if (board === 'Government' && s.board !== 'Government School') continue;
      if (board === 'Matriculation' && s.board !== 'Matriculation') continue;
      if (board === 'State Board' && s.board !== 'State Board') continue;
      if (board === 'CBSE' && !['CBSE', 'ICSE', 'IB / ICSE', 'IGCSE'].includes(s.board)) continue;
      if (board === 'Anglo-Indian' && s.board !== 'Anglo-Indian') continue;
    }

    const score = scoreSchoolMatch(s, trimmedQ);
    if (score >= 0) {
      scored.push({ school: s, score });
    }
  }

  if (trimmedQ && scored.length > 1) {
    scored.sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      return a.school.name.localeCompare(b.school.name);
    });
  }

  return scored.map((item) => item.school);
}
