import test from 'node:test';
import assert from 'node:assert/strict';
import { describeChanges, diffSettings, LegacySettingsForm, LegacySettingsImportService, planLegacyImport, undoImport } from '../src/services/LegacySettingsImportService';
import { LEGACY_DEFAULT_SEARCH_TEMPLATES, renderQuickSearchHtml } from '../src/common/quickSearch';
import { SettingsService } from '../src/services/SettingsService';
import { FALLBACK_TMDB_API_KEY } from '../src/services/SettingsService';

const form = (over: Partial<LegacySettingsForm> = {}): LegacySettingsForm => ({
    sites: [], commonSites: [], chdUrl: '', checks: {}, listSearch: {}, radios: {}, texts: {}, quickSearch: [], ...over
});

const on = (...names: string[]) => names.map((name) => ({ name, enabled: true }));
const off = (...names: string[]) => names.map((name) => ({ name, enabled: false }));

test('untouched legacy defaults never replace the new defaults', async () => {
    const current = await SettingsService.load();
    const { patch } = planLegacyImport(form({
        sites: on('MTV', 'PTP'),
        commonSites: [...on('TTG', 'CMCT', 'PTer'), ...off('PTP')],
        texts: { tmdb_key: FALLBACK_TMDB_API_KEY, ptp_img_key: '', imgbb_key: 'undefined' },
        quickSearch: LEGACY_DEFAULT_SEARCH_TEMPLATES.filter((l) => !l.includes('>UHD<'))
    }), current);
    assert.deepEqual(patch, {});
});

test('customized legacy settings are translated', async () => {
    const current = { ...(await SettingsService.load()), enabledSites: ['PTP', 'HDB', 'YemaPT'] };
    const { patch, skippedSites, skippedOptions } = planLegacyImport(form({
        sites: [{ name: 'avz', enabled: true }, { name: 'PTP', enabled: true }, { name: 'HDB', enabled: false }, { name: 'MTV', enabled: true }],
        commonSites: on('avz', 'PTP', 'HDB'),
        chdUrl: 'https://hb.chddiy.xyz/',
        checks: { anonymous: true, douban_jump: false, hdb_hide_douban: true, chd_use_backup_url: true },
        listSearch: { PTP: false, HDB: true },
        radios: { name_location: '0', imdb2db: '1', ptgen: '0', tldomain: '2' },
        texts: { ptp_img_key: 'K1', imgbb_key: 'K2' },
        quickSearch: ['Mine|https://x.org/{imdbid}', '<a href="javascript:alert(1)">bad</a>', 'x|javascript:alert(1)|https://x.org/', '<img src=x onerror=alert(1)>|https://x.org/', 'y|https://x.org/" onclick="alert(1)']
    }), current);
    // The legacy rows were dragged out of their sorted order; MTV does not exist here.
    assert.deepEqual(patch.siteOrder, ['AvistaZ', 'PTP', 'HDB']);
    // HDB was unticked; YemaPT is unknown to this form and keeps its state.
    assert.deepEqual(patch.enabledSites, ['AvistaZ', 'PTP', 'YemaPT']);
    // A favorite whose site was unticked must not turn it back on.
    assert.deepEqual(patch.favoriteSites, ['AvistaZ', 'PTP']);
    assert.deepEqual(skippedOptions.map((o) => o[1]), ['PTGen source 豆影']);
    assert.deepEqual(skippedSites, ['MTV']);
    assert.deepEqual(patch.quickSearchList, ['Mine|https://x.org/{imdbid}']);
    assert.deepEqual(patch.showSearchOnList, { PTP: false, HDB: true, HDT: current.showSearchOnList.HDT });
    assert.equal(patch.defaultAnonymous, true);
    assert.equal(patch.showQuickSearchOnDouban, false);
    assert.equal(patch.ptpNameLocation, 0);
    assert.equal(patch.imdbToDoubanMethod, 1);
    assert.equal('ptgenApi' in patch, false);
    assert.equal(patch.tlBaseUrl, 'https://www.torrentleech.cc/');
    assert.equal(patch.chdBaseUrl, 'https://hb.chddiy.xyz/');
    assert.equal(patch.ptpImgApiKey, 'K1');
    assert.equal(patch.imgbbApiKey, 'K2');
});

test('the import is only offered on the legacy settings page', () => {
    assert.equal(LegacySettingsImportService.isLegacySettingsUrl('https://pterclub.net/usercp.php?action=personal#setting'), true);
    assert.equal(LegacySettingsImportService.isLegacySettingsUrl('https://pterclub.net/usercp.php?action=personal'), false);
    assert.equal(LegacySettingsImportService.isLegacySettingsUrl('https://pterclub.net/details.php?id=1#setting'), false);
});

test('cleared selections and reordered searches count as choices', async () => {
    const current = await SettingsService.load();
    const reordered = LEGACY_DEFAULT_SEARCH_TEMPLATES.slice().reverse();
    const { patch } = planLegacyImport(form({ sites: off('PTP', 'HDB'), quickSearch: reordered }), current);
    assert.equal(patch.enabledSites!.includes('PTP'), false);
    assert.deepEqual(patch.quickSearchList, reordered);
    const xthorFirst = ['<a href="https://xthor.tk/browse.php?sch={search_name}" target="_blank">xTHOR</a>', ...LEGACY_DEFAULT_SEARCH_TEMPLATES];
    assert.deepEqual(planLegacyImport(form({ quickSearch: xthorFirst }), current).patch.quickSearchList, xthorFirst);
    assert.deepEqual(planLegacyImport(form({ commonSites: off('TTG', 'PTP') }), current).patch.favoriteSites, []);
    const spoofed = form({ checks: { chd_use_backup_url: true }, chdUrl: 'https://evil.org/#.chddiy.xyz/' });
    assert.equal(planLegacyImport(spoofed, current).patch.chdBaseUrl, 'https://chddiy.xyz/');
});

test('undo restores everything the import changed, but not later edits', async () => {
    const before = SettingsService.migrate({ ...(await SettingsService.load()), enabledSites: ['PTP', 'PTer'], favoriteSites: ['PTer'], ptpImgApiKey: 'OLD' });
    const { patch } = planLegacyImport(form({ sites: [...on('PTP'), ...off('PTer')], texts: { ptp_img_key: 'IMPORTED' } }), before);
    const after = SettingsService.migrate({ ...before, ...patch });
    // Dropping PTer also drops it from the favorites, although the patch never mentions them.
    assert.deepEqual(after.favoriteSites, []);
    const changes = diffSettings(before, after);
    assert.deepEqual(SettingsService.migrate(undoImport(after, changes)), before);
    const edited = undoImport({ ...after, ptpImgApiKey: 'EDITED' }, changes);
    assert.equal(edited.ptpImgApiKey, 'EDITED');
    assert.deepEqual(edited.favoriteSites, ['PTer']);

    const start = SettingsService.migrate({ ...before, enabledSites: ['PTP'], favoriteSites: [] });
    const withHdb = SettingsService.migrate({ ...start, enabledSites: ['PTP', 'HDB'] });
    const undone = SettingsService.migrate(undoImport({ ...withHdb, favoriteSites: ['HDB'] }, diffSettings(start, withHdb)));
    assert.deepEqual(undone.favoriteSites, ['HDB']);
    assert.equal(describeChanges(changes, (_zh, en) => en).join('\n').includes('IMPORTED'), false);
});

test('quick-search lines cannot add markup to tracker pages', () => {
    const html = renderQuickSearchHtml({ title: 'X', imdbId: 'tt1' }, [
        'href="https://example.org/<b>marker</b>"',
        '<img src=x onerror=alert(1)>|https://x.org/" onclick="alert(1)',
        '<a href="https://ok.org/?a=1&b={imdbid}" target="_blank">OK</a>'
    ]);
    assert.doesNotMatch(html, /<b>|<img|" onclick/);
    assert.match(html, /<a href="https:\/\/ok\.org\/\?a=1&b=tt1" target="_blank">OK<\/a>/);
});
