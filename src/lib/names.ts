export const APP_NAME = '또르';
export const APP_NAME_EN = 'Toru';

/** The app is Korean-first; browsers with an English locale also have an English display title. */
export function appDisplayName(locale?: string) {
  return /^en(?:[-_]|$)/i.test(locale ?? '') ? APP_NAME_EN : APP_NAME;
}
