// URL classification helpers shared by engines (no DOM access).

/** Last path segment, lowercased: `/foo/details.php` -> `details.php`. */
export function pageName(url: URL): string {
    return (url.pathname || '').split('/').pop()?.toLowerCase() || '';
}

/** True when the URL's last path segment is one of `names` (case-insensitive). */
export function isPage(url: URL, ...names: string[]): boolean {
    const current = pageName(url);
    return names.some((name) => name.toLowerCase() === current);
}

/** `?id=123` style detail query. Matches `torrentid=` too, like the legacy checks. */
export function hasIdQuery(url: URL): boolean {
    return /id=\d+/i.test(url.search || '');
}

export function hasTorrentIdQuery(url: URL): boolean {
    return /torrentid=\d+/i.test(url.search || '');
}

/**
 * Generic single-torrent detail pages: NexusPHP `details.php?id=`, Unit3D `/torrents/123`,
 * MTeam `/detail/123`. Forum threads (`/forums/topics/…`) and other pages without a torrent
 * must not match, or the forward UI is injected where there is nothing to forward.
 */
export function isGenericDetailPage(url: URL): boolean {
    const path = url.pathname || '';
    return (
        (isPage(url, 'details.php', 'detail.php') && hasIdQuery(url)) ||
        /\/torrents?\/\d+(?:[\/-]|$)/i.test(path) ||
        /\/detail\/\d+(?:\/|$)/i.test(path)
    );
}

/**
 * Upload / offer / create pages where a forwarded fill may happen.
 * `details.php?id=1&uploaded=1` is where NexusPHP lands after publishing: a detail page.
 */
export function isUploadLikeUrl(url: string): boolean {
    return /upload(?!ed=)|offer|torrents\/create|torrents\/upload|torrent\/upload|torrents\/add|upload\.php|p_torrent\/video_upload|#\/torrent\/add|\/torrent\/add/i.test(url);
}

/** Whether a link carries exactly this torrent id (`id=123` must not match `id=1234`). */
export function hrefHasTorrentId(href: string | null | undefined, id: string): boolean {
    return !!id && new RegExp(`(?:[?&;][\\w-]*=|/)${id}(?!\\w)`, 'i').test(href || '');
}

export interface DownloadLink {
    href: string;
    text: string;
}

/**
 * The .torrent link of the release just published, among the links of the page the site landed on.
 * Prefers the torrent id in the page URL. Gazelle groups list every release of a title without saying
 * which one is new, so the highest id wins there.
 */
export function pickPublishedDownloadLink(links: readonly DownloadLink[], pageUrl: string): string | null {
    const page = new URL(pageUrl);
    const candidates = links.flatMap((link) => {
        let url: URL;
        try { url = new URL(link.href, page); } catch { return []; }
        const path = url.pathname;
        const isDownload =
            /\/(?:download|down)\.php(?:\/|$)/i.test(path) ||
            /\/dl\/\d+/i.test(path) ||
            /\/(?:torrents?\/)?download\/(?:torrent\/)?[^/]*\d+/i.test(path) ||
            /\.torrent$/i.test(path) ||
            (/^action=download$/i.test(url.search.match(/action=[^&]*/i)?.[0] || '') && /[?&]id=\d+/.test(url.search));
        if (!isDownload || url.host !== page.host) return [];
        const id = Number(url.search.match(/[?&](?:torrent)?id=(\d+)/i)?.[1] || path.match(/\/(\d+)(?=[./]|$)/)?.[1] || path.match(/\.(\d+)$/)?.[1] || 0);
        return [{ href: url.href, id }];
    });
    if (!candidates.length) return null;

    const torrentId = page.search.match(/[?&]torrentid=(\d+)/i)?.[1];
    if (torrentId) return candidates.find((c) => c.id === Number(torrentId))?.href || null;
    const pageId = page.search.match(/[?&]id=(\d+)/i)?.[1] || page.pathname.match(/(\d+)\/?$/)?.[1] || page.pathname.match(/\/torrents?\/(\d+)-/i)?.[1];
    const isGroup = /\/torrents\.php$/i.test(page.pathname);
    // Without an id `torrents.php` is a listing, not the release just published.
    if (isGroup && !pageId) return null;
    if (!isGroup && pageId) {
        const own = candidates.find((c) => c.id === Number(pageId));
        if (own) return own.href;
    }
    if (isGroup) return candidates.reduce((a, b) => (b.id > a.id ? b : a)).href;
    // Another release's link is worse than none.
    const unnamed = pageId ? candidates.filter((c) => !c.id) : candidates;
    return new Set(unnamed.map((c) => c.href)).size === 1 ? unnamed[0].href : null;
}
