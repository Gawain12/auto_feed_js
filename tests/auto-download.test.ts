import test from 'node:test';
import assert from 'node:assert/strict';
import { isUploadLikeUrl, pickPublishedDownloadLink } from '../src/common/rules/pages';

const pick = (page: string, ...hrefs: string[]) => pickPublishedDownloadLink(hrefs.map((href) => ({ href, text: '' })), page);

test('the page a site lands on after publishing is not an upload page', () => {
    assert.equal(isUploadLikeUrl('https://13city.org/details.php?id=5&uploaded=1'), false);
    for (const url of ['https://x.org/upload.php', 'https://x.org/takeupload.php', 'https://hd-space.org/index.php?page=upload', 'https://x.org/torrents/create?category_id=1', 'https://avistaz.to/upload/tv']) {
        assert.equal(isUploadLikeUrl(url), true, url);
    }
});

test('the published torrent is downloaded, never another one', () => {
    // NexusPHP lists sibling releases on the same page.
    assert.equal(pick('https://n.org/details.php?id=5&uploaded=1', 'index.php', 'download.php?id=9', 'download.php?id=5&passkey=x'), 'https://n.org/download.php?id=5&passkey=x');
    assert.equal(pick('https://n.org/details.php?id=5&uploaded=1', 'index.php', 'forums.php?id=5'), null);
    assert.equal(pick('https://n.org/details.php?id=5', 'download.php?id=8', 'download.php?id=9'), null);
    assert.equal(pick('https://hdbits.org/details.php?id=5&uploaded=1', '/download.php/A.2024-X.torrent?id=5&passkey=x'), 'https://hdbits.org/download.php/A.2024-X.torrent?id=5&passkey=x');
    assert.equal(pick('https://karagarga.in/details.php?id=5&uploaded=1', '/down.php/5/a.torrent'), 'https://karagarga.in/down.php/5/a.torrent');
    assert.equal(pick('https://totheglory.im/details.php?id=5&uploaded=1', '/dl/5/123'), 'https://totheglory.im/dl/5/123');
    assert.equal(pick('https://blutopia.cc/torrents/download_check/5', 'https://blutopia.cc/torrents/download/5'), 'https://blutopia.cc/torrents/download/5');
    assert.equal(pick('https://avistaz.to/torrent/5-a-b', 'https://avistaz.to/download/torrent/5-a-b.torrent'), 'https://avistaz.to/download/torrent/5-a-b.torrent');
    // Gazelle: `id` is the group, so take the named torrent or else the newest.
    const group = ['torrents.php?action=download&id=70&authkey=a', 'torrents.php?action=download&id=72&authkey=a', 'torrents.php?action=download&id=71&authkey=a'];
    assert.match(pick('https://passthepopcorn.me/torrents.php?id=5&torrentid=71', ...group)!, /id=71&/);
    assert.match(pick('https://broadcasthe.net/torrents.php?id=5', ...group)!, /id=72&/);
});

test('another torrent or a listing is never taken for the published one', () => {
    assert.equal(pick('https://n.org/details.php?id=5&uploaded=1', 'download.php?id=9'), null);
    assert.equal(pick('https://n.org/torrents.php', 'download.php?id=8', 'download.php?id=9'), null);
    assert.equal(pick('https://n.org/torrents.php?search=x', 'download.php?id=9'), null);
});

test('AvistaZ detail pages are matched by the id in their path', () => {
    assert.equal(pick('https://avistaz.to/torrent/5-film-1080p', 'https://avistaz.to/download/torrent/9'), null);
});
