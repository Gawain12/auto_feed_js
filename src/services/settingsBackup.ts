import { AppSettings, DEFAULT_SETTINGS } from './SettingsService';
import { isSafeQuickSearchLine } from '../common/quickSearch';

const BACKUP_APP = 'auto-feed';
const STORAGE_KEY = 'auto_feed_settings';

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

export function serializeSettingsBackup(settings: AppSettings, version: string, now = new Date()): string {
    return JSON.stringify({ app: BACKUP_APP, version, exportedAt: now.toISOString(), settings }, null, 2);
}

export function settingsBackupFilename(now = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `auto-feed-settings-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.json`;
}

/** Accepts an exported file, a bare settings object, or a copy of the userscript manager's storage. */
function findSettings(value: unknown, depth = 0): Record<string, unknown> | null {
    if (depth > 5) return null;
    if (typeof value === 'string') {
        try {
            return findSettings(JSON.parse(value), depth + 1);
        } catch {
            return null;
        }
    }
    if (!isRecord(value)) return null;
    if (STORAGE_KEY in value) return findSettings(value[STORAGE_KEY], depth + 1);
    if (isRecord(value.data) && STORAGE_KEY in value.data) return findSettings(value.data, depth + 1);
    if (value.app === BACKUP_APP) return isRecord(value.settings) ? value.settings : null;
    return 'enabledSites' in value || 'quickSearchList' in value ? value : null;
}

function isValidRemoteServer(value: unknown): boolean {
    if (value === null) return true;
    if (!isRecord(value)) return false;
    return ['qbittorrent', 'transmission', 'deluge'].every((client) => {
        if (value[client] === undefined) return true;
        const servers = value[client];
        return isRecord(servers) && Object.values(servers).every((s) =>
            isRecord(s) && typeof s.url === 'string' && /^https?:\/\//i.test(s.url) && (s.path === undefined || isRecord(s.path))
        );
    });
}

function isValidOption(key: keyof AppSettings, value: unknown): boolean {
    if (key === 'remoteServer') return isValidRemoteServer(value);
    if (key === 'showSearchOnList') return isRecord(value);
    if (key === 'uiLanguage') return value === 'zh' || value === 'en';
    if (key === 'chdBaseUrl' || key === 'tlBaseUrl') return typeof value === 'string' && /^https:\/\//i.test(value);
    const sample = DEFAULT_SETTINGS[key];
    if (Array.isArray(sample)) return isStringList(value);
    if (typeof sample === 'number') return typeof value === 'number' && Number.isFinite(value);
    return typeof value === typeof sample;
}

/**
 * Merge a backup into the current settings. Options missing from the file, or with a value of the
 * wrong kind, keep their current value. Returns null when the text is not an Auto-Feed backup.
 */
export function applySettingsBackup(text: string, current: AppSettings): { settings: AppSettings; skippedLines: number } | null {
    const found = findSettings(text);
    if (!found) return null;
    const next = { ...current } as unknown as Record<string, unknown>;
    let applied = 0;
    let skippedLines = 0;
    (Object.keys(DEFAULT_SETTINGS) as Array<keyof AppSettings>).forEach((key) => {
        if (key === 'schemaVersion' || !(key in found) || !isValidOption(key, found[key])) return;
        let value = found[key];
        if (key === 'quickSearchList' || key === 'quickSearchPresets') {
            const lines = value as string[];
            const safe = lines.filter((line) => !line.trim() || isSafeQuickSearchLine(line));
            skippedLines += lines.length - safe.length;
            value = safe;
        }
        next[key] = value;
        applied += 1;
    });
    if (!applied) return null;
    // Older files still need the one-time migrations that ran after they were written. The first one
    // enables sites, so it must not touch the current list when the file has none.
    const version = typeof found.schemaVersion === 'number' ? found.schemaVersion : 1;
    next.schemaVersion = isStringList(found.enabledSites) ? version : Math.max(2, version);
    return { settings: next as unknown as AppSettings, skippedLines };
}
