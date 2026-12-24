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

export const SUBHEADER = [['join', 'Join'], ['live', 'Live'], ['dating', 'Dating'], ['girlfriend', 'Girlfriend']];
export const MENU = [
  ['bestVideos', 'Best Videos'], ['channels', 'Channels'], ['stars', 'Stars'], ['redVideos', 'RED videos'],
  ['liveCams', 'Live Cams'], ['menuDating', 'Dating'], ['menuGirlfriend', 'Girlfriend'], ['profiles', 'Profiles'],
  ['games', 'Games'], ['liveVideos', 'Live videos'], ['mySubs', 'My subs'], ['history', 'History']
];
export const FOOTER = [
  ['makeMoney', 'Make money with xxtapes'], ['terms', 'Terms and conditions', '/terms'], ['privacy', 'Privacy policy', '/privacy-policy'],
  ['cookies', 'Cookie preferences'], ['uploadVideos', 'Upload your videos'], ['advertising', 'Advertising'],
  ['rss', 'RSS'], ['deletes', 'Deletes'], ['privacyNotice', 'Privacy notice', '/privacy-notice'], ['premium', 'Premium'], ['more', 'More']
];
export const LINK_GROUPS = [
  ['Subheader', SUBHEADER], ['Menu', MENU], ['Footer', FOOTER.filter(entry => !entry[2])], ['Video page', [['download', 'Download button']]]
];
