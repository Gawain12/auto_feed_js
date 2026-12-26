import test from 'node:test';
import assert from 'node:assert/strict';
import { TorrentMeta } from '../src/types/TorrentMeta';
import { getFullSizeImageUrl } from '../src/common/rules/media';
import { getMetaLabels } from '../src/common/rules/labels';
import { getRegionFromInfo } from '../src/common/rules/helpers';
import { buildNexusContent } from '../src/common/rules/nexusDescr';
import { normalizeMeta } from '../src/common/rules/normalize';
import { resolveNexusProfileValues } from '../src/common/rules/nexusProfile';
import { countAudioTracks, formatTitleForSite } from '../src/common/rules/siteTitle';
import { getReleaseTeam, withThanks } from '../src/common/rules/teams';
import { buildCmctTitle } from '../src/trackers/nexus/CMCT';
import { NEXUS_FILL_PROFILES } from '../src/config/nexus_profiles';

const meta = (patch: Partial<TorrentMeta> = {}): TorrentMeta => ({
    title: 'Movie 2024 1080p WEB-DL DDP5.1 H.264-GRP',
    description: '',
    sourceSite: 'PTP',
    sourceUrl: 'https://passthepopcorn.me/torrents.php?id=1',
    images: [],
    ...patch
});
const mi = (name: string, id: string, audio = 1) =>
    `General\nUnique ID : ${id} (0x1)\nComplete name : ${name}\nFormat : Matroska\n\nVideo\nID : 1\nFormat : AVC\n\n` +
    (audio === 1 ? 'Audio\nID : 2\nFormat : AAC\n' : Array.from({ length: audio }, (_, i) => `Audio #${i + 1}\nID : ${i + 2}\nFormat : AAC\n`).join('\n'));
const quote = (text: string) => `[quote]${text}[/quote]`;
const shot = '[img]https://img1.pixhost.to/images/1/a.png[/img]';
const intro = '[img]https://img.example/poster.jpg[/img]\n◎片名 Movie\n◎简介 text';

test('the internal group is read from the release suffix only', () => {
    assert.equal(getReleaseTeam('Movie 2024 1080p WEB-DL H.264-HDSWEB'), 'HDSky');
    assert.equal(getReleaseTeam('Movie 2024 1080p Blu-ray AVC DTS-HD MA 5.1-Abc@CHDBits'), 'CHDBits');
    assert.equal(getReleaseTeam('Spider-Man Next Chapter 2024 1080p WEB-DL H.264-GRP'), '');
    assert.equal(getReleaseTeam('Movie 2024 1080p BluRay x264-HDSpace'), '');
});

test('the credit is added once and replaces older credits', () => {
    const title = 'Movie 2024 1080p WEB-DL H.264-HDSWEB';
    const once = withThanks('text', title);
    assert.equal(once, '[quote][b][color=blue]HDSky官组作品，感谢原制作者发布。[/color][/b][/quote]\n\ntext');
    assert.equal(withThanks(once, title), once);
    assert.equal(withThanks('[quote][b][color=blue]转自HDSky，感谢原制作者发布。[/color][/b][/quote]\ntext', title), once);
    assert.equal(withThanks('text', 'Movie 2024-GRP'), 'text');
});

test('MediaInfo moves to its own box and leaves the description', () => {
    const info = mi('Movie.mkv', '111');
    const source = meta({ description: `${intro}\n\n${quote(info)}\n\n[quote]My notes[/quote]\n${shot}`, fullMediaInfo: info });
    const boxed = buildNexusContent(source, 'QingWa', { mediaInfo: true, screenshots: false });
    assert.equal(boxed.mediaInfo, info.trim());
    assert.doesNotMatch(boxed.description, /Unique ID/);
    assert.match(boxed.description, /◎片名 Movie[\s\S]*My notes[\s\S]*pixhost/);
    assert.equal(boxed.poster, 'https://img.example/poster.jpg');
    const plain = buildNexusContent(source, 'QingWa', { mediaInfo: false, screenshots: false });
    assert.match(plain.description, /Unique ID/);
});

test('MediaInfo of a different file stays, a summary of the same file does not', () => {
    const full = mi('Movie.mkv', '111', 3);
    const summary = 'General\nUnique ID : 111 (0x1)\nFormat : Matroska';
    const other = mi('Extra.mkv', '222');
    const { description } = buildNexusContent(
        meta({ description: `${intro}\n${quote(summary)}\n${quote(other)}`, fullMediaInfo: full }), 'QingWa', { mediaInfo: true, screenshots: false });
    assert.doesNotMatch(description, /ID : 111/);
    assert.match(description, /ID : 222/);
});

test('a DVD keeps the MediaInfo of both VOB and IFO', () => {
    const { mediaInfo, description } = buildNexusContent(
        meta({ description: `${intro}\n${quote(mi('VTS_01_1.VOB', '1'))}\n${quote(mi('VTS_01_0.IFO', '2'))}` }), 'QingWa', { mediaInfo: true, screenshots: false });
    assert.match(mediaInfo, /\.VOB[\s\S]*\.IFO/);
    assert.doesNotMatch(description, /VTS_/);
});

test('sites with their own description format', () => {
    const info = mi('Movie.mkv', '111');
    const source = meta({ description: `${intro}\n\n${quote(info)}\n${shot}`, fullMediaInfo: info, doubanUrl: 'https://movie.douban.com/subject/1/' });
    const build = (site: string, mediaInfo = true) => buildNexusContent(source, site, { mediaInfo, screenshots: true }).description;
    assert.match(build('NexusHD', false), /\[Mediainfo\]General[\s\S]*\[\/Mediainfo\]/);
    assert.doesNotMatch(build('影'), /\[img\]/);
    assert.doesNotMatch(build('HDDolby'), /pixhost/);
    assert.match(build('HDDolby'), /poster\.jpg/);
    assert.equal(build('PTLGS'), '');
    assert.match(buildNexusContent({ ...source, doubanUrl: undefined }, 'PTLGS', { mediaInfo: true, screenshots: true }).description, /◎片名/);
});

test('audio tracks are counted in MediaInfo and BDInfo', () => {
    assert.equal(countAudioTracks(mi('a.mkv', '1')), 0);
    assert.equal(countAudioTracks(mi('a.mkv', '1', 3)), 3);
    assert.equal(countAudioTracks('AUDIO:\n\nCodec   Language\n-----   --------\nDTS-HD Master Audio  English\nDolby Digital Audio  Chinese\n\nSUBTITLES:\n\nCodec'), 2);
    assert.equal(countAudioTracks('Video: AVC\nAudio: English / DTS-HD MA\nAudio: Chinese / AC3\nSubtitle: x'), 2);
});

test('release names follow the target site', () => {
    const at = (site: string, title: string, patch: Partial<TorrentMeta> = {}) => normalizeMeta(meta({ title, type: '电影', ...patch }), site).title;
    const name = 'Movie 2024 1080p WEB-DL DDP5.1 H.264-GRP';
    assert.equal(at('MTeam', name, { description: quote(mi('a.mkv', '1')) }), name);
    assert.equal(at('MTeam', name.replace('DDP', 'DD+'), { description: quote(mi('a.mkv', '1', 2)) }), 'Movie 2024 1080p WEB-DL DDP 5.1 2Audio H.264-GRP');
    assert.equal(at('HDHome', name, { description: quote(mi('a.mkv', '1')) }), name);
    assert.match(at('HDB', name, { description: quote(mi('a.mkv', '1')) }), /DD\+5\.1/);
    assert.equal(at('NanYang', name), 'Movie.2024.1080p.WEB-DL.DDP5.1.H.264-GRP');
    assert.equal(at('PuTao', name, { description: '◎译　　名　电影/Film\n◎片　　名　Movie' }), `[电影] ${name}`);
    assert.equal(at('Panda', 'Movie 2024 1080p BluRay DTS-HD MA5.1 x264-GRP'), 'Movie 2024 1080p BluRay DTS-HD MA 5.1 x264-GRP');
    assert.equal(at('BHD', 'Daddy 2024 1080p WEB-DL DD+5.1 H.264-GRP'), 'Daddy 2024 1080p WEB-DL DDP 5.1 H.264-GRP');
    assert.equal(at('BLU', 'Daddy 2024 1080p WEB-DL DDP5.1 H.264-GRP'), 'Daddy 2024 1080p WEB-DL DD+ 5.1 H.264-GRP');
    assert.equal(at('ACM', 'Movie 2024 1080p WEB-DL DDP 5.1 H.265-GRP'), 'Movie 2024 1080p WEB-DL DD+5.1 HEVC-GRP');
    assert.equal(formatTitleForSite(meta({ title: 'Movie 2024 1080p BluRay DTS 5.1 AVC REMUX-FraMeSToR', sourceSite: 'BHD' }), 'PTer'), 'Movie 2024 1080p BluRay REMUX AVC DTS 5.1-FraMeSToR');
});

test('a series keeps its year outside HDB, and the source page never gets target formatting', () => {
    const show = meta({ title: 'Show S01 2024 1080p WEB-DL DDP5.1 H.264-GRP', type: '剧集', description: quote(mi('a.mkv', '1')) });
    assert.match(normalizeMeta(show, 'HDHome').title, /2024/);
    assert.doesNotMatch(normalizeMeta(show, 'HDB').title, /2024/);
    assert.equal(normalizeMeta(show, 'NanYang', 'source').title, show.title);
});

test('screenshots become originals only where the target wants them', () => {
    const thumb = '[img]https://t12.pixhost.to/thumbs/1/2_a.png[/img]';
    assert.match(normalizeMeta(meta({ description: thumb }), 'CMCT').description, /img12\.pixhost\.to\/images\/1/);
    assert.match(normalizeMeta(meta({ description: thumb }), 'HDHome').description, /t12\.pixhost/);
    assert.equal(getFullSizeImageUrl('https://img4k.net/images/2020/smith.png'), 'https://img4k.net/images/2020/smith.png');
    assert.equal(getFullSizeImageUrl('https://img4k.net/images/2020/a.md.png'), 'https://img4k.net/images/2020/a.png');
});

test('tags and region from the source page are used', () => {
    assert.equal(getMetaLabels(meta({ sourceTags: { gy: true, zz: true } })).gy, true);
    assert.equal(getMetaLabels(meta()).gy, false);
    assert.equal(getRegionFromInfo('地区: 香港'), '香港');
    assert.equal(getRegionFromInfo('来源: 中国大陆'), '大陆');
    assert.equal(getRegionFromInfo('大小: 3.2 GB 类型: 电影'), '');
});

test('dropdown fallbacks and DIY detection', () => {
    const value = (site: string, field: string, patch: Partial<TorrentMeta>) =>
        resolveNexusProfileValues(meta({ type: '电影', mediumSel: 'WEB-DL', codecSel: 'H264', audioCodecSel: 'AC3', standardSel: '1080p', ...patch }), NEXUS_FILL_PROFILES[site])
            .find((a) => a.field === field)?.value;
    assert.equal(value('13City', 'type', { type: '有声小说' }), '409');
    assert.equal(value('SBPT', 'type', { type: '短剧' }), '402');
    assert.equal(value('GTK', 'codec', { codecSel: undefined }), '5');
    assert.equal(value('SBPT', 'medium', { mediumSel: 'DVD', title: 'Movie 2004 DVDRip x264-GRP' }), '7');
    const encode = { mediumSel: 'Encode', codecSel: 'X264' };
    for (const site of ['ALing', 'KuFei', 'PTsbao', '1PTBA', '麒麟']) {
        const plain = resolveNexusProfileValues(meta({ type: '电影', standardSel: '1080p', ...encode, title: 'Movie 2024 1080p BluRay x264-A' }), NEXUS_FILL_PROFILES[site]);
        const at = resolveNexusProfileValues(meta({ type: '电影', standardSel: '1080p', ...encode, title: 'Movie 2024 1080p BluRay x264-A@FRDS' }), NEXUS_FILL_PROFILES[site]);
        assert.deepEqual(at, plain, site);
    }
    assert.equal(value('PThome', 'medium', { mediumSel: 'Blu-ray', title: 'Movie 2024 Blu-ray AVC-A@B' }), '14');
});

test('MediaInfo of another file is never dropped, whatever its name', () => {
    const build = (body: string, full: string) =>
        buildNexusContent(meta({ description: `${intro}\n${quote(body)}`, fullMediaInfo: full }), 'QingWa', { mediaInfo: true, screenshots: false });
    assert.match(build(mi('Extra.mkv', '222'), mi('Movie.mkv', '111')).description, /ID : 222/);
    assert.match(build(mi('Movie.mkv', '222'), mi('Movie.mkv', '111')).description, /ID : 222/);
});

test('screenshots inside the MediaInfo quote stay in the description', () => {
    const { description, mediaInfo } = buildNexusContent(
        meta({ description: `${intro}\n${quote(`${mi('Movie.mkv', '111')}\n${shot}`)}` }), 'QingWa', { mediaInfo: true, screenshots: false });
    assert.match(description, /pixhost/);
    assert.doesNotMatch(description, /Unique ID/);
    assert.doesNotMatch(mediaInfo, /\[img\]/);
});

test('removing an old credit leaves the quotes around it alone', () => {
    const text = '[quote]Source: BluRay[/quote][quote]转自PTer，感谢原制作者发布。[/quote]intro';
    assert.equal(withThanks(text, 'Movie 2024-GRP'), '[quote]Source: BluRay[/quote]intro');
});

test('an HDB source page does not apply HDB formatting', () => {
    const title = 'Show S01 2024 1080p WEB-DL DDP5.1 H.264-GRP';
    const show = meta({ title, type: '剧集', description: quote(mi('a.mkv', '1')) });
    assert.equal(normalizeMeta(normalizeMeta(show, 'HDB', 'source'), 'HDHome').title, title);
});

test('the audio count goes after the whole DTS-HD name', () => {
    const { title } = normalizeMeta(meta({ title: 'Movie 2024 1080p BluRay DTS-HD 5.1 x264-GRP', type: '电影', description: quote(mi('a.mkv', '1', 2)) }), 'MTeam');
    assert.doesNotMatch(title, /DTS 2Audio/);
    assert.match(title, /DTS-HD 5\.1 2Audio x264/);
});

test('regions in the info row are not confused', () => {
    assert.equal(getRegionFromInfo('Basic Info: Japanese'), '日本');
    assert.equal(getRegionFromInfo('Region: Korean'), '韩国');
    assert.notEqual(getRegionFromInfo('Region: Thai'), '港台');
    assert.notEqual(getRegionFromInfo('类型: 欧美剧 制作组: HDChina'), '大陆');
});

test('MediaInfo without a shared identifier is kept rather than guessed away', () => {
    const { description } = buildNexusContent(
        meta({ description: `${intro}\n${quote('General\nUnique ID : 222 (0x2)\nFormat : MPEG-4')}`, fullMediaInfo: 'General\nComplete name : Movie.mkv\nFormat : Matroska' }),
        'QingWa', { mediaInfo: true, screenshots: false });
    assert.match(description, /ID : 222/);
});

test('PTLGS keeps screenshots its box did not take', () => {
    const source = meta({ description: `${intro}\n${quote(mi('Movie.mkv', '111'))}\n${shot}`, imdbUrl: 'https://www.imdb.com/title/tt1/' });
    assert.match(buildNexusContent(source, 'PTLGS', { mediaInfo: true, screenshots: false }).description, /pixhost/);
});

test('merging repeated credits keeps the notes before them', () => {
    const description = '[quote]Source: BluRay[/quote][quote]A官组作品[/quote]\n[quote]B官组作品[/quote]intro';
    const out = normalizeMeta(meta({ description }), 'HDHome').description;
    assert.match(out, /Source: BluRay[\s\S]*intro/);
    assert.doesNotMatch(out, /官组作品/);
});

test('language and subtitle fields do not decide the region', () => {
    assert.equal(getRegionFromInfo('地区: 日本 字幕: Chinese'), '日本');
    assert.equal(getRegionFromInfo('类型: 电影 字幕: Chinese 媒介: WEB-DL'), '');
});

test('dotted DTS-HD names keep their channels before the audio count', () => {
    const { title } = normalizeMeta(meta({ title: 'Movie 2024 1080p BluRay DTS-HD.MA.5.1 x264-GRP', type: '电影', description: quote(mi('a.mkv', '1', 2)) }), 'MTeam');
    assert.match(title, /DTS-HD.MA 5\.1 2Audio x264/);
});

test('CMCT titles use dots and keep the DDP spelling of the site', () => {
    assert.equal(buildCmctTitle('Show S01 2026 2160p WEB-DL H.265 DV DDP5.1 Atmos-GRP@ADWeb'), 'Show.S01.2026.2160p.WEB-DL.H.265.DV.DDP5.1.Atmos-GRP@ADWeb');
    assert.equal(buildCmctTitle('Movie 2026 1080p WEB-DL DDP 5.1 H.264-GRP'), 'Movie.2026.1080p.WEB-DL.DDP.5.1.H.264-GRP');
});

test('a font tag that only held the MediaInfo goes with it', () => {
    const { description } = buildNexusContent(
        meta({ description: `${intro}\n[font=Courier]${quote(mi('Movie.mkv', '111'))}\n[/font]\n${shot}` }), 'QingWa', { mediaInfo: true, screenshots: false });
    assert.doesNotMatch(description, /\[\/?font/);
});
