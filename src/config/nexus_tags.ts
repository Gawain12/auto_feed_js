/**
 * Tag checkbox values per NexusPHP site, ported from the original script.
 *
 * Only a fallback: a checkbox is matched by its visible label first, see `pickTagCheckboxes`.
 * Keys are the names produced by `detectReleaseTags`; a value is a checkbox value or a full CSS selector.
 * Values the original script mixed up (e.g. RailgunPT ticking 国语 for DIY releases) are left out.
 */
export type NexusSiteTags = Record<string, number | string>;

const NP = { diy: 4, gy: 5, zz: 6, hdr10: 7, hdr10plus: 7 };
/** Checkbox that has a name of its own. */
const named = (name: string) => `input[name="${name}"][value="1"]`;

export const NEXUS_SITE_TAGS: Record<string, NexusSiteTags> = {
    HaiDan: { diy: 4, yp: 7, gy: 5, yy: 10, zz: 3, noChineseAudio: 11, hdr10: 16, hdr10plus: 16, db: 15, '3d': 14 },
    HDVideo: { ...NP, yy: 10, hdr10: 11, hdr10plus: 20, db: 12, complete: 17 },
    UBits: { ...NP, yy: 11, yp: 17, hdr10: 9, hdr10plus: 10, '4kSdr': 7, effects: 12, dtsx: 16, atmos: 15, db: 8, complete: 20, hlg: 19 },
    'WT-Sakura': { ...NP, yy: 12, yp: 22, hdr10plus: 10, db: 11, effects: 9 },
    HITPT: { ...NP, yy: 8, db: 9 },
    FreeFarm: { ...NP, '3d': 11, complete: 10, episode: 12, type_短剧: 8 },
    PigGo: { ...NP, db: 9, complete: 13, '3d': 8, atmos: 12, team_DGB: 24 },
    UltraHD: { ...NP, db: 9 },
    CarPt: { ...NP },
    Oshen: { ...NP },
    DiscFan: { ...NP, yy: 8 },
    PTsbao: { ...NP },
    HDfans: { ...NP, yy: 10, yp: 21, db: 9, atmos: 12, complete: 23 },
    '52MOVIE': { ...NP, yy: 8, db: 11, hdr10: 12, hdr10plus: 13, hdr: 7, complete: 10, type_动漫: 14 },
    HDTime: { ...NP },
    '1PTBA': { ...NP, yy: 11, db: 21, type_MV: 26, effects: 24 },
    ZMPT: { ...NP, yp: 10, complete: 12 },
    ICC: { ...NP },
    CyanBug: { ...NP, db: 8 },
    RS: { ...NP },
    SoulVoice: { ...NP, db: 12, complete: 8, effects: 9 },
    OKPT: { ...NP, en: 57, yy: 45, yz: 58, complete: 51, episode: 50, db: 8, effects: 12, atmos: 53 },
    CrabPt: { gy: 5, yy: 6, zz: 7, diy: 4, complete: 8, episode: 9, hdr10: 11, hdr10plus: 11, db: 12, effects: 10, atmos: 13, type_动漫: 37 },
    QingWa: { ...NP, yy: 8, yp: 11, complete: 14, hdr10plus: 13, db: 12, remux: 15 },
    Panda: { ...NP, yy: 13, db: 8, hdr10plus: 9, complete: 10, effects: 12 },
    KuFei: { ...NP, en: 8, type_动漫: 9, complete: 12 },
    PTCafe: { complete: 3, gy: 7, yy: 8, zz: 9, db: 11, hdr10: 12, hdr10plus: 12, diy: 13, hfr: 15, team_BeiTai: 10, team_FRDS: 16 },
    GTK: { ...NP },
    麒麟: { ...NP, yz: 18, db: 8, complete: 16, episode: 19, '4k': 11, yp: 9 },
    AGSV: { ...NP, yy: 21, db: 13, complete: 19, yz: 20, tv_欧美: 31, tv_韩国: 26 },
    PTSkit: { always: 10, type_电影: 23, type_动漫: 44, type_短剧: 22, type_剧集: 140, type_游戏: 139 },
    ECUST: { gy: 5, zz: 6, hdr10: 7, hdr10plus: 7, type_游戏: 9, type_学习: 4 },
    iloli: { ...NP, yp: 9, episode: 21, effects: 22, yy: 23, yz: 18, hlg: 7, hdrVivid: 7, hdr10plus: 14, db: 13, atmos: 16 },
    PTFans: { ...NP, db: 8 },
    PTzone: { ...NP, complete: 9, episode: 8 },
    影: {
        '3d': named('tag_3d'),
        zz: named('tag_chs_sub'),
        yz: named('tag_eng_sub'),
        gy: named('tag_chs_lang'),
        yy: named('tag_yueyu'),
        en: named('tag_eng_lang'),
        complete: named('tag_complete'),
        episode: named('tag_ep')
    },
    PTLGS: { ...NP, yp: 9, db: 8, web: 14, remux: 11, complete: 15, episode: 16, hfr: 19, effects: 10 },
    NJTUPT: { gy: 5, zz: 6 },
    HDClone: { ...NP },
    HDBAO: { ...NP },
    星陨阁: { ...NP, yz: 15, complete: 11, db: 8, effects: 18, tv_韩国: 14, tv_欧美: 13 },
    财神: { ...NP, yy: 12, remux: 10, complete: 9, db: 11 },
    唐门: { ...NP, yy: 10, db: 8, complete: 14, yz: 12, tv_韩国: 11 },
    我好闲: { ...NP, hdr10: 9, hdr10plus: 10, '4kSdr': 8, db: 11, hlg: 12 },
    下水道: { gy: 5, yy: 15, zz: 6, yp: 10, complete: 12, episode: 8, db: 14 },
    柠檬不甜: { ...NP, yp: 9, '4k': 8 },
    RailgunPT: { gy: 5, zz: 6, hdr10: 7, hdr10plus: 7 },
    MyPT: { diy: 4, zz: 5, gy: 6, yy: 12, en: 16, complete: 13, tv_韩国: 11, tv_日本: 11, tv_大陆: 9, tv_港台: 8, tv_欧美: 10 },
    '13City': { ...NP, yy: 13, '4k': 12, '1080p': 11, complete: 9, episode: 8, team_RL: 16, type_有声小说: 15 },
    MARCH: { ...NP, yy: 10, hdr10: 14, hdr10plus: 15, db: 13, type_MV: 18, type_动漫: 12, complete: 8, episode: 2 },
    NovaHD: { ...NP, yz: 11, db: 14, complete: 10, episode: 9, effects: 15 },
    LuckPT: { ...NP, en: 22, yy: 14, hdr10: 19, hdr10plus: 18, db: 20, complete: 10, episode: 9, effects: 16 },
    Tokyo: { ...NP, yz: 12, complete: 13, episode: 14, db: 9 },
    ALing: { ...NP, gy: 12, yy: 13, db: 14 },
    LongPT: { ...NP, yz: 9, complete: 8, db: 10, effects: 11, tv_韩国: 14, tv_欧美: 13 },
    藏宝阁: { gy: 8, yz: 9, zz: 7, diy: 17, yp: 15, complete: 3, episode: 4, hdr10: 13, hdr10plus: 13, db: 14 },
    自然: { ...NP, en: 8, yp: 12, yy: 9, db: 19, complete: 10, episode: 11, effects: 21 },
    SBPT: { gy: 5, diy: 4, yp: 2, complete: 15, '3d': 7 },
    慕雪阁: { complete: 26, episode: 12, yp: 27, db: 25, atmos: 35 },
    YHPP: { ...NP, '4k': 15, '8k': 16, db: 13, effects: 12, complete: 18, atmos: 14 },
    躺平: { ...NP, yy: 10, db: 9, complete: 19, episode: 21, effects: 8, type_动漫: 15 },
    天枢: { ...NP },
    BaoZi: { ...NP, yy: 8, hdr10: 14, hdr10plus: 15, db: 13, complete: 12, type_动漫: 11, type_MV: 18, album: 22, live: 20 }
};
