import { AppSettings, FALLBACK_TMDB_API_KEY, SettingsService } from './SettingsService';
import { SiteCatalogService } from './SiteCatalogService';
import { LEGACY_DEFAULT_SEARCH_TEMPLATES, migrateDeadQuickSearchTemplates, isSafeQuickSearchLine } from '../common/quickSearch';
import { getUiText } from '../ui/i18n';

/** What the original Auto-Feed shows on its settings page. Fields it did not render stay undefined. */
export interface LegacySettingsForm {
    sites: Array<{ name: string; enabled: boolean }>;
    commonSites: Array<{ name: string; enabled: boolean }>;
    /** Upload link the form shows for CHDBits; carries the regional backup host. */
    chdUrl: string;
    checks: Record<string, boolean>;
    listSearch: Record<string, boolean>;
    radios: Record<string, string>;
    texts: Record<string, string>;
    quickSearch: string[];
}

export interface LegacyImportPlan {
    patch: Partial<AppSettings>;
    /** Legacy sites the user had picked that this version does not support. */
    skippedSites: string[];
    /** Other customized options without a counterpart here, as [zh, en]. */
    skippedOptions: Array<[string, string]>;
}

const SITE_ALIASES: Record<string, string> = { avz: 'AvistaZ', CNZ: 'CinemaZ', PHD: 'PrivateHD', pterclub: 'PTer' };
const LEGACY_DEFAULT_COMMON_SITES = ['TTG', 'CMCT', 'HUDBT', 'PTer'];
const LEGACY_XTHOR = '<a href="https://xthor.tk/browse.php?sch={search_name}" target="_blank">xTHOR</a>';
const TL_BASE_URLS: Record<string, string> = {
    '0': 'https://www.torrentleech.org/',
    '2': 'https://www.torrentleech.cc/'
};

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** The legacy list was never customized. xTHOR and UHD came and went between legacy releases. */
const isLegacyDefaultQuickSearch = (lines: string[]): boolean => {
    const base = LEGACY_DEFAULT_SEARCH_TEMPLATES;
    const tik = base.findIndex((l) => l.endsWith('>Tik</a>'));
    const withXthor = [...base.slice(0, tik), LEGACY_XTHOR, ...base.slice(tik)];
    const noUhd = (list: string[]) => list.filter((l) => !l.endsWith('>UHD</a>'));
    return [base, noUhd(base), withXthor, noUhd(withXthor)].some((list) => list.join('\n') === lines.join('\n'));
};

/** Read the settings form the original script renders. It is the only place its options are visible to us. */
export function readLegacySettingsForm(root: ParentNode): LegacySettingsForm {
    const inputs = (selector: string) => Array.from(root.querySelectorAll<HTMLInputElement>(selector));
    const form: LegacySettingsForm = {
        sites: inputs('#sortable input.support_site').map((el) => ({ name: el.name, enabled: el.checked })),
        commonSites: inputs('.container input[title]').map((el) => ({ name: el.title, enabled: el.checked })),
        chdUrl: inputs('#sortable input.support_site').find((el) => el.name === 'CHDBits')?.parentElement?.querySelector('a')?.href || '',
        checks: {},
        listSearch: {},
        radios: {},
        texts: {},
        quickSearch: (root.querySelector<HTMLTextAreaElement>('textarea[name="set_jump_href"]')?.value || '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
    };
    inputs('input[type="checkbox"][name]:not(.support_site)').forEach((el) => { form.checks[el.name] = el.checked; });
    inputs('input[type="checkbox"][show]').forEach((el) => { form.listSearch[el.getAttribute('show') || ''] = el.checked; });
    inputs('input[type="radio"]:checked').forEach((el) => { form.radios[el.name] = el.value; });
    inputs('input[type="text"][name]').forEach((el) => { form.texts[el.name] = el.value.trim(); });
    return form;
}

/** Translate the legacy options. Legacy defaults are left out, so they never replace the newer defaults. */
export function planLegacyImport(form: LegacySettingsForm, current: AppSettings): LegacyImportPlan {
    const patch: Partial<AppSettings> = {};
    const targets = new Set(
        SiteCatalogService.getSupportedSites().filter((s) => s.capabilities?.target !== false).map((s) => s.name)
    );
    const toNew = (name: string) => SITE_ALIASES[name] || name;
    const skipped = new Set<string>();
    const mapSites = (names: string[]) => names.map(toNew).filter((name, i) => {
        if (targets.has(name)) return true;
        skipped.add(names[i]);
        return false;
    });

    // Every legacy site is on by default, so "all checked" carries no choice worth importing.
    if (form.sites.some((s) => !s.enabled)) {
        const known = new Set(form.sites.map((s) => toNew(s.name)));
        const picked = mapSites(form.sites.filter((s) => s.enabled).map((s) => s.name));
        // Sites the legacy script never offered keep their current state.
        const newer = current.enabledSites.filter((name) => !known.has(name));
        patch.enabledSites = Array.from(new Set([...picked, ...newer]));
    }
    // The form only lists enabled sites here, so compare with the defaults it could show.
    const common = form.commonSites.filter((s) => s.enabled).map((s) => s.name);
    const commonDefaults = LEGACY_DEFAULT_COMMON_SITES.filter((name) => form.commonSites.some((s) => s.name === name));
    if (form.commonSites.length && !sameSet(common, commonDefaults)) {
        const favorites = mapSites(common);
        if (patch.enabledSites) {
            patch.favoriteSites = favorites.filter((name) => patch.enabledSites!.includes(name));
        } else {
            patch.favoriteSites = favorites;
            patch.enabledSites = Array.from(new Set([...current.enabledSites, ...favorites]));
        }
    }

    // The rows come in the order the user dragged them into. Never dragged = plain sorted keys.
    const rows = form.sites.map((s) => s.name);
    if (rows.join() !== rows.slice().sort().join()) {
        patch.siteOrder = Array.from(new Set(rows.map(toNew))).filter((name) => targets.has(name));
    }

    const list = { ...current.showSearchOnList };
    (['PTP', 'HDB', 'HDT'] as const).forEach((k) => { if (k in form.listSearch) list[k] = form.listSearch[k]; });
    if (Object.keys(form.listSearch).length) patch.showSearchOnList = list;

    const check = (name: string, key: keyof AppSettings) => {
        if (name in form.checks) (patch as Record<string, unknown>)[key] = form.checks[name];
    };
    check('ptp_show_douban', 'ptpShowDouban');
    check('ptp_show_group_name', 'ptpShowGroupName');
    check('hdb_show_douban', 'hdbShowDouban');
    check('hdb_hide_douban', 'hdbHideDouban');
    check('douban_jump', 'showQuickSearchOnDouban');
    check('imdb_jump', 'showQuickSearchOnImdb');
    check('anonymous', 'defaultAnonymous');
    if (form.checks.chd_use_backup_url) {
        patch.chdBaseUrl = /^https:\/\/[a-z]{2,3}\.chddiy\.xyz\/$/.test(form.chdUrl) ? form.chdUrl : 'https://chddiy.xyz/';
    }

    const { name_location: location, imdb2db, ptgen, tldomain } = form.radios;
    if (location === '0' || location === '1') patch.ptpNameLocation = Number(location);
    if (imdb2db === '0' || imdb2db === '1') patch.imdbToDoubanMethod = Number(imdb2db);
    const skippedOptions: LegacyImportPlan['skippedOptions'] = [];
    if (ptgen === '1' || ptgen === '3') patch.ptgenApi = Number(ptgen);
    // Legacy "0" is a different service (doubaninfo) that this version does not have.
    else if (ptgen === '0') skippedOptions.push(['PTGen 来源「豆影」', 'PTGen source 豆影']);
    if (TL_BASE_URLS[tldomain]) patch.tlBaseUrl = TL_BASE_URLS[tldomain];
    else if (tldomain) skippedOptions.push(['TorrentLeech 域名', 'TorrentLeech domain']);

    const keyValue = (name: string) => (form.texts[name] === 'undefined' ? '' : form.texts[name] || '');
    const key = (name: string, target: 'tmdbApiKey' | 'ptpImgApiKey' | 'freeimageApiKey' | 'imgbbApiKey') => {
        const value = keyValue(name);
        if (value && value !== FALLBACK_TMDB_API_KEY) patch[target] = value;
    };
    key('tmdb_key', 'tmdbApiKey');
    key('ptp_img_key', 'ptpImgApiKey');
    key('freeimage_key', 'freeimageApiKey');
    key('imgbb_key', 'imgbbApiKey');
    if (form.checks.nhd_use_v6_url) skippedOptions.push(['NexusHD IPv6 网址', 'NexusHD IPv6 address']);
    if (keyValue('douban_key')) skippedOptions.push(['豆影 Key', '豆影 key']);
    if (keyValue('tl_rss_key')) skippedOptions.push(['TorrentLeech rsskey', 'TorrentLeech rsskey']);
    if (keyValue('gifyu_key')) skippedOptions.push(['Gifyu Key', 'Gifyu key']);

    const lines = form.quickSearch.filter(isSafeQuickSearchLine);
    if (lines.length && !isLegacyDefaultQuickSearch(lines)) {
        patch.quickSearchList = migrateDeadQuickSearchTemplates(lines);
    }

    return { patch, skippedSites: Array.from(skipped), skippedOptions };
}

type SettingsKey = keyof AppSettings;
const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Options that differ between two settings snapshots, with the value from each. */
export function diffSettings(before: AppSettings, after: AppSettings): Array<{ key: SettingsKey; before: unknown; after: unknown }> {
    return (Object.keys(after) as SettingsKey[])
        .filter((key) => !sameValue(before[key], after[key]))
        .map((key) => ({ key, before: before[key], after: after[key] }));
}

/** Put imported options back, except those changed again since the import. */
export function undoImport(current: AppSettings, changes: ReturnType<typeof diffSettings>): AppSettings {
    const restored = changes.filter((c) => sameValue(current[c.key], c.after)).map((c) => [c.key, c.before]);
    const next: AppSettings = { ...current, ...Object.fromEntries(restored) };
    // A site favorited after the import stays enabled, otherwise saving would drop it from the favorites.
    const kept = next.favoriteSites.filter((name) => current.enabledSites.includes(name));
    return { ...next, enabledSites: Array.from(new Set([...next.enabledSites, ...kept])) };
}

const OPTION_LABELS: Partial<Record<SettingsKey, [string, string]>> = {
    enabledSites: ['启用站点', 'Enabled sites'],
    favoriteSites: ['常用站点', 'Favorite sites'],
    siteOrder: ['站点排序', 'Site order'],
    quickSearchList: ['快速搜索', 'Quick search'],
    showSearchOnList: ['列表页快速搜索', 'List page quick search'],
    ptpShowDouban: ['PTP 豆瓣信息', 'PTP Douban info'],
    ptpShowGroupName: ['PTP 组名', 'PTP group name'],
    ptpNameLocation: ['PTP 组名位置', 'PTP group name position'],
    hdbShowDouban: ['HDB 豆瓣信息', 'HDB Douban info'],
    hdbHideDouban: ['HDB 折叠豆瓣信息', 'HDB collapsed Douban info'],
    showQuickSearchOnDouban: ['豆瓣快速搜索', 'Douban quick search'],
    showQuickSearchOnImdb: ['IMDb 快速搜索', 'IMDb quick search'],
    defaultAnonymous: ['默认匿名', 'Anonymous by default'],
    chdBaseUrl: ['CHD 域名', 'CHD domain'],
    tlBaseUrl: ['TorrentLeech 域名', 'TorrentLeech domain'],
    imdbToDoubanMethod: ['IMDb→豆瓣方式', 'IMDb to Douban method'],
    ptgenApi: ['PTGen 来源', 'PTGen source'],
    tmdbApiKey: ['TMDB Key', 'TMDB key'],
    ptpImgApiKey: ['PTPImg Key', 'PTPImg key'],
    freeimageApiKey: ['Freeimage Key', 'Freeimage key'],
    imgbbApiKey: ['ImgBB Key', 'ImgBB key'],
    doubanCookie: ['豆瓣 Cookie', 'Douban cookie'],
    remoteServer: ['下载器', 'Download clients'],
    quickSearchPresets: ['快速搜索预设', 'Quick search presets'],
    autoDownloadAfterUpload: ['转载后自动下载种子', 'Download .torrent after upload'],
    filterForwardTargetsByType: ['按站点内容类型过滤', 'Smart target filtering by type'],
    enableRemoteSidebar: ['侧边栏', 'Sidebar'],
    remoteSkipCheckingDefault: ['默认跳过校验', 'Skip file verification by default'],
    remoteAskSkipConfirm: ['推送前询问确认', 'Choose verification mode before sending'],
    remoteSidebarOpacity: ['侧边栏透明度', 'Sidebar opacity'],
    settingsPanelOpacity: ['设置弹窗透明度', 'Settings opacity'],
    popupOpacity: ['弹窗透明度', 'Popup opacity'],
    maskOpacity: ['遮罩透明度', 'Backdrop opacity'],
    toastOpacity: ['提示透明度', 'Toast opacity'],
    uiLanguage: ['界面语言', 'Language']
};

/** One line per changed option for the confirmation. Keys are named but never shown. */
export function describeChanges(changes: ReturnType<typeof diffSettings>, text: (zh: string, en: string) => string): string[] {
    return changes.map(({ key, after }) => {
        const label = text(...(OPTION_LABELS[key] || [key, key]));
        if (key === 'siteOrder') return label;
        if (Array.isArray(after)) return `${label}: ${after.length}`;
        if (typeof after === 'boolean') return `${label}: ${after ? text('开', 'on') : text('关', 'off')}`;
        if (key === 'chdBaseUrl' || key === 'tlBaseUrl') return `${label}: ${String(after)}`;
        return label;
    });
}

/**
 * Userscript storage is private to each script, so the original Auto-Feed's options cannot be read directly.
 * It does render them on `usercp.php?action=personal#setting`; offer a one-click import there.
 */
export class LegacySettingsImportService {
    private static readonly BOX_ID = 'autofeed-legacy-import';

    static isLegacySettingsUrl(url: string): boolean {
        return /^https:\/\/[^/]+\/usercp\.php\?action=personal#(?:setting|ptgen|mediainfo|dealimg|signin)/.test(url);
    }

    static tryInject(): void {
        if (!this.isLegacySettingsUrl(window.location.href)) return;
        // The original script draws its form with a delay, before or after us.
        let tries = 0;
        const timer = window.setInterval(() => {
            const setting = document.getElementById('setting');
            if (setting?.querySelector('#save_setting')) {
                window.clearInterval(timer);
                void this.inject(setting);
            } else if (++tries >= 60) {
                window.clearInterval(timer);
            }
        }, 500);
    }

    private static async inject(setting: HTMLElement): Promise<void> {
        if (document.getElementById(this.BOX_ID)) return;
        const text = getUiText((await SettingsService.load()).uiLanguage);

        const box = document.createElement('div');
        box.id = this.BOX_ID;
        box.style.cssText = 'margin:0 0 14px;padding:12px 14px;border:1px solid #16a34a;border-radius:8px;background:#f0fdf4;color:#14532d;font-size:13px;line-height:1.7;text-align:left;';
        const message = document.createElement('div');
        message.style.whiteSpace = 'pre-line';
        message.textContent = text(
            '检测到老版 Auto-Feed 的设置。可以把下面的设置导入新版，会覆盖新版中对应的选项。',
            'Settings from the original Auto-Feed were found. Importing them replaces the matching options in the new version.'
        );
        const button = document.createElement('button');
        button.type = 'button';
        button.style.cssText = 'margin-top:8px;padding:6px 14px;border:0;border-radius:6px;background:#16a34a;color:#fff;font-size:13px;cursor:pointer;';
        const importLabel = text('导入到新版 Auto-Feed', 'Import into the new Auto-Feed');
        button.textContent = importLabel;
        box.append(message, button);
        setting.prepend(box);

        let imported: ReturnType<typeof diffSettings> | null = null;
        button.addEventListener('click', async (ev) => {
            // Only a real click counts: the tracker page must not be able to change settings by itself.
            if (!ev.isTrusted) return;
            button.disabled = true;
            try {
                if (imported) {
                    await SettingsService.save(undoImport(await SettingsService.load(), imported));
                    imported = null;
                    message.textContent = text('已撤销。导入后又改过的选项保持不变。', 'Undone. Options you changed after the import were left alone.');
                    button.textContent = importLabel;
                    return;
                }
                // Work out the exact result first, so what gets saved is what was confirmed.
                const before = await SettingsService.load();
                const plan = planLegacyImport(readLegacySettingsForm(setting), before);
                const next = SettingsService.migrate({ ...before, ...plan.patch });
                const changes = diffSettings(before, next);
                const skipped = [
                    plan.skippedSites.length
                        ? text(`新版不支持、已跳过的站点：${plan.skippedSites.join('、')}`, `Skipped sites, not supported by the new version: ${plan.skippedSites.join(', ')}`)
                        : '',
                    plan.skippedOptions.length
                        ? text(`没有对应项、未导入的选项：${plan.skippedOptions.map((o) => o[0]).join('、')}`, `Options without a counterpart, not imported: ${plan.skippedOptions.map((o) => o[1]).join(', ')}`)
                        : ''
                ].filter(Boolean);
                if (!changes.length) {
                    message.textContent = [text('没有需要导入的改动。', 'Nothing to import.'), ...skipped].join('\n');
                    return;
                }
                const question = text('把以下设置导入新版 Auto-Feed？', 'Import these settings into the new Auto-Feed?');
                if (!window.confirm(`${question}\n\n${describeChanges(changes, text).join('\n')}`)) return;
                // Another tab may have saved while the dialog was open: apply just the confirmed options.
                const latest = await SettingsService.load();
                const result = SettingsService.migrate({
                    ...latest,
                    ...Object.fromEntries(changes.map((c) => [c.key, c.after]))
                });
                await SettingsService.save(result);
                imported = diffSettings(latest, result);
                message.textContent = [
                    text('导入完成，刷新种子页后生效。', 'Imported. Reload torrent pages to apply.'),
                    ...skipped,
                    text(
                        '远程下载器不会显示在本页，需要按 Alt+S 到「远程推送」里用「导入 JSON」选择原来的配置文件。',
                        'Remote clients are not shown on this page: press Alt+S, open Remote clients and use Import JSON with your original file.'
                    ),
                    text('确认没问题后，请关闭老版脚本，避免两个脚本同时运行。', 'Once it looks right, turn off the original script so the two do not run together.')
                ].join('\n');
                button.textContent = text('撤销导入', 'Undo import');
            } catch (err) {
                console.error('[Auto-Feed] Legacy settings import failed:', err);
                message.textContent = text('导入失败，设置没有改动。', 'Import failed. Your settings were not changed.');
            } finally {
                button.disabled = false;
            }
        });
    }
}
