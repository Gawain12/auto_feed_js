import $ from 'jquery';
import { TorrentMeta } from '../../types/TorrentMeta';
import { SiteConfig } from '../../types/SiteConfig';
import { htmlToBBCode } from '../../utils/htmlToBBCode';
import { dealWithTitle } from '../../common/rules/title';
import { extractDoubanId, extractImdbId, extractTmdbId, matchLink } from '../../common/rules/links';
import { getAudioCodecSel, getCodecSel, getMediumSel, getStandardSel, getType } from '../../common/rules/text';
import { getRegionFromInfo } from '../../common/rules/helpers';

const INFO_ROW_LABELS = ['基本信息', '详细信息', '类型', '基本資訊', '標籤列表', '媒介', 'Basic Info', '分类 / 制作组', '种子信息'];

/** `textContent` with `<br>` kept as a line break; `<br />` plus a line feed counts once. */
function textWithLineBreaks(el: Element): string {
    const clone = el.cloneNode(true) as Element;
    clone.querySelectorAll('script, style').forEach((n) => n.remove());
    clone.querySelectorAll('br').forEach((br) => {
        if (!/^[ \t]*\r?\n/.test(br.nextSibling?.nodeType === 3 ? br.nextSibling.textContent || '' : '')) br.replaceWith('\n');
    });
    return clone.textContent || '';
}

const cellText = (el: Element | null | undefined): string => (el?.textContent || '').replace(/\u00a0/g, ' ').trim();

/** Value cells of the details table (or HUDBT's `dt`/`dd` list) whose label is one of `labels`. */
function findRows(labels: string[]): Element[] {
    return Array.from(document.querySelectorAll('td, dt'))
        .filter((el) => (el.textContent || '').length < 24 && labels.includes(cellText(el).replace(/[:：]$/, '').trim()))
        .map((el) => el.nextElementSibling)
        .filter((el): el is Element => !!el);
}

/** 国语 / 粤语 / 中字 chips from the 标签 row (PTer draws its own icons). */
function readSourceTags(): Record<string, boolean> {
    const tags: Record<string, boolean> = {};
    findRows(['标签', '標籤', 'Tags']).forEach((row) => {
        row.querySelectorAll('span, a').forEach((chip) => {
            const text = cellText(chip);
            if (/国语/.test(text)) tags.gy = true;
            if (/粤语|粤配/.test(text)) tags.yy = true;
            if (/中字/.test(text)) tags.zz = true;
        });
    });
    const visible = (selector: string) => {
        // The collapsed search box on the same page lists every tag there is.
        return Array.from(document.querySelectorAll<HTMLElement>(selector))
            .some((icon) => !icon.closest('#ksearchboxmain') && icon.getClientRects().length > 0);
    };
    if (visible('a.chs_tag-gy')) tags.gy = true;
    if (visible('a.chs_tag-yy')) tags.yy = true;
    if (visible('a.chs_tag-sub')) tags.zz = true;
    return tags;
}

/** Screenshots kept in a box of their own, outside the description (PTLGS, HDDolby). */
function readScreenshotBox(): string[] {
    const urls = Array.from(document.querySelectorAll<HTMLImageElement>('#ktorrentscreenshots img, #kscreenshots img')).map((img) => {
        const link = (img.closest('a') as HTMLAnchorElement | null)?.href || '';
        return /\.(png|jpe?g|webp)(\?|$)/i.test(link) ? link : img.getAttribute('data-src') || img.src;
    });
    return Array.from(new Set(urls.filter(Boolean)));
}

export async function parseNexus(config: SiteConfig, currentUrl: string): Promise<TorrentMeta> {
    // Default selectors for NexusPHP
    const selectors = {
        title: '#top',
        titleFallback: 'td.rowhead:contains("Title") + td, td.rowhead:contains("标题") + td',
        description: '#kdescr, #description',
        descriptionFallback: 'td.rowhead:contains("Description") + td, td.rowhead:contains("简介") + td',
        category: 'td.rowhead:contains("Type") + td, td.rowhead:contains("类型") + td',
        subtitleFallback: 'td.rowhead:contains("Subtitle") + td, td.rowhead:contains("副标题") + td, td.rowhead:contains("SubTitle") + td'
    };

    const configSelectors = config.selectors || {};

    const getText = (selector: string | string[] | undefined): string => {
        if (!selector) return '';
        if (Array.isArray(selector)) {
            for (const s of selector) {
                const el = $(s);
                const val = el.text().trim();
                if (el.length && val) return val;
            }
            return '';
        }
        return $(selector).text().trim();
    };

    const getElement = (selector: string | string[] | undefined): Element | null => {
        if (!selector) return null;
        if (Array.isArray(selector)) {
            for (const s of selector) {
                const el = $(s);
                if (el.length) return el[0];
            }
            return null;
        }
        const el = $(selector);
        return el.length ? el[0] : null;
    };

    const extractStructuredMediaInfo = (root: Element | null): string => {
        if (!root) return '';
        const candidates = Array.from(
            root.querySelectorAll('fieldset, blockquote, pre, code, .spoiler-content, .codemain, .spoiler_body, .code, .mi-card__raw')
        ) as HTMLElement[];
        const hits = candidates
            .map((el) => textWithLineBreaks(el).replace(/\u00a0/g, ' ').replace(/\r/g, '').trim())
            .map((text) => text.replace(/^引用\s*/i, '').replace(/^quote\s*/i, '').trim())
            .filter((text) => text.length > 40)
            .filter((text) => /(DISC INFO:|\.MPLS|Disc Title|Disc Label|Video Codec|Unique ID|^General\s*$|Complete name|Format\s*:)/im.test(text));

        hits.sort((a, b) => b.length - a.length);
        return hits[0] || '';
    };

    let title = getText(configSelectors.title) || $(selectors.title).text().trim();
    if (!title) {
        title = $(selectors.titleFallback).text().trim();
    }

    title = title.replace(/\[.*?\]/g, '').trim();
    // Legacy parity: normalize and drop trailing rating fragments some Nexus sites append (CMCT/CHD/etc).
    try {
        title = dealWithTitle(title);
        title = title.replace(/\d\.\d\/10.*$/g, '').trim();
    } catch { }

    const descrEl =
        getElement(configSelectors.description) ||
        getElement(selectors.description) ||
        getElement(selectors.descriptionFallback);

    // Strip site-wide NexusPHP ad / HR / disclaimer containers injected inside `#kdescr` (e.g. BTSchool `#ad_torrentdetail`).
    let cleanDescrEl: Element | null = descrEl;
    if (descrEl) {
        try {
            const clone = descrEl.cloneNode(true) as Element;
            clone.querySelectorAll('#ad_torrentdetail, .ad_torrentdetail').forEach((n) => n.remove());
            cleanDescrEl = clone;
        } catch {
            cleanDescrEl = descrEl;
        }
    }

    let description = cleanDescrEl ? htmlToBBCode(cleanDescrEl, config.name) : '';
    let fullMediaInfo = extractStructuredMediaInfo(cleanDescrEl);
    if (!fullMediaInfo) {
        const externalMi =
            ['.mediainfo-container .mediainfo-full pre', '.nexus-media-info-raw pre', '.nexus-media-info-raw', '#kmediainfo']
                .map((selector) => document.querySelector(selector))
                .map((el) => (el ? textWithLineBreaks(el).replace(/\u00a0/g, ' ').trim() : ''))
                .find(Boolean) || '';
        if (externalMi && externalMi !== '暂无媒体信息' && externalMi.length > 40) {
            fullMediaInfo = externalMi;
            if (!description.includes(externalMi.slice(0, 40))) {
                description = `${description}\n\n[quote]\n${externalMi}\n[/quote]`.trim();
            }
        }
    }

    const extraScreenshots = readScreenshotBox().filter((url) => !description.includes(url));
    if (extraScreenshots.length) {
        description = `${description}\n\n${extraScreenshots.map((url) => `[img]${url}[/img]`).join('\n')}`.trim();
    }

    const meta: TorrentMeta = {
        title,
        subtitle: getText(configSelectors.subtitle) || $(selectors.subtitleFallback).text().trim() || '',
        description,
        sourceSite: config.name,
        sourceUrl: currentUrl,
        images: []
    };
    if (fullMediaInfo) meta.fullMediaInfo = fullMediaInfo;

    if (meta.subtitle === '') delete meta.subtitle;

    const sourceTags = readSourceTags();
    if (Object.keys(sourceTags).length) meta.sourceTags = sourceTags;

    // The site's own classification: it decides region and medium, the release name comes first for the rest.
    const infoText = findRows(INFO_ROW_LABELS).map(cellText).join('\n');
    if (infoText) {
        const pick = (read: (text: string) => string) => read(title) || read(infoText) || undefined;
        const medium = getMediumSel(infoText, title);
        meta.sourceSel = getRegionFromInfo(infoText) || undefined;
        meta.mediumSel = medium && medium !== 'TV' ? medium : undefined;
        meta.codecSel = pick(getCodecSel);
        meta.standardSel = pick(getStandardSel);
        meta.audioCodecSel = pick(getAudioCodecSel);
    }

    const imdbMatch = extractImdbId(description);
    if (imdbMatch) meta.imdbId = imdbMatch;
    if (!meta.imdbId) {
        const href = $('a[href*="imdb.com/title/tt"]').first().attr('href') || '';
        const id = extractImdbId(href);
        if (id) {
            meta.imdbId = id;
            meta.imdbUrl = href;
        }
    }
    if (meta.imdbId && !meta.imdbUrl) {
        meta.imdbUrl = `https://www.imdb.com/title/${meta.imdbId}/`;
    }

    const doubanMatch = extractDoubanId(description);
    if (doubanMatch) meta.doubanId = doubanMatch;
    if (!meta.doubanId) {
        const href = $('a[href*="douban.com/subject/"]').first().attr('href') || '';
        const id = extractDoubanId(href);
        if (id) {
            meta.doubanId = id;
            meta.doubanUrl = href;
        }
    }
    if (meta.doubanId && !meta.doubanUrl) {
        meta.doubanUrl = `https://movie.douban.com/subject/${meta.doubanId}/`;
    }

    // TMDB
    try {
        const tmdbUrl = matchLink('tmdb', description) || matchLink('tmdb', descrEl?.innerHTML || '') || '';
        if (tmdbUrl) {
            meta.tmdbUrl = tmdbUrl;
            meta.tmdbId = extractTmdbId(tmdbUrl);
        }
    } catch { }

    // Extract Torrent URL (best-effort: pick the most "torrent-like" link)
    const links = $('a[href*="download.php"], a[href*="download/torrent"]').toArray() as HTMLAnchorElement[];
    if (links.length) {
        const pick = (a: HTMLAnchorElement) => {
            const href = a.getAttribute('href') || '';
            const text = (a.textContent || '').trim();
            let score = 0;
            if (/download\.php\?.*id=\d+/i.test(href)) score += 6;
            if (/download\.php/i.test(href)) score += 3;
            if (/torrent/i.test(href)) score += 2;
            if (/download|下载|种子/i.test(text)) score += 1;
            return { href, score };
        };
        const sorted = links
            .map((a) => ({ a, ...pick(a) }))
            .filter((x) => !!x.href)
            .sort((x, y) => y.score - x.score);
        const relativeUrl = sorted[0]?.href || '';
        if (relativeUrl) {
            try {
                meta.torrentUrl = new URL(relativeUrl, currentUrl).href;
            } catch {
                meta.torrentUrl = relativeUrl;
            }
            // CMCT/SpringSunday sometimes appends `&https=1` which can break GM_xhr redirects.
            meta.torrentUrl = meta.torrentUrl.replace(/&https=1\b/i, '');
        }
    }

    // Extract Torrent Filename (HDSky-style hidden input)
    try {
        const v = ($('input[value*=".torrent"]').last().val() || '') as string;
        if (v && typeof v === 'string' && v.includes('.torrent')) {
            meta.torrentFilename = v.trim();
            meta.torrentName = v.trim();
        }
    } catch { }

    // Basic category as type if present.
    // Prefer first matched category cell instead of concatenating all matched rows.
    const typeCandidates = [
        $('td.rowhead:contains("类型") + td').first().text().trim(),
        $('td.rowhead:contains("類別") + td').first().text().trim(),
        $('td.rowhead:contains("Category") + td').first().text().trim(),
        $('td.rowhead:contains("Type") + td').first().text().trim(),
        $(selectors.category).first().text().trim()
    ].filter(Boolean);
    const typeText = typeCandidates[0] || '';
    if (typeText && !meta.type) {
        meta.type = getType(typeText) || typeText;
    }

    if (!meta.type) {
        const guessed = getType(infoText);
        if (guessed) meta.type = guessed;
    }

    if (!meta.type) {
        const blob = `${title}\n${meta.subtitle || ''}\n${description}`;
        const lineType =
            blob.match(/(?:^|\n)\s*(?:类型|類別|Category|Type)\s*[:：]\s*([^\n]+)/i)?.[1] ||
            blob.match(/(?:^|\n)\s*◎\s*类\s*别\s*[:：]?\s*([^\n]+)/i)?.[1] ||
            '';
        if (lineType) meta.type = getType(lineType) || lineType.trim();
    }

    if (!meta.type) {
        const guessed = getType(`${title}\n${meta.subtitle || ''}`);
        if (guessed) meta.type = guessed;
    }

    return meta;
}
