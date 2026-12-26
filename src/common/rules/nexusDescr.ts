import { TorrentMeta } from '../../types/TorrentMeta';
import { getMediainfoPictureFromDescr, skipImg } from './media';
import { withThanks } from './teams';

/** Targets that show MediaInfo inside the description with their own BBCode tag. */
const MEDIAINFO_TAG_TARGETS = new Set(['NexusHD', 'Audiences']);
/** Targets whose screenshots live only in the screenshot box. */
const SCREENSHOT_BOX_TARGETS = new Set(['HDDolby', 'PTLGS']);

const BLOCK = /\[(quote|code|mediainfo|bdinfo|hide)(?:=[^\]]*)?\]([\s\S]*?)\[\/\1\]/gi;
const IMAGE = /(?:\[url=[^\]]*\])?\[img\](.*?)\[\/img\](?:\[\/url\])?/gi;
const MEDIAINFO_TEXT = /General[\s\S]{0,200}?(?:Unique ID|Complete name|Format)|DISC INFO|Disc Title|Disc Label|\.MPLS|QUICK SUMMARY|RELEASE.NAME|RESOLUTiON|音频码率|视频码率/i;

const stripTags = (text: string) => text.replace(/\[\/?(?:quote|code|size|font|color|b|i|u|mediainfo|bdinfo|hide)(?:=[^\]]*)?\]/gi, '');
const compact = (text: string) => stripTags(text.replace(IMAGE, '')).replace(/\s+/g, '').toLowerCase();

/** Whether two MediaInfo texts describe the same file or disc; one may be a summary of the other. */
function isSameMediaInfo(a: string, b: string): boolean {
    const [x, y] = [compact(a), compact(b)];
    if (!x || !y) return false;
    const read = (text: string, re: RegExp) => (stripTags(text).match(re)?.[1] || '').trim().toLowerCase();
    // The unique id settles it: episodes and re-encodes often share a file name.
    for (const re of [/Unique ID\s*:\s*(\d+)/i, /Complete name\s*:\s*(?:.*[\\/])?([^\r\n\\/]+)/i, /Disc Label\s*:\s*([^\r\n]+)/i, /Disc Title\s*:\s*([^\r\n]+)/i]) {
        const [idA, idB] = [read(a, re), read(b, re)];
        if (idA && idB) return idA === idB;
    }
    return x.includes(y) || y.includes(x);
}

export interface NexusContent {
    description: string;
    mediaInfo: string;
    screenshots: string[];
    poster: string;
}

/**
 * Split a release description into what each upload box needs. With a MediaInfo box on the page,
 * the same MediaInfo is taken out of the description; MediaInfo of other files stays there.
 */
export function buildNexusContent(
    meta: Pick<TorrentMeta, 'title' | 'description' | 'fullMediaInfo' | 'mediumSel' | 'sourceSite' | 'images' | 'doubanUrl' | 'imdbUrl'>,
    site: string,
    boxes: { mediaInfo: boolean; screenshots: boolean }
): NexusContent {
    const source = meta.description || '';
    const infos = getMediainfoPictureFromDescr(source, { mediumSel: meta.mediumSel });
    const blocks = Array.from(source.matchAll(BLOCK)).map((m) => m[2]).filter((body) => MEDIAINFO_TEXT.test(body));
    // A DVD needs the MediaInfo of both its VOB and IFO files.
    const dvd = blocks.length > 1 && blocks.some((body) => /\.(?:VOB|IFO)\b/i.test(body));
    const covered = (body: string) => {
        if (dvd) return true;
        // When in doubt keep it: a repeated report is better than a lost one.
        return isSameMediaInfo(mediaInfo, body);
    };
    const imagesOf = (body: string) => (body.match(IMAGE) || []).join('');
    const mediaInfo = stripTags(dvd ? blocks.map((body) => body.trim()).join('\n\n') : meta.fullMediaInfo || infos.mediainfo || '').replace(IMAGE, '').trim();
    const screenshots = Array.from(new Set(Array.from(infos.picInfo.matchAll(IMAGE)).map((m) => m[1].trim()).filter(Boolean)));

    let description = source;
    if (boxes.mediaInfo && mediaInfo) {
        for (const banner of skipImg) description = description.split(banner).join('');
        description = description
            .replace(BLOCK, (block, _tag, body) => {
                if (!stripTags(body).trim()) return '';
                if (!MEDIAINFO_TEXT.test(body)) return block;
                return covered(body) ? imagesOf(body) : block;
            })
            // The report may have been the only thing inside a font tag.
            .replace(/\[(font|size|color|b|i|u)(?:=[^\]]*)?\]\s*\[\/\1\]/gi, '')
            .replace(/ +\n/g, '\n');
        if (meta.sourceSite === 'Audiences' || meta.sourceSite === 'HDHome') description = description.replace(/\[\/?font[^\]]*\]/gi, '');
    } else if (MEDIAINFO_TAG_TARGETS.has(site) && blocks.length) {
        let used = false;
        description = description.replace(BLOCK, (block, _tag, body) => {
            if (!MEDIAINFO_TEXT.test(body)) return block;
            const mine = !!mediaInfo && covered(body);
            if (mine && used) return imagesOf(body);
            if (mine) used = true;
            return `[Mediainfo]${mine ? mediaInfo : stripTags(body).replace(IMAGE, '').trim()}\n[/Mediainfo]${imagesOf(body)}`;
        });
    }

    if (site === '影') {
        description = description.replace(IMAGE, '');
    } else if (boxes.screenshots && SCREENSHOT_BOX_TARGETS.has(site)) {
        description = description.replace(IMAGE, (tag, url) => (screenshots.includes(String(url).trim()) ? '' : tag));
    }
    // PTLGS renders the film information from the link itself; screenshots stay when their box is taken.
    if (site === 'PTLGS' && boxes.mediaInfo && (meta.doubanUrl || meta.imdbUrl)) {
        description = boxes.screenshots ? '' : screenshots.map((url) => `[img]${url}[/img]`).join('\n');
    }

    description = withThanks(description, meta.title || '').replace(/\n\n+/g, '\n\n');
    if (boxes.mediaInfo) description = description.replace(/\]\n\n\[/g, ']\n[');

    // Without an info block the first picture may well be a screenshot, unless it opens the description.
    const first = source.match(/\[img\](\S*?)\[\/img\]/i);
    const infoStart = source.indexOf('◎');
    const isPoster = !!first && ((first.index || 0) < 200 || (infoStart > 0 && (first.index || 0) < infoStart));
    return {
        description: description.trim(),
        mediaInfo,
        screenshots,
        poster: (isPoster && first?.[1]) || meta.images?.[0] || ''
    };
}
