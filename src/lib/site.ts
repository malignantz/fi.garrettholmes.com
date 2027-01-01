// The site's name and links, kept in one place (decision D5: the name may change).
export { ENGINE_VERSION, RULE_VERSION } from '../engine/VERSION';
export { PLAN_VERSION } from '../engine/plan';

export const SITE_NAME = 'Withdrawal Calculator';
export const SITE_TAGLINE = 'A free retirement withdrawal calculator: pick a strategy and see how it would have done in the past.';
export const SITE_DESCRIPTION =
  'How much could you spend this year? Pick a withdrawal strategy and see how it would have paid in every past start year. Free, no login, and nothing you type leaves your device.';
export const SITE_URL = 'https://fi.garrettholmes.com';
export const REPO_URL = 'https://github.com/malignantz/fi.garrettholmes.com';
export const CHANGELOG_URL = `${REPO_URL}/blob/main/CHANGELOG.md`;
/** Prefix of every localStorage key this site writes. */
export const STORAGE_PREFIX = 'bb.v1.';
