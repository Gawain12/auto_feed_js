import { TorrentMeta } from '../../types/TorrentMeta';
import { NexusSiteTags } from '../../config/nexus_tags';
import { getMetaLabels } from './labels';

export interface TagCheckbox {
    name: string;
    value: string;
    /** Visible label, empty when the page has none. */
    text: string;
}

interface TagRule {
    key: string;
    /** Label texts that mean this tag. */
    label: RegExp;
    /** Checkbox values that carry a meaning of their own on some sites. */
    values?: string[];
    /** Related tags sites often merge into one checkbox. */
    family?: string;
    /** Only ticked on sites whose table lists it; the pattern just tells what a checkbox is about. */
    listedOnly?: boolean;
}

const TAG_RULES: TagRule[] = [
    { key: 'gy', label: /国.?语|mandarin|国语配音|中文配音/i, values: ['gy'] },
    { key: 'yy', label: /粤语|cantonese/i, values: ['yy'] },
    { key: 'zz', label: /中字|中文字幕|chinese.?sub/i, values: ['zz'] },
    { key: 'diy', label: /DIY/i, values: ['diy'] },
    { key: 'yp', label: /^(原盘|原生|原生原盘|原版原盘|原碟|untouched)$/i },
    { key: 'hdr10', label: /\bHDR10\b(?!\+)|^HDR$/i, values: ['hdr10'], family: 'hdr' },
    { key: 'hdr10plus', label: /HDR10\+|HDR\+/i, values: ['hdrm'], family: 'hdr' },
    { key: 'hdr', label: /^HDR$/i, family: 'hdr', listedOnly: true },
    { key: 'hdrVivid', label: /HDR ?Vivid|菁彩/i, family: 'hdr' },
    { key: 'hlg', label: /^HLG$/i, family: 'hdr' },
    { key: 'db', label: /杜比视界|Dolby.?Vision|DoVi|\bDV\b/i, values: ['db'] },
    { key: 'complete', label: /^(?!.*[未非不]).*(完结|全集|\bpack\b|\bcomplete\b)/i, values: ['wj'] },
    { key: 'episode', label: /^(分集|单集|连载|连载中|更新中)$/ },
    { key: '1080p', label: /^1080p$/i },
    { key: '1080i', label: /^1080i$/i },
    { key: '720p', label: /^720p$/i },
    { key: '4k', label: /^(4K|2160p|4K ?UHD|UHD ?4K)$/i, family: '4k' },
    { key: '4kSdr', label: /^(SDR|4K ?SDR)$/i, family: '4k', listedOnly: true },
    { key: '8k', label: /^(8K|4320p)$/i },
    { key: 'effects', label: /特效/ },
    { key: 'atmos', label: /全景声|Atmos/i },
    { key: 'dtsx', label: /^DTS[ :-]?X$/i },
    { key: '3d', label: /^3D$/i },
    { key: 'remux', label: /^Remux$/i },
    { key: 'web', label: /^WEB[ -]?DL$/i, listedOnly: true },
    { key: 'hfr', label: /高帧|^HFR$|^\d+ ?fps$/i },
    { key: 'yz', label: /英字|英文字幕/, listedOnly: true },
    { key: 'en', label: /英语|英配/, listedOnly: true }
];

/** Statements only the uploader can make. Never ticked, even if a site renumbered its checkboxes. */
const UPLOADER_ONLY = /禁转|限转|禁止|独占|首发|官方|官组|官种|原创|自制|自购|自抓|驻站|认领|悬赏|应求/;

/** Everything a release can be tagged with, as `TAG_RULES` keys plus `type_*`, `tv_*` and `team_*`. */
export function detectReleaseTags(meta: TorrentMeta): Set<string> {
    const labels = getMetaLabels(meta);
    const title = meta.targetTitle || meta.title || '';
    const small = `${meta.smallDescr || ''} ${meta.subtitle || ''}`;
    const blob = `${meta.description || ''}\n${meta.fullMediaInfo || ''}`;
    const type = meta.type || '';
    const medium = meta.mediumSel || '';
    const region = meta.sourceSel || '';
    const tags = new Set<string>(['always']);
    const add = (key: string, on: unknown) => { if (on) tags.add(key); };

    (['gy', 'yy', 'zz', 'yz', 'en', 'diy', 'hdr10', 'hdr10plus', 'hdr', 'db', 'complete'] as const)
        .forEach((key) => add(key, labels[key]));
    add('db', /\b(DV|DoVi)\b/.test(title));
    add('noChineseAudio', !labels.gy && !labels.yy);
    add('yp', !labels.diy && (
        (labels.yp && !['Remux', 'Encode', 'WEB-DL', 'HDTV'].includes(medium)) || (medium === 'DVD' && !/DVDRip/i.test(title))
    ));
    add('hlg', /\bHLG\b/.test(title));
    add('hdrVivid', /HDR ?Vivid/i.test(`${title}\n${blob}`));
    add('episode', !labels.complete && (
        /S\d{1,4}[ ._-]?EP?\d{1,5}/i.test(title) ||
        /第\d{1,5}(.\d{1,5})?集/.test(small) ||
        (['剧集', '综艺', '动漫', '纪录', '短剧'].includes(type) && /(^|[ ._-])EP?\d{1,5}\b/i.test(title))
    ));

    const standard = meta.standardSel || '';
    add(standard.toLowerCase(), ['1080p', '1080i', '720p', '4K', '8K'].includes(standard));
    add('4kSdr', standard === '4K' && !['hdr10', 'hdr10plus', 'hdr', 'db', 'hlg', 'hdrVivid'].some((key) => tags.has(key)));

    add('effects', /特效/.test(small) || /(简体|繁体|双语.)特效|特效字幕/.test(blob));
    add('atmos', meta.audioCodecSel === 'Atmos' || /\bAtmos\b/i.test(title) || /Dolby.*?Atmos/.test(blob));
    add('dtsx', /^DTS-(X|HDMA:X)/.test(meta.audioCodecSel || ''));
    add('3d', /(^|[. ])3D([. ]|$)/.test(title));
    add('remux', medium === 'Remux');
    add('web', medium === 'WEB-DL');
    const fps = Number(blob.match(/Frame rate(?! mode)[^\n]*?(\d+(?:\.\d+)?)[^\n]*?FPS/i)?.[1] || 0);
    add('hfr', fps >= 50 || /(50|60|120)fps/i.test(title));

    add(`type_${type}`, type);
    add('album', type === '音乐' && /album/i.test(title));
    add('live', /live现场/i.test(small));
    if (type === '剧集') {
        add(`tv_${region}`, region);
        add('tv_港台', ['香港', '台湾', '澳门'].includes(region));
    }
    ['DGB', 'BeiTai', 'FRDS'].forEach((team) => add(`team_${team}`, new RegExp(`-${team}`, 'i').test(title)));
    add('team_RL', /(RLWEB|RLeaves|RLTV|-R²|RL4B)$/i.test(title));
    return tags;
}

/** Names NexusPHP sites give their tag checkboxes. */
export const TAG_CHECKBOX_NAME = /^(tags\[(?:[14]\]\[)?\]|tag_list\[\]|span\[\])$/;
const FALLBACK_VALUES: NexusSiteTags = { gy: 5, yy: 11, zz: 6, diy: 4, hdr10: 7, hdr10plus: 10, db: 8 };

/**
 * Checkboxes to tick for the given tags, as indexes into `boxes`.
 *
 * The visible label decides. The site table fills in for labels we cannot read or do not recognise,
 * unless the label clearly says something else, so a renumbered site cannot get a wrong tag.
 */
export function pickTagCheckboxes(boxes: TagCheckbox[], tags: Set<string>, site?: NexusSiteTags): number[] {
    const usable = boxes
        .map((box, index) => ({
            index,
            value: box.value.trim().toLowerCase(),
            // Drop icons and punctuation around the label.
            text: box.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+]+$/gu, ''),
            ok: TAG_CHECKBOX_NAME.test(box.name)
        }))
        .filter((box) => box.ok);
    const picked = new Set<number>();

    for (const key of tags) {
        const rule = TAG_RULES.find((r) => r.key === key);
        let found = false;
        if (rule && (!rule.listedOnly || site?.[key] !== undefined)) {
            // A plain HDR checkbox stands for HDR10 only where the site has no HDR10 one.
            const exact = key === 'hdr10' && usable.some((box) => /\bHDR10\b(?!\+)/i.test(box.text));
            for (const box of usable) {
                if (exact && /^HDR$/i.test(box.text)) continue;
                if (!rule.values?.includes(box.value) && !(box.text && rule.label.test(box.text))) continue;
                picked.add(box.index);
                found = true;
            }
        }
        if (found) continue;

        // Built-in numbers of a stock NexusPHP are only a guess, so they need a checkbox without a label.
        const listed = site?.[key];
        const value = listed ?? (site ? undefined : FALLBACK_VALUES[key]);
        if (value === undefined) continue;
        for (const box of usable) {
            if (box.value !== String(value).toLowerCase()) continue;
            if (box.text) {
                if (listed === undefined) continue;
                if (UPLOADER_ONLY.test(box.text) && !key.startsWith('team_')) continue;
                const about = TAG_RULES.filter((r) => r.label.test(box.text));
                if (about.length && !about.some((r) => r.key === key || (r.family && r.family === rule?.family))) continue;
            }
            picked.add(box.index);
        }
    }
    return Array.from(picked).sort((a, b) => a - b);
}
