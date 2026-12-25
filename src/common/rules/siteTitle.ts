import { TorrentMeta } from '../../types/TorrentMeta';
import { getSmallDescrFromDescr } from './helpers';

const CHANNELS = '(5\\.1|2\\.0|7\\.1|1\\.0)';
// A codec must stand alone: "DD" inside "Daddy" is part of the film name.
const AUDIO = '(?<![A-Za-z0-9])(DDPA?|DD\\+|DD|AAC|TrueHD|DTS.HD.?MA|DTS.HD.?HRA?|DTS.HD|DTS|L?PCM|FLAC)';

const spaceChannels = (title: string, separator: string) =>
    title.replace(new RegExp(`${AUDIO}[ .]*${CHANNELS}`, 'i'), `$1${separator}$2`);

/** Number of audio tracks listed in a MediaInfo or BDInfo report. */
export function countAudioTracks(text: string): number {
    const disc = text.match(/Audio:\s*\r?\n[\s\S]{0,200}?Codec[^\r\n]*\r?\n[-\s]+\r?\n([\s\S]*?)(?:\r?\n\s*\r?\n|subtitles?:|files:|$)/i)?.[1];
    if (disc) return disc.split('\n').filter((line) => line.trim() && !/^[-\s]+$/.test(line)).length;
    return (text.match(/^\s*Audio #\d+\s*$/gm) || text.match(/^[ \t]*\*?[ \t]*Audio:[ \t]*\S/gim) || []).length;
}

function formatMTeam(title: string, meta: TorrentMeta): string {
    let out = title.replace(/\bAC-?3\b/, 'DD').replace(/DD\+/, 'DDP');
    const tracks = countAudioTracks(meta.fullMediaInfo || meta.description || '');
    if (tracks > 1 && !/\d\s?Audios?\b/i.test(out)) {
        out = out.replace(
            new RegExp(`(?<![A-Za-z0-9])(DDP|AAC|FLAC|LPCM|TrueHD|DTS-HD.?MA|DTS:X|DTS-HD.?HRA?|DTS-HD|DTS|DD)[ .]?(\\d\\.\\d)?(?![A-Za-z])`, 'i'),
            (_m, codec: string, channels?: string) => `${codec}${channels ? ` ${channels}` : ''} ${tracks}Audio`
        );
    }
    return out;
}

/** Apply the naming rules a target tracker expects from a release name. */
export function formatTitleForSite(meta: TorrentMeta, site: string): string {
    let title = meta.title || '';
    if (!title) return title;
    if (meta.sourceSite === 'BHD' && /-FraMeSToR/.test(title)) {
        title = title.replace(/(BluRay)(.*?)(AVC|VC-1|HEVC)(.*?)(REMUX)/i, '$1 $5 $3 $2').replace(/ +/g, ' ').replace(' -', '-');
    }
    switch (site) {
        case 'MTeam':
            title = formatMTeam(title, meta);
            break;
        case 'NanYang':
        case 'NPUPT':
            return title.trim().replace(/\s+/g, '.');
        case 'PuTao': {
            const chinese = getSmallDescrFromDescr(meta.description || '', title).split('/')[0].split(/\| 类别/)[0].split('*')[0].trim();
            if (/[\u4e00-\u9fa5]/.test(chinese) && !title.startsWith('[')) title = `[${chinese}] ${title}`;
            break;
        }
        case 'Panda':
            title = title
                .replace(/TrueHD(\d\.\d)/, 'TrueHD $1')
                .replace(/DTS-HD.?MA.?(\d\.\d)/, 'DTS-HD MA $1')
                .replace(/DTS-HD.?(HRA?).?(\d\.\d)/, 'DTS-HD $1 $2');
            break;
        case 'BLU':
            title = title
                .replace(/Remux/i, 'REMUX')
                .replace(/(Atmos)(.*?)(TrueHD)(.*?)(7\.1)/i, '$2$3 $5 $1');
            if (/DV HDR/i.test(title) && !/Hybrid/i.test(title)) title = title.replace(/(1080|2160)[pi]/i, (m) => `Hybrid ${m}`);
            title = spaceChannels(title.replace(/DDP/gi, 'DD+'), ' ')
                .replace(/(WEB-DL)(.*?)(AVC|x264|H264)/i, '$1$2H.264')
                .replace(/(WEB-DL)(.*?)(HEVC|x265|H265)/i, '$1$2H.265');
            break;
        case 'ACM':
            title = spaceChannels(title.replace(/DDP/i, 'DD+'), '')
                .replace(/(WEB-DL|HDTV|SDTV)(.*?)(AVC|x264|H264)/i, '$1$2H.264')
                .replace(/(WEB-DL|HDTV|SDTV)(.*?)(x265|H265|H\.265)/i, '$1$2HEVC');
            break;
        case 'BHD':
            title = spaceChannels(title.replace(/DD\+/i, 'DDP'), ' ');
            break;
    }
    return title.replace(/ +/g, ' ').trim();
}
