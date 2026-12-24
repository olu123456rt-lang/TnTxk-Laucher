export interface AppVersionHistoryEntry {
  version: string;
  releasedAt: string;
  notes: string[];
}

export interface AppVersionInfo {
  version: string;
  releasedAt: string;
  title: string;
  summary: string;
  highlights: string[];
  history?: AppVersionHistoryEntry[];
}

export const CURRENT_APP_VERSION = '2.3.17';
export const INSTALLED_VERSION_STORAGE_KEY = 'tntxk_installed_version';
export const JUST_UPDATED_STORAGE_KEY = 'tntxk_just_updated_to';

/**
 * Returns true if version `a` is strictly newer than version `b` (semver-style x.y.z).
 */
export function isNewerVersion(latest: string, current: string): boolean {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((part) => {
        const n = parseInt(part, 10);
        return Number.isFinite(n) ? n : 0;
      });

  const lParts = parse(latest);
  const cParts = parse(current);
  const maxLen = Math.max(lParts.length, cParts.length);

  for (let i = 0; i < maxLen; i += 1) {
    const lv = lParts[i] ?? 0;
    const cv = cParts[i] ?? 0;
    if (lv > cv) return true;
    if (lv < cv) return false;
  }
  return false;
}
