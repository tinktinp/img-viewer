import { BufferPtr } from '../../asm/BufferPtr';

export const mainTableSize = 1564;

export const backgroundTableOffset = 0x7e_2f30;
export const backgroundTableLen = 8;

// this is a tile map, with 4 pieces per digit
export const backgroundTimerTiles = 0x7e_30d0;
export const aniTable1Offset = 0x7e_d25c;
export const characterInfoTableOffset = 0x7e_d274;
export const bloodColorTable = 0x7e_d414;

export interface BackgroundTableEntry {
    id: number;
    layer0: number;
    layer1: number;
    layer2: number;
    paletteIdx: number;

    unk0: number;
    unk1: number;
    unk2: number;
    width: number;
    height: number;
    unk3: number;
    func: number;
    unk4: number;
    unk5: number;
}

export function getBackgroundTable(buffer: Uint8Array<ArrayBuffer>) {
    const table: BackgroundTableEntry[] = [];

    const ptr = new BufferPtr(buffer);
    ptr.offset = backgroundTableOffset;

    while (!ptr.atEnd() && table.length < backgroundTableLen) {
        const layer0 = ptr.getAndInc32();
        const layer1 = ptr.getAndInc32();
        const layer2 = ptr.getAndInc32();
        const paletteIdx = ptr.getAndInc32();

        const unk0 = ptr.getAndInc32();
        const unk1 = ptr.getAndInc32();
        const unk2 = ptr.getAndInc32();
        const width = ptr.getAndInc32();
        const height = ptr.getAndInc32();
        const unk3 = ptr.getAndInc32();
        const func = ptr.getAndInc32();
        const unk4 = ptr.getAndInc32();
        const unk5 = ptr.getAndIncS32();

        table.push({
            id: table.length,
            layer0,
            layer1,
            layer2,
            paletteIdx,
            //
            unk0,
            unk1,
            unk2,
            width,
            height,
            unk3,
            func,
            unk4,
            unk5,
        });
    }

    // console.log('backgroundTable', table);
    return table;
}

export function makeBackgroundPaletteMap(
    backgroundTable: BackgroundTableEntry[],
) {
    const m = new Map<number, { paletteIdx: number }>();
    for (const bg of backgroundTable) {
        m.set(bg.layer0, { paletteIdx: bg.paletteIdx });
        m.set(bg.layer1, { paletteIdx: bg.paletteIdx });
        m.set(bg.layer2, { paletteIdx: bg.paletteIdx });
    }
    return m;
}

export interface AniTable {
    anitableIndex: number;
    frameIdx: number;
    aniFunc: number;
    frameCount: number;
    keyFrame: number;
    moveId: number;
    unk0xb: number;
    secondaryAniCode: number;
    unk0xd: number;
    unk0xe: number;
    ptr0: number;
    ptr1: number;
}

const aniTableEntrySize = 0x18;
/**
 * The ani table 1 and 2 seem to be the same.
 * For ani table 1, it seems like each one is 91 entries.
 * For 2, it seems variable and much smaller.
 */
export function parseAnitable1(
    view: Uint8Array,
    spritePtr: number,
    len = 91,
): AniTable[] {
    const ptr = new BufferPtr(view, spritePtr - 0x0800_0000);
    const rv = [];

    for (let i = 0; i < len; i++) {
        const frameIdx = ptr.getAndInc32();
        const aniFunc = ptr.getAndInc32();
        const frameCount = ptr.getAndInc();
        const keyFrame = ptr.getAndInc();
        const moveId = ptr.getAndInc();
        const unk0xb = ptr.getAndInc();
        const secondaryAniCode = ptr.getAndInc();
        const unk0xd = ptr.getAndInc();
        const unk0xe = ptr.getAndInc16();
        const ptr0 = ptr.getAndInc32();
        const ptr1 = ptr.getAndInc32();

        rv.push({
            anitableIndex: i,
            frameIdx,
            aniFunc,
            frameCount,
            keyFrame,
            moveId,
            unk0xb,
            secondaryAniCode,
            unk0xd,
            unk0xe,
            ptr0,
            ptr1,
        });
    }
    return rv;
}

export function parseAnitable2s(
    view: Uint8Array,
    charInfoTable: CharInfoTable[],
): Map<CharInfoTable, AniTable[]> {
    const ret = new Map<CharInfoTable, AniTable[]>();

    const sortedCharInfoTable = charInfoTable.toSorted(
        ({ sprite2Ptr: a }, { sprite2Ptr: b }) => {
            if (a > b) return 1;
            if (a === b) return 0;
            return -1;
        },
    );
    sortedCharInfoTable.forEach((c, i) => {
        let len: number;
        if (i < sortedCharInfoTable.length - 1) {
            const c2 = sortedCharInfoTable[i + 1];
            len = (c2.sprite2Ptr - c.sprite2Ptr) / aniTableEntrySize;
            // console.log(`anitable2len(${i}): ${len}`);
        } else {
            len = 5;
        }
        const table = parseAnitable1(view, c.sprite2Ptr, len);
        ret.set(c, table);
    });

    return ret;
}

export const characterNames = [
    'Rain',
    'Reptile',
    'Stryker',
    'Jax',
    'Nightwolf',
    'Jade',
    'Noob Saibot',
    'Sonya',
    'Kano',
    'Mileena',
    'Ermac',
    'Unmasked Sub Zero',
    'Classic Sub Zero',
    'Kung Lao',
    'Sektor',
    'Kitana',
    'Human Smoke',
    'Scorpion',
    'Cyrax',
    'Kabal',
    'Sindel',
    'Smoke',
    'Liu Kang',
    'Shang Tsung',
    'Motaro',
    'Shao Khan',
] as const;
export type CharacterNames =
    | 'Rain'
    | 'Reptile'
    | 'Stryker'
    | 'Jax'
    | 'Nightwolf'
    | 'Jade'
    | 'Noob Saibot'
    | 'Sonya'
    | 'Kano'
    | 'Mileena'
    | 'Ermac'
    | 'Unmasked Sub Zero'
    | 'Classic Sub Zero'
    | 'Kung Lao'
    | 'Sektor'
    | 'Kitana'
    | 'Human Smoke'
    | 'Scorpion'
    | 'Cyrax'
    | 'Kabal'
    | 'Sindel'
    | 'Smoke'
    | 'Liu Kang'
    | 'Shang Tsung'
    | 'Motaro'
    | 'Shao Khan';

export interface CharInfoTable {
    name: CharacterNames;
    mainPaletteIdx: number;
    altPaletteIdx: number;
    sprite1Ptr: number;
    sprite1Idx: number;
    sprite2Ptr: number;
    sprite2Idx: number;
}

export function parseCharInfoTable(view: Uint8Array): CharInfoTable[] {
    const ptr = new BufferPtr(view, characterInfoTableOffset);
    const rv = [];

    for (let i = 0; i < 26; i++) {
        const name = characterNames[i];
        const mainPaletteIdx = ptr.getAndInc32();
        const altPaletteIdx = ptr.getAndInc32();
        const sprite1Ptr = ptr.getAndInc32();
        const sprite1Idx = ptr.dataView.getUint32(
            sprite1Ptr - 0x0800_0000,
            true,
        );
        const sprite2Ptr = ptr.getAndInc32();
        const sprite2Idx = ptr.dataView.getUint32(
            sprite2Ptr - 0x0800_0000,
            true,
        );

        rv.push({
            name,
            mainPaletteIdx,
            altPaletteIdx,
            sprite1Ptr,
            sprite1Idx,
            sprite2Ptr,
            sprite2Idx,
        });
    }

    return rv;
}

export function makeSpriteToCharInfoMap(table: CharInfoTable[]) {
    const m = new Map<number, CharInfoTable>();
    table.forEach((row) => {
        m.set(row.sprite1Idx, row);
        m.set(row.sprite2Idx, row);
    });

    return m;
}

const comboTableOffset = 0x7f_36e4;

const comboTableEntryCount = {
    0: 3, // rain
    1: 3,
    2: 3,
    3: 5,
    4: 3,
    5: 4,
    6: 3,
    7: 4, // sonya
    // kano
    9: 3, // mileena
    10: 3,
    11: 3,
    12: 3,
    13: 4,
    14: 3, // Sektor
    15: 4, // Kitana
    16: 3, // h smoke
    17: 3, // scorpion
    18: 3, // cyrax
    19: 7, // kabal
    20: 3, // sindel
    21: 3, // smoke
    22: 7, // kang
    23: 3, // tsung
};

export function parseComboAniTables(
    view: Uint8Array,
    charTable: CharInfoTable[],
) {
    const ptr = new BufferPtr(view, comboTableOffset);
    const rv = [];
    const spriteToCharInfoMap = new Map<number, CharInfoTable>();

    for (let i = 0; i < 26; i++) {
        const offset = ptr.getAndInc32();
        if (offset > 0x0800_0000) {
            const aniTable = parseAnitable1(
                view,
                offset,
                comboTableEntryCount[i as keyof typeof comboTableEntryCount] ??
                    3,
            );
            for (const ani of aniTable) {
                spriteToCharInfoMap.set(ani.frameIdx, charTable[i]);
            }
            rv.push({
                index: i,
                charTable,
                aniTable,
            });
        }
    }

    return { aniTables: rv, spriteToCharInfoMap };
}
