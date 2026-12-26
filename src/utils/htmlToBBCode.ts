const TEXT_NODE = 3;
const ELEMENT_NODE = 1;
const BOLD_TAGS = new Set(['b', 'strong']);

/** Boilerplate boxes that sites add around every description (kept only if they hold MediaInfo). */
const SITE_NOTICE = /温馨提示|郑重声明|您的保种|商业盈利|相关推荐|自动发布|仅供测试宽带|不用保种|本站仅负责连接|感谢发布者|转载请注意礼节/;
const MEDIA_INFO = /Unique ID|Complete name|DISC INFO|Disc Title|Disc Label|\.MPLS|RELEASE.NAME/i;

const SUMMARY_TABLE_SITES = new Set(['PTer', 'FRDS', 'Audiences']);

/** Convert a description to BBCode. `site` turns on that site's line-break quirks. */
export function htmlToBBCode(element: Element | null, site?: string): string {
    if (!element) return '';
    const host = typeof window !== 'undefined' ? window.location?.hostname || '' : '';
    return walk(element, { host, site });
}

interface WalkContext {
    host: string;
    site?: string;
}

function toHexColor(color: string): string {
    const rgb = color.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
    if (!rgb) return color;
    return `#${rgb.slice(1).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}`;
}

/** Surround non-empty content with a tag; empty content needs no markup. */
function wrap(tag: string, content: string, value = ''): string {
    if (!content.trim()) return content;
    return `[${tag}${value ? `=${value}` : ''}]${content}[/${tag}]`;
}

function quote(content: string, title = ''): string {
    return wrap('quote', content.trim(), title.trim());
}

function imageUrl(el: Element): string {
    const lazy = el.getAttribute('data-src') || el.getAttribute('data-original') || '';
    // `src` as a property is absolute; the attribute may be relative to the source site.
    const loaded = (el as HTMLImageElement).src || el.getAttribute('src') || '';
    const raw = lazy.trim() || (/^data:/i.test(loaded) ? '' : loaded);
    if (!raw || /^https?:/i.test(raw)) return raw;
    try {
        return new URL(raw, el.ownerDocument?.baseURI).href;
    } catch {
        return raw;
    }
}

function applyStyles(el: HTMLElement, content: string): string {
    const style = el.style;
    if (!style) return content;
    let out = content;
    if (style.fontWeight === 'bold' || Number(style.fontWeight) >= 700) out = wrap('b', out);
    if (style.fontStyle === 'italic') out = wrap('i', out);
    if (/underline/.test(style.textDecoration || '')) out = wrap('u', out);
    if (style.color) out = wrap('color', out, toHexColor(style.color));
    return out;
}

function walk(node: Node, ctx: WalkContext): string {
    if (node.nodeType === TEXT_NODE) return node.textContent || '';
    if (node.nodeType !== ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const { host } = ctx;
    if (['script', 'style', 'legend'].includes(tag)) return '';

    const has = (name: string) => el.classList?.contains(name) === true;
    const children = () => Array.from(el.childNodes).map((child) => walk(child, ctx)).join('');

    if (BOLD_TAGS.has(tag)) return wrap('b', children());

    switch (tag) {
        case 'i':
        case 'em':
            return wrap('i', children());
        case 'u':
            return wrap('u', children());
        case 's':
        case 'strike':
            return wrap('s', children());
        case 'img': {
            const src = imageUrl(el);
            return !src || /pic\/hdl\.gif/.test(src) ? '' : `[img]${src}[/img]`;
        }
        case 'a': {
            const content = children();
            const raw = (el.getAttribute('href') || '').trim();
            if (!content.trim() || !raw || /^(#|javascript:)/i.test(raw)) return content;
            return `[url=${(el as HTMLAnchorElement).href || raw}]${content}[/url]`;
        }
        case 'font': {
            let content = applyStyles(el, children());
            const color = el.getAttribute('color');
            const size = el.getAttribute('size');
            const face = el.getAttribute('face');
            if (color) content = wrap('color', content, color);
            if (size) content = wrap('size', content, size);
            if (face) content = wrap('font', content, face);
            return content;
        }
        case 'fieldset':
        case 'blockquote': {
            const text = el.textContent || '';
            const notice = tag === 'fieldset' ? SITE_NOTICE : /勿作商用/;
            if (notice.test(text) && !MEDIA_INFO.test(text)) return '';
            return tag === 'blockquote' && /hudbt/i.test(host) ? children() : quote(children());
        }
        case 'code':
        case 'pre':
            return wrap('code', children());
        case 'br': {
            // NexusPHP writes `<br />` followed by a line feed: count that pair as one line break.
            const next = el.nextSibling;
            return next?.nodeType === TEXT_NODE && /^[ \t]*\r?\n/.test(next.textContent || '') ? '' : '\n';
        }
        case 'table': {
            if (/u2\.dmhy/i.test(host)) return '';
            if (/nexushd/i.test(host) && has('mediainfotabletable')) return '';
            // These sites draw a MediaInfo summary table next to the full report.
            if (SUMMARY_TABLE_SITES.has(ctx.site || '') && /^\s*General/i.test(el.textContent || '') && !MEDIA_INFO.test(el.textContent || '')) return '';
            return /totheglory|bwtorrents/i.test(host) ? quote(children()) : children();
        }
        case 'td':
            return /此处包含部分隐藏内容/.test(el.textContent || '') ? '' : applyStyles(el, children());
        case 'li':
            return `[*]${children()}\n`;
        case 'ul':
        case 'ol':
            return `\n${children()}\n`;
        case 'p':
            if (/totheglory/i.test(host)) return '';
            // CMCT wraps every line of its film info in one of these.
            if (has('peer')) return `${children()}\n`;
            return /hdroute/i.test(host) && has('quoted') ? quote(children()) : `\n${applyStyles(el, children())}\n`;
        case 'div': {
            // NexusPHP code box: a "代码" title bar followed by the content.
            if (has('codetop') || el.id === 'formatMediainfo') return '';
            // Audiences: a card with a title bar, a summary panel and the original report. Keep the report.
            if (has('mi-card')) {
                const raw = el.querySelector('.mi-card__raw');
                return raw ? `\n${quote(walk(raw, ctx).replace(/\[\/?(?:font|size|color)[^\]]*\]/gi, ''))}\n` : '';
            }
            if (has('codemain')) {
                const content = children();
                return el.querySelector('table, fieldset') ? `\n${content}\n` : `\n${quote(content)}\n`;
            }
            if (/npupt/i.test(host) && has('well') && has('small')) return '';
            if (/digitalcore/i.test(host) && has('quoted')) return quote(children());
            if (/nexushd/i.test(host) && has('spoiler')) {
                const head = (el.querySelector('.spoiler_head')?.textContent || '').trim();
                const body = el.querySelector('.spoiler_body');
                return body ? quote(walk(body, ctx), head === '隐藏内容' ? '' : head) : '';
            }
            return `\n${applyStyles(el, children())}\n`;
        }
        default:
            return applyStyles(el, children());
    }
}
