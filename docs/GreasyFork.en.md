# Auto-Feed｜PT Cross-Site Torrent Assistant (Refactored)

Current refactored source: <https://github.com/Gawain12/auto_feed_js/tree/refactor-dev>

Original project’s mainline: <https://github.com/tomorrow505/auto_feed_js/tree/dev>

Auto-Feed helps prepare a torrent release for another supported tracker. From a torrent details page, choose a destination; the script carries over the torrent file and available metadata, screenshots and media information, then fills fields supported by that destination. On the upload page, check for duplicates, review and edit the prefilled content, and submit only when you are ready.

Many users know Auto-Feed from the original script by tomorrow505. This refactor was developed together with the original author to make the familiar cross-site workflow easier to maintain and extend. It organizes tracker adapters, metadata extraction, form filling, image tools and remote-client features into clearer modules. Support and available fields vary by site, and some smaller trackers and edge cases are still being adapted. When reporting a problem, include the source and destination tracker names; do not share passkeys or client credentials.

## Moving settings from the original Auto-Feed

1. Install this version and keep **both** the original and the new script enabled in Tampermonkey.
2. On any torrent page, click **脚本设置** (script settings) in the original forwarding bar.
3. Click the green **Import into the new Auto-Feed** button at the top of that page (shown in Chinese as 导入到新版 Auto-Feed), review the listed changes and confirm.
4. Reload a torrent page to check, then **turn off the original script** so the two do not run together.

Remote clients are imported separately: press **Alt+S**, open Remote clients and use Import JSON with your original file. Import before deleting the original script, because its settings usually cannot be recovered afterwards.

If nothing appears on tracker pages after installing: right-click the Tampermonkey icon, choose Manage Extension, turn on **Allow User Scripts**, then reload the page.

## Main features

- **Cross-site forwarding & smart site filtering:** Choose a destination from a source torrent page to prepare its upload form. The forwarding bar automatically separates music, movie, TV, book, and game trackers by default (keeping `PTP ↔ BTN` miniseries overlap), with a one-click toggle to reveal other sites.
- **Music trackers & CD `.log` forwarding:** Full two-way support across `RED`, `OPS`, `DIC`, and `OpenCD` (including automatic single/multi-disc CD rip `.log` transfer), plus `jpop` and `lztr` as source sites.
- **Duplicate checks and quick search:** Open a destination’s duplicate-search page or use quick-search links for commonly used trackers. Check the results before uploading.
- **Metadata assistance:** Organize titles, descriptions, IMDb, Douban, PTGen, and common release fields, plus one-click BBCode copy on Douban movie pages.
- **Image tools:** Extract and preview image URLs or BBCode, resolve supported thumbnail links, replace text, and prepare images for supported hosts. Follow the image rules of the destination tracker.
- **English UI & site catalog:** Open **Settings** or press **Alt+S** to switch between Chinese and English, toggle optional page enhancers, and search/enable sites (untested legacy sites are collapsed under **Experimental** by default). Click **Save** to apply your changes.
- **Remote clients:** Configure qBittorrent, Transmission or Deluge and name download directories. On a torrent details page, choose a client and directory in the sidebar to send the torrent manually; verification options are available. Uploading does not automatically send or seed the release.
- **Download after upload:** An optional setting downloads the destination’s `.torrent` file after a forwarded upload succeeds. This is separate from manually sending a torrent through the sidebar.

## Site-specific examples

Trackers have different fields, image rules and upload flows. On Tik (`cinematik.net`) and Hostik, upload helper controls always appear in English: the upload form fills the title and description template while keeping images blank so you can click **Prepare images for Hostik**, upload there, and paste the generated BBCode back. The script never submits the upload for you.

For Tik’s `Film Aspect Ratio` field, Auto-Feed tries IMDb and Wikidata automatically; if IMDb blocks background fetching, click **Fetch ratio from IMDb** right above the description box to read and fill only the aspect-ratio line.

## Recent Changes

Full release notes are available on [GitHub Releases](https://github.com/Gawain12/auto_feed_js/releases) and in [CHANGELOG.md](https://github.com/Gawain12/auto_feed_js/blob/refactor-dev/CHANGELOG.md).

### v5.2.4
- Fix cast lists merged onto one line and extra blank lines when forwarding from CMCT (introduced in v5.2.3).
- Fix the Cantonese tag being ticked by mistake and MediaInfo summary text ending up in descriptions when forwarding from PTer; support the new Audiences details page.
- Keep `DDP` in titles when forwarding to CMCT.

### v5.2.3
- Export and import all settings, drag sites to reorder them, and open all favorite sites in one click.
- Fill the site-specific tags of 60+ Chinese trackers, and correct how descriptions, MediaInfo, screenshots, titles and dropdowns are filled.
- Fix the torrent not being downloaded automatically after publishing.

### v5.2.2
- Added one-click import of settings from the original Auto-Feed.
- Fixed the PTP group name position "Before" having no effect; CHD now supports regional backup domains.

### v5.2.1
- Security fix: saving settings no longer exposes them to the current web page. All users should update.
- TV releases now open the TV upload form on AvistaZ / CinemaZ / PrivateHD; fixed single episodes detected as season packs and autofill overwriting manual edits.

### v5.2.0
- **+126 new trackers (155 total)**: Live-verified two-way music forwarding across `RED`, `OPS`, `DIC`, and `OpenCD` (with single/multi-disc CD `.log` transfer); added and verified `BTN`, `AvistaZ` / `CinemaZ` / `PrivateHD`, `CG`, `HDT`, `FileList`, `bib`, `jpop`, `lztr`, plus `HDChina`, `PThome`, `BTSchool`, `HDArea`, `HDTime`, `HDDolby`, `TCCF`, `HDfans`, `TLFbits`, and `FRDS`. Aligned all active legacy trackers (110 untested smaller sites stay collapsed under Experimental).
- **Smart content-domain filtering**: Automatically isolates music, movie, TV, book, and game sites in the forwarding bar (preserving `PTP ↔ BTN` miniseries overlap) with one-click expand.
- **Flow & stability fixes**: Fixed foreign-to-CN PTGen handoff, `CMCT` editor/field duplication, and 4K Dolby Vision UHD discs misdetected as `1080p`; switched Settings to explicit click-to-save and reduced false-positive exclusive warnings for site-specific notices like `禁转至PTT`.

### v5.1.1
- Fixed the missing remote-push sidebar on Gazelle trackers such as GPW, RED, OPS, and DIC (now matches `action=download&id=...` torrent links).
- Fixed remote-push sidebar positioning, narrow/flickering path submenus, stale cross-page cache fallback, and response validation for torrent downloads and qBittorrent / Transmission pushes.
- Added SPA route-change detection (e.g., M-Team) so forwarding tools and the remote-push sidebar mount without manual refreshes; improved download-link and detail-page detection on Unit3D, BHD mirror domains, and PrivateHD.
- Fixed double-escaped regex bugs affecting PTP title scoring, Unit3D season/episode parsing, English anonymous upload labels, BHD thumbnails, PTer BDInfo blocks, and the image toolbox URL extractor.

## Screenshots

The examples below include a general tools view and one live tracker-page example. Other previews use example data and client addresses; no real upload was submitted and no client transfer was started. Tracker themes and layouts may differ.

### General tools

![English torrent-page forwarding tools and quick search](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/quick-tools.en.jpg)

![Site selection](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/sites.en.jpg)

![Image tools](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/image_tools.en.jpg)

![Remote client sidebar and named directories](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/remote-sidebar.en.jpg)

![File verification choice before sending to a remote client](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/remote-verify.en.jpg)

![qBittorrent, Transmission and Deluge settings with example addresses](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/remote-clients.en.jpg)

![Optional features and post-upload torrent download settings](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/settings.en.jpg)

### Examples from individual tracker pages

![Example tracker page with destination choices and duplicate-search links](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/ptp-source-toolbar-en.png)

![Hostik image block with a full-size cover and linked screenshot thumbnails](https://raw.githubusercontent.com/Gawain12/auto_feed_js/refactor-dev/docs/images/hostik-bbcode.en.jpg)
