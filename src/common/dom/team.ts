import { dispatchFormEvents } from './form';

/** Select the release group named in the title, if the site's list has it; otherwise leave the select alone. */
export function matchTeamOption(select: HTMLSelectElement, titleStr: string, mode: 'standard' | 'okpt' | 'muxuege' = 'standard'): void {
    if (!titleStr) return;
    const opts = Array.from(select.options);
    if (mode === 'okpt') {
        const okptTeams: Array<[string, RegExp]> = [
            ['M-team', /-(.*mteam|mpad|tnp|BMDru|MWEB)/i],
            ['CMCT', /-(CMCT|cmctv)/i],
            ['HDSky', /-(hds|.*@HDSky)/i],
            ['CHDBits', /-(CHD|.*@CHDBits)|@CHDWEB/i],
            ['OurBits', /(-Ao|-.*OurBits|-FLTTH|-IloveTV|OurTV|-IloveHD|OurPad|-MGs)$/i],
            ['TTG', /-(WiKi|DoA|.*TTG|NGB|ARiN)/i],
            ['HDChina', /-(HDC)/i],
            ['PterClub', /-(Pter|.*Pter)/i],
            ['HDHome', /(-hdh|.*@HDHome)/i],
            ['PThome', /(-pthome|-pth|.*@pth)/i],
            ['Audiences', /(-Audies|.*@Audies|-ADE|-ADWeb|.*@ADWeb)/i],
            ['PTLGS', /(-PTLGS|.*@PTLGS)/i],
            ['HDDolby', /-DBTV|-QHstudIo|Dream$|.*@dream/i],
            ['FRDS', /-FRDS|@FRDS/i],
            ['Ying', /Ying(WEB|DIY|TV|MV|MUSIC)?$/i],
            ['Red Leaves', /(RLWEB|RLeaves|RLTV|-R²)$/i],
            ['UBits', /@UBits|-UBits|-UBWEB/i],
            ['AGSV', /AGSV(PT|E|WEB|REMUX|Rip|TV|DIY|MUS)?$/i]
        ];
        if (/PandaMoon|HDSpace|HDClub|LCHD/i.test(titleStr)) return;
        for (const [label, re] of okptTeams) {
            if (!re.test(titleStr)) continue;
            const hit = opts.find((o) => new RegExp(label, 'i').test((o.textContent || '').trim()));
            if (hit) {
                select.value = hit.value;
                hit.selected = true;
                dispatchFormEvents(select);
                return;
            }
        }
        return;
    }
    const tail = mode === 'muxuege'
        ? (titleStr.split(/Blu-ray/i).pop() || titleStr)
        : (titleStr.split(/(?:19|20)\d{2}/).pop() || titleStr);
    const tailLower = tail.toLowerCase();
    for (const opt of opts) {
        const label = (opt.textContent || '').trim();
        if (!label || label.length < 2 || /^(请选择|其他|其它|other|none|---)$/i.test(label)) continue;
        if (label === 'DIY' || label === 'REMUX') continue;
        if (!tailLower.includes(label.toLowerCase())) continue;
        if (/PSY|LCHD/.test(tail) && label === 'CHD') continue;
        if (/PandaMoon/.test(tail) && label === 'Panda') continue;
        if (/HDSpace/i.test(tail) && /HDS/i.test(label)) continue;
        if (/HDClub/i.test(tail) && /HDC/i.test(label)) continue;
        if (/REPACK/i.test(tail) && /PACK/i.test(label)) continue;
        select.value = opt.value;
        opt.selected = true;
        dispatchFormEvents(select);
        return;
    }
}
