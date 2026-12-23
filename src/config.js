export const PER_PAGE = 48;
export const MORE = 8;
export const RELATED = 12;

export const CATEGORIES = [
  'AI', 'Amateur', 'Anal', 'Arab', 'Asian', 'ASMR', 'Ass', 'BBW', 'Big Ass', 'Big Cock',
  'Big Tits', 'Black', 'Blonde', 'Blowjob', 'Brunette', 'Cam', 'Creampie', 'Ebony',
  'Latina', 'Lesbian', 'Lingerie', 'MILF', 'POV', 'Retro'
];

// Uploads whose title or tags contain any of these words are refused.
export const BLOCKED_TERMS = [
  'teen', 'teens', 'schoolgirl', 'schoolboy', 'school girl', 'underage', 'minor', 'child',
  'kid', 'jailbait', 'loli', 'preteen', 'rape', 'forced', 'revenge', 'hidden cam',
  'spycam', 'spy cam', 'leaked', 'non consent', 'deepfake'
];

// Regional feed rules. "only": tagged videos outside this list are hidden.
// "minor": shown, but mixed in at roughly 1 in every MINOR_EVERY videos.
// Videos with none of the regional tags are shown everywhere.
export const MINOR_EVERY = 8;
export const APPLY_REGION_TO_CATEGORY_PAGES = false;
export const REGION_TAGS = ['black', 'ebony', 'white', 'asian', 'latina'];
export const REGIONS = {
  africaCaribbean: { only: ['black', 'ebony'] },
  europeAsia: { only: ['white', 'asian', 'latina'] },
  americas: { only: ['white', 'asian', 'latina'], minor: ['black', 'ebony'] }
};

const list = s => new Set(s.split(' '));
export const COUNTRIES = {
  africaCaribbean: list('DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW AG AI AW BB BL BQ BS CU CW DM DO GD GP HT JM KN KY LC MF MQ MS PR SX TC TT VC VG VI'),
  europeAsia: list('AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA AF AM AZ BH BD BT BN KH CN GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE'),
  americas: list('US CA MX BZ CR SV GT HN NI PA AR BO BR CL CO EC FK GF GY PY PE SR UY VE')
};

export const SUBHEADER = [['join', 'Join'], ['live', 'Live'], ['dating', 'Dating'], ['girlfriend', 'Girlfriend']];
export const MENU = [
  ['bestVideos', 'Best Videos'], ['channels', 'Channels'], ['stars', 'Stars'], ['redVideos', 'RED videos'],
  ['liveCams', 'Live Cams'], ['menuDating', 'Dating'], ['menuGirlfriend', 'Girlfriend'], ['profiles', 'Profiles'],
  ['games', 'Games'], ['liveVideos', 'Live videos'], ['mySubs', 'My subs'], ['history', 'History']
];
export const FOOTER = [
  ['makeMoney', 'Make money with Xid'], ['terms', 'Terms of service'], ['privacy', 'Privacy policy'],
  ['cookies', 'Cookie preferences'], ['uploadVideos', 'Upload your videos'], ['advertising', 'Advertising'],
  ['rss', 'RSS'], ['deletes', 'Deletes'], ['privacyNotice', 'Privacy notice'], ['premium', 'Premium'], ['more', 'More']
];
export const LINK_GROUPS = [
  ['Subheader', SUBHEADER], ['Menu', MENU], ['Footer', FOOTER], ['Video page', [['download', 'Download button']]]
];
