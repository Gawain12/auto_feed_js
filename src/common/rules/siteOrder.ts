/** Sort sites by the user's order. Sites missing from it (e.g. added by an update) keep their order at the end. */
export function sortBySiteOrder<T extends { name: string }>(sites: readonly T[], order?: readonly string[] | null): T[] {
    if (!order?.length) return sites.slice();
    const rank = new Map(order.map((name, i) => [name, i]));
    const at = (site: T) => rank.get(site.name) ?? order.length;
    return sites.slice().sort((a, b) => at(a) - at(b));
}

/** Drop `name` onto `target`: it takes that slot, and the sites in between shift towards the gap. */
export function moveSite(order: readonly string[], name: string, target: string): string[] {
    const from = order.indexOf(name);
    const to = order.indexOf(target);
    if (from < 0 || to < 0 || from === to) return order.slice();
    const next = order.slice();
    next.splice(from, 1);
    next.splice(to, 0, name);
    return next;
}
