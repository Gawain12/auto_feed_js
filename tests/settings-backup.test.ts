import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, SettingsService, AppSettings } from '../src/services/SettingsService';
import { applySettingsBackup, serializeSettingsBackup, settingsBackupFilename } from '../src/services/settingsBackup';
import { DEFAULT_QUICK_SEARCH_TEMPLATES, isSafeQuickSearchLine } from '../src/common/quickSearch';

const defaults = () => SettingsService.migrate({ ...DEFAULT_SETTINGS });
const custom = (): AppSettings => SettingsService.migrate({
    ...DEFAULT_SETTINGS,
    ptpImgApiKey: 'key',
    doubanCookie: 'dbcl2=x',
    enabledSites: ['PTer', 'HDSky'],
    favoriteSites: ['HDSky'],
    siteOrder: ['HDSky', 'PTer'],
    remoteServer: { qbittorrent: { nas: { url: 'http://nas:8080/', username: 'u', password: 'p', path: { default: '/d' } } } },
    toastOpacity: 0.5
});

test('an exported backup restores every option', () => {
    const result = applySettingsBackup(serializeSettingsBackup(custom(), '5.2.3'), defaults());
    assert.deepEqual(SettingsService.migrate(result!.settings), custom());
    assert.equal(result!.skippedLines, 0);
    assert.equal(settingsBackupFilename(new Date(2026, 0, 5)), 'auto-feed-settings-20260105.json');
});

test('built-in quick search lines all survive a backup', () => {
    assert.deepEqual(DEFAULT_QUICK_SEARCH_TEMPLATES.filter((line) => !isSafeQuickSearchLine(line)), []);
});

test('copied userscript storage can be imported too', () => {
    const stored = JSON.stringify(custom());
    for (const text of [stored, JSON.stringify({ auto_feed_settings: stored }), JSON.stringify({ data: { auto_feed_settings: stored } })]) {
        assert.deepEqual(SettingsService.migrate(applySettingsBackup(text, defaults())!.settings), custom());
    }
});

test('unrelated or damaged files are rejected', () => {
    for (const text of ['', 'not json', '[]', '{}', '{"qbittorrent":{}}', '{"app":"auto-feed"}']) {
        assert.equal(applySettingsBackup(text, defaults()), null, text);
    }
});

test('bad values keep the current option and unsafe links are dropped', () => {
    const result = applySettingsBackup(JSON.stringify({
        enabledSites: 'PTer',
        toastOpacity: 'x',
        chdBaseUrl: 'javascript:alert(1)',
        remoteServer: { qbittorrent: { a: { url: 'javascript:alert(1)' } } },
        quickSearchList: ['PTP|https://passthepopcorn.me/?s={imdbid}', '<a href="javascript:alert(1)">x</a>'],
        unknown: 1,
        schemaVersion: 3
    }), custom())!;
    assert.equal(result.skippedLines, 1);
    assert.deepEqual(result.settings, { ...custom(), quickSearchList: ['PTP|https://passthepopcorn.me/?s={imdbid}'] });
});

test('a file without a site list does not enable or favorite any site', () => {
    const current = { ...defaults(), enabledSites: [], favoriteSites: [] };
    const result = applySettingsBackup('{"enabledSites":null,"quickSearchList":["X|https://example.org"]}', current);
    const after = SettingsService.migrate(result!.settings);
    assert.deepEqual(after.enabledSites, []);
    assert.deepEqual(after.favoriteSites, []);
    assert.deepEqual(after.quickSearchList, ['X|https://example.org']);
});

test('custom quick search lines survive a backup, unsafe ones do not', () => {
    const lines = ["O'Brien|https://example.org/?s={title}", '# Off|https://example.org/'];
    assert.deepEqual(lines.filter((line) => !isSafeQuickSearchLine(line)), []);
    for (const line of ['X|javascript:alert(1)', '<img src=x>|https://example.org/', 'X|https://example.org/" onclick="x'])
        assert.equal(isSafeQuickSearchLine(line), false, line);
});
