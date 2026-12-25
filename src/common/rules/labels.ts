import { TorrentMeta } from '../../types/TorrentMeta';
import { getLabel } from './text';
import { isSeasonPackTitle } from './season';

/**
 * Text fed to `getLabel`: names before `#separator#` (only these are used for 粤语 / DIY checks),
 * full description and MediaInfo after it.
 */
export function labelSourceText(meta: Pick<TorrentMeta, 'smallDescr' | 'subtitle' | 'title' | 'description' | 'fullMediaInfo'>): string {
    // The 国语 rule looks at the character before it, so the text must not start with the label itself.
    return ` ${meta.smallDescr || ''}${meta.subtitle || ''}${meta.title || ''}#separator#${meta.description || ''}${meta.fullMediaInfo || ''}`;
}

/** Whether the release is a whole season / series rather than single episodes. */
function isCompleteSeries(meta: TorrentMeta): boolean {
    const title = meta.title || '';
    const small = `${meta.smallDescr || ''} ${meta.subtitle || ''}`;
    if (/S\d{1,4}[ ._-]?EP?\d/i.test(title)) return false;
    if (/第\s?\d{1,5}(\s?-\s?\d{1,5})?\s?集/.test(small) && !/全\s?\d+\s?集/.test(small)) return false;
    return isSeasonPackTitle(title) || /全\s?\d+\s?集/.test(small) ||
        (meta.type === '剧集' && (/\bComplete\b/i.test(title) || meta.mediumSel === 'Blu-ray'));
}

/** Labels (国语 / 中字 / DIY / HDR / 完结 …) for a meta, reusing ones already computed upstream. */
export function getMetaLabels(meta: TorrentMeta): Record<string, boolean> {
    if (meta.labelInfo) return meta.labelInfo;
    const text = labelSourceText(meta);
    const labels = getLabel(text);
    // Discs list their tracks explicitly; for everything else trust the language line of the description.
    if (!/mpls/i.test(text)) {
        const language = (meta.description || '').match(/◎语.{0,6}?言([^\r\n]*)/)?.[1] || '';
        if (/汉语普通话/.test(language)) labels.gy = true;
        if (/粤语/.test(language)) labels.yy = true;
    }
    for (const key of ['gy', 'yy', 'zz']) {
        if (meta.sourceTags?.[key]) labels[key] = true;
    }
    // Encodes and WEB-DLs are never DIY discs, whatever group name follows the `@`.
    if (/(x|H)(264|265)/i.test(meta.title || '')) labels.diy = false;
    labels.complete = isCompleteSeries(meta);
    return labels;
}
