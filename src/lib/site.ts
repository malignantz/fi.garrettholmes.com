// The site's name and links, kept in one place (decision D5: the name may change).
export { ENGINE_VERSION, RULE_VERSION } from '../engine/VERSION';
export { PLAN_VERSION } from '../engine/plan';

export const SITE_NAME = 'Base & Bonus';
export const SITE_TAGLINE = 'A free retirement withdrawal calculator: spending that flexes with markets, above a floor you choose.';
export const SITE_DESCRIPTION =
  'How much could you spend this year? A free, no-login calculator: spending is worked out again each year and flexes with markets above a floor you choose, tested on past markets. Nothing you type leaves your device.';
export const SITE_URL = 'https://fi.garrettholmes.com';
export const REPO_URL = 'https://github.com/malignantz/fi.garrettholmes.com';
export const CHANGELOG_URL = `${REPO_URL}/blob/main/CHANGELOG.md`;
/** Prefix of every localStorage key this site writes. */
export const STORAGE_PREFIX = 'bb.v1.';
