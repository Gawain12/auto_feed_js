import test from 'node:test';
import assert from 'node:assert/strict';
import { htmlToBBCode } from '../src/utils/htmlToBBCode';

/** Just enough DOM for the converter: `h('p.peer', …children)`; strings are text nodes. */
const h = (spec: string, ...children: any[]): any => {
    const [tag, ...classes] = spec.split('.');
    const nodes = children.map((c) => (typeof c === 'string' ? { nodeType: 3, textContent: c } : c));
    nodes.forEach((n, i) => { n.nextSibling = nodes[i + 1] || null; });
    const el: any = {
        nodeType: 1, tagName: tag.toUpperCase(), id: '', childNodes: nodes, style: {},
        classList: { contains: (name: string) => classes.includes(name) },
        getAttribute: () => null,
        get textContent() { return nodes.map((n) => n.textContent).join(''); },
        querySelector(selector: string): any {
            for (const n of nodes) {
                if (n.nodeType !== 1) continue;
                if (selector.split(',').some((s) => { const t = s.trim(); return t.startsWith('.') ? n.classList.contains(t.slice(1)) : n.tagName === t.toUpperCase(); })) return n;
                const deep = n.querySelector(selector);
                if (deep) return deep;
            }
            return null;
        }
    };
    return el;
};
const br = () => h('br');

test('CMCT film info keeps one line per field and per name', () => {
    const info = h('artical',
        h('p.peer', '◎片　　长　35分钟'), h('p.peer', '◎主　　演　A'), '　　B', br(), '　　C', br(), br(),
        h('p.peer', '◎简　　介'), '　　text');
    assert.equal(htmlToBBCode(info, 'CMCT').trim(), '◎片　　长　35分钟\n◎主　　演　A\n　　B\n　　C\n\n◎简　　介\n　　text');
});

test('the MediaInfo summary table is dropped only where the full report is next to it', () => {
    const table = () => h('div', 'intro', h('table.table', h('td', 'General'), h('td', 'Container: MPEG-4')));
    assert.doesNotMatch(htmlToBBCode(table(), 'PTer'), /Container/);
    assert.match(htmlToBBCode(table(), 'HDSky'), /Container/);
    assert.match(htmlToBBCode(h('table', h('td', 'General\nUnique ID : 1')), 'PTer'), /Unique ID/);
});

test('an Audiences card gives only the original report, as a quote', () => {
    const card = h('div.mi-card',
        h('div.mi-card__head', 'BDInfo · name'),
        h('div.mi-card__panel', 'summary text'),
        h('div.mi-card__panel', h('div.mi-card__raw', 'General', br(), 'Unique ID : 1')));
    assert.equal(htmlToBBCode(card, 'Audiences').trim(), '[quote]General\nUnique ID : 1[/quote]');
});
