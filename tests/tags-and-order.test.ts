import test from 'node:test';
import assert from 'node:assert/strict';
import { NEXUS_SITE_TAGS } from '../src/config/nexus_tags';
import { detectReleaseTags, pickTagCheckboxes } from '../src/common/rules/tags';
import { getMetaLabels } from '../src/common/rules/labels';
import { moveSite, sortBySiteOrder } from '../src/common/rules/siteOrder';
import { SiteCatalogService } from '../src/services/SiteCatalogService';
import { SettingsService } from '../src/services/SettingsService';
import { LEGACY_PATH, loadLegacyTagger } from './legacy/loadLegacy';
import { TorrentMeta } from '../src/types/TorrentMeta';

const meta = (over: Partial<TorrentMeta> = {}): TorrentMeta => ({
    title: 'Movie.2024.1080p.BluRay.x264-GRP', description: '', images: [], sourceSite: 'PTP', sourceUrl: '',
    type: '电影', mediumSel: 'Encode', standardSel: '1080p', ...over
} as TorrentMeta);

const pick = (m: TorrentMeta, labels: Record<number, string>, site?: string) => {
    const boxes = Object.entries(labels).map(([value, text]) => ({ name: 'tags[4][]', value, text }));
    return pickTagCheckboxes(boxes, detectReleaseTags(m), site ? NEXUS_SITE_TAGS[site] : undefined).map((i) => Number(boxes[i].value));
};
const CITY = { 1: '禁转', 2: '首发', 4: 'DIY', 5: '国语', 6: '中字', 7: 'HDR', 8: '分集', 9: '完结', 11: '1080P', 12: '4K', 13: '粤语', 16: '官种' };
const blank = (labels: Record<number, string>) => Object.fromEntries(Object.keys(labels).map((k) => [k, '']));

test('13City gets its resolution, episode and season tags, with or without readable labels', () => {
    const season = meta({ type: '剧集', title: 'Show.S01.2024.1080p.WEB-DL.H.264-GRP', smallDescr: '国语中字', mediumSel: 'WEB-DL' });
    const episode = meta({ type: '剧集', title: 'Show.S01E02.2024.2160p.WEB-DL.H.265-GRP', standardSel: '4K', mediumSel: 'WEB-DL' });
    for (const labels of [CITY, blank(CITY)]) {
        assert.deepEqual(pick(meta(), labels, '13City'), [11]);
        assert.deepEqual(pick(season, labels, '13City'), [5, 6, 9, 11]);
        assert.deepEqual(pick(episode, labels, '13City'), [8, 12]);
    }
});

test('a renumbered site never gets a wrong tag', () => {
    assert.deepEqual(pick(meta(), { 11: '禁转', 12: '粤语' }, '13City'), []);
    assert.deepEqual(pick(meta(), { 11: '粤语', 40: '1080p' }, '13City'), [40]);
    // Unlisted sites only use the stock numbers when there is no label to read.
    assert.deepEqual(pick(meta({ smallDescr: '国语' }), { 5: '限转', 11: '' }), []);
    assert.deepEqual(pick(meta({ smallDescr: '国语' }), { 5: '' }), [5]);
    assert.deepEqual(pick(meta({ type: '剧集', title: 'Show.S01.1080p-GRP' }), { 9: '未完结', 10: '已完结' }), [10]);
});

test('whole seasons are told apart from episodes', () => {
    const complete = (over: Partial<TorrentMeta>) => getMetaLabels(meta(over)).complete;
    assert.equal(complete({ title: 'Show.S01.1080p-GRP' }), true);
    assert.equal(complete({ title: 'Show.2024.1080p-GRP', type: '剧集', smallDescr: '全12集' }), true);
    assert.equal(complete({ title: 'Show.S01E03.1080p.BluRay-GRP', type: '剧集', mediumSel: 'Blu-ray', smallDescr: '全12集' }), false);
    assert.equal(complete({ title: 'Movie.2024.DTS5.1-GRP' }), false);
});

test('every tag table belongs to a registered site', () => {
    const names = new Set(SiteCatalogService.getAllSiteNames());
    assert.deepEqual(Object.keys(NEXUS_SITE_TAGS).filter((name) => !names.has(name)), []);
});

const legacyTagger = loadLegacyTagger();
test('tags match the original script on every ported site', { skip: legacyTagger ? false : `missing ${LEGACY_PATH}` }, () => {
    const metas = [
        meta(),
        meta({ title: 'Movie.2024.2160p.UHD.BluRay.x265.HDR10-GRP', standardSel: '4K', smallDescr: '国语中字 特效字幕', fullMediaInfo: 'HDR10' }),
        meta({ type: '剧集', title: 'Show.S01.2024.1080p.WEB-DL-RLWEB', mediumSel: 'WEB-DL', sourceSel: '韩国' }),
        meta({ type: '剧集', title: 'Show S01E03 2024 1080p WEB-DL-GRP', mediumSel: 'WEB-DL', sourceSel: '大陆' }),
        meta({ type: '动漫', title: 'Anime.S01.1080p.BluRay.Remux-BeiTai', mediumSel: 'Remux', sourceSel: '日本' }),
        meta({ title: 'Movie.2024.BluRay.AVC-GRP', mediumSel: 'Blu-ray', description: 'DISC INFO mpls' })
    ];
    // SoulVoice is tagged elsewhere in the legacy script; HITPT falls through into another site's rules;
    // 下水道 uses one number for both DIY and HDR; iloli and PTLGS read the page instead of the release.
    const skipped = new Set(['SoulVoice', 'HITPT', '下水道', 'iloli', '影']);
    for (const [site, table] of Object.entries(NEXUS_SITE_TAGS)) {
        if (skipped.has(site)) continue;
        const name = ({ PTsbao: 'tags[1][]', UltraHD: 'tags[]', RS: 'tags[]', HaiDan: 'tag_list[]' } as Record<string, string>)[site] || 'tags[4][]';
        const boxes = Array.from({ length: 200 }, (_, value) => ({ name, value: String(value), text: '' }));
        for (const m of metas) {
            const old = legacyTagger!({
                site, labels: getMetaLabels(m), name: m.title, smallDescr: m.smallDescr || '', descr: m.description,
                type: m.type || '', medium: m.mediumSel || '', audio: '', standard: m.standardSel || '', source: m.sourceSel || ''
            });
            const now = pickTagCheckboxes(boxes, detectReleaseTags(m), table).map((i) => `${name}=${boxes[i].value}`);
            assert.deepEqual(now.sort(), old, `${site}: ${m.title}`);
        }
    }
});

test('the site order survives saving, new sites go last', () => {
    const sites = ['A', 'B', 'C', 'D'].map((name) => ({ name }));
    assert.deepEqual(sortBySiteOrder(sites, []).map((s) => s.name), ['A', 'B', 'C', 'D']);
    assert.deepEqual(sortBySiteOrder(sites, ['C', 'A']).map((s) => s.name), ['C', 'A', 'B', 'D']);
    assert.deepEqual(moveSite(['A', 'B', 'C', 'D'], 'A', 'C'), ['B', 'C', 'A', 'D']);
    assert.deepEqual(moveSite(['A', 'B', 'C', 'D'], 'D', 'B'), ['A', 'D', 'B', 'C']);
});

test('stored site order drops unknown names and duplicates', async () => {
    const current = await SettingsService.load();
    assert.deepEqual(current.siteOrder, []);
    assert.deepEqual(SettingsService.migrate({ ...current, siteOrder: ['TTG', 'Gone', 'pterclub', 'TTG'] }).siteOrder, ['TTG', 'PTer']);
    assert.deepEqual(SettingsService.migrate({ ...current, siteOrder: 'x' as unknown as string[] }).siteOrder, []);
});

test('a single episode is not tagged as a complete season', () => {
    const show = { type: '剧集', mediumSel: 'WEB-DL' };
    assert.deepEqual(pick(meta({ ...show, title: 'Show.S01.EP02.1080p.WEB-DL.H.264-GRP' }), CITY, '13City'), [8, 11]);
    assert.deepEqual(pick(meta({ ...show, title: 'Show.S01EP02.1080p.WEB-DL.H.264-GRP' }), CITY, '13City'), [8, 11]);
    assert.deepEqual(pick(meta({ ...show, title: 'Show.S01.1080p.WEB-DL.H.264-GRP', smallDescr: '第03集' }), CITY, '13City'), [8, 11]);
    assert.deepEqual(pick(meta({ ...show, title: 'Show.S01.1080p.WEB-DL.H.264-GRP', smallDescr: '第01-12集 全12集' }), CITY, '13City'), [9, 11]);
});

test('HDR10 uses its own checkbox and falls back to HDR', () => {
    const film = meta({ title: 'Film.2024.2160p.HDR10.WEB-DL.H.265-GRP', standardSel: '4K', mediumSel: 'WEB-DL' });
    assert.deepEqual(pick(film, { 7: 'HDR', 12: 'HDR10' }, '52MOVIE'), [12]);
    assert.deepEqual(pick(film, { 7: 'HDR' }, '13City'), [7]);
});
