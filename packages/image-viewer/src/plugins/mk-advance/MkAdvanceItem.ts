/** biome-ignore-all lint/style/noNonNullAssertion: <explanation> */
import { BufferPtr } from '../../asm/BufferPtr';
import { BasePluginItem, type PluginItem } from '../../plugin';
import {
    assembleQuarters,
    assembleTiles,
    fourToEight,
    handleImagesWithTileMaps,
    imageParseMeta,
    type Meta,
    makeMkAdvanceElementImage,
    type PaletteSource,
    unlzss,
} from './MkAdvanceElementImage';
import {
    type MkAdvanceElementPalette,
    makeMkAdvanceElementPalette,
} from './MkAdvanceElementPalette';
import type { MkAdvancePlugin } from './MkAdvancePlugin';
import { spriteToPalette } from './spriteToPalette';
import {
    decodeTheRest,
    type UncompressRLEBlocksResult,
    uncompressRLEBlocks,
} from './uncompress/uncompressRLEBlocks';
import {
    type BackgroundTableEntry,
    type CharInfoTable,
    getBackgroundTable,
    makeBackgroundPaletteMap,
    makeSpriteToCharInfoMap,
    parseAnitable1,
    parseAnitable2s,
    parseCharInfoTable,
    parseComboAniTables,
} from './utils';

export interface MkAdvanceItemProps {
    id: string;
    label: string;
    file: File;
    plugin: MkAdvancePlugin;
    mainTableIdxStart: number;
    mainTableItemCount: number;
}

export class MkAdvanceItem
    extends BasePluginItem
    implements PluginItem, MkAdvanceItemProps
{
    id: string;
    label: string;
    file: File;
    plugin: MkAdvancePlugin;
    mainTableIdxStart: number;
    mainTableItemCount: number;

    constructor(props: MkAdvanceItemProps) {
        super();
        this.id = props.id;
        this.label = props.label;
        this.plugin = props.plugin;
        this.file = props.file;
        this.mainTableIdxStart = props.mainTableIdxStart;
        this.mainTableItemCount = props.mainTableItemCount;
    }

    async loadElements() {
        this.dispatchElementsLoaded([
            {
                type: 'section',
                id: 'images',
                sectionId: 'root',
                name: 'Images',
            },
            {
                type: 'section',
                id: 'palettes',
                sectionId: 'root',
                name: 'Palettes',
            },
        ]);

        const buffer = new Uint8Array(await this.file.arrayBuffer());

        const mainTable = getMainTable(buffer);
        const backgroundTable = getBackgroundTable(buffer);
        const backgroundPaletteMap = makeBackgroundPaletteMap(backgroundTable);
        const charInfoTable = parseCharInfoTable(buffer);
        const spriteToCharInfoMap = makeSpriteToCharInfoMap(charInfoTable);
        charInfoTable.forEach((charInfo) => {
            const aniTable = parseAnitable1(buffer, charInfo.sprite1Ptr);
            aniTable.forEach((ani, _aniIdx) => {
                if (!spriteToCharInfoMap.has(ani.frameIdx)) {
                    spriteToCharInfoMap.set(ani.frameIdx, charInfo);
                }
            });
        });
        const anitable2Map = parseAnitable2s(buffer, charInfoTable);
        const spriteToCharInfoMap2 = new Map<number, CharInfoTable>();
        anitable2Map.entries().forEach(([charInfo, t]) => {
            t.forEach((ani) => {
                if (!spriteToCharInfoMap2.has(ani.frameIdx)) {
                    spriteToCharInfoMap2.set(ani.frameIdx, charInfo);
                }
            });
        });

        const {
            // aniTables: comboAniTables,
            spriteToCharInfoMap: comboSpriteToCharInfoMap,
        } = parseComboAniTables(buffer, charInfoTable);

        // console.log(mainTable);

        const paletteMap = new Map<number, MkAdvanceElementPalette>();

        const paletteElements = mainTable.flatMap((entry, mainTableIndex) => {
            if (entry.size === 512) {
                const paletteElement = makeMkAdvanceElementPalette({
                    item: this,
                    paletteView: buffer.subarray(
                        entry.offset,
                        entry.offset + entry.size,
                    ),
                    mainTableIndex,
                });
                paletteMap.set(mainTableIndex, paletteElement);
                return [paletteElement];
            }
            return [];
        });

        this.dispatchElementsLoaded(paletteElements);

        const paletteState = {
            spriteToCharInfoMap,
            spriteToCharInfoMap2,
            comboSpriteToCharInfoMap,
            backgroundPaletteMap,
            backgroundTable,
            paletteMap,
            lastPaletteIdx: 0,
        };

        const imageElements = mainTable.flatMap((entry, mainTableIndex) => {
            if (
                mainTableIndex >= this.mainTableIdxStart &&
                mainTableIndex <
                    this.mainTableIdxStart + this.mainTableItemCount &&
                entry.size !== undefined &&
                entry.size > 0 &&
                entry.size !== 512
            ) {
                const { paletteId, paletteSource, charInfo, backgroundInfo } =
                    findPaletteForImage(mainTableIndex, paletteState);

                const imageView = buffer.subarray(
                    entry.offset,
                    entry.offset + entry.size,
                );
                const meta = imageParseMeta(imageView, mainTableIndex);
                if (meta.type === 16) {
                    const imageElements = handleType16({
                        item: this,
                        imageView,
                        mainTableIndex,
                        meta,
                        paletteMap,
                        paletteId,
                        paletteSource,
                        charInfo,
                        backgroundInfo,
                    });

                    return imageElements;
                } else {
                    let data: Uint8Array;

                    if (
                        meta.type === 23 ||
                        meta.type === 11 ||
                        meta.type === 12
                    ) {
                        data = handleImagesWithTileMaps(imageView, meta);
                    } else if (meta.type === 2 || meta.type === 8) {
                        data = imageView.subarray(16);
                        if (meta.type === 2) {
                            data = fourToEight(data);
                        }
                        data = assembleTiles(data, {
                            columns: Math.ceil(meta.width / 8),
                        });
                        if (data.byteLength > meta.width * meta.height) {
                            data = data.subarray(0, meta.width * meta.height);
                        }
                    } else {
                        data = imageView.subarray(16);
                    }

                    return [
                        makeMkAdvanceElementImage({
                            item: this,
                            sectionId: 'images',
                            mainTableIndex,
                            meta,
                            imageView: data,
                            palette: paletteMap.get(paletteId)!,
                            paletteSource,
                            charInfo,
                            backgroundInfo,
                        }),
                    ];
                }
            } else if (entry.size === 512) {
                paletteState.lastPaletteIdx = mainTableIndex;
            }
            return [];
        });

        this.dispatchElementsLoaded(imageElements);

        this.dispatchElementsFinishedLoading();
    }
}

function findPaletteForImage(
    mainTableIndex: number,
    paletteState: {
        spriteToCharInfoMap: Map<number, CharInfoTable>;
        spriteToCharInfoMap2: Map<number, CharInfoTable>;
        comboSpriteToCharInfoMap: Map<number, CharInfoTable>;
        backgroundPaletteMap: Map<number, { paletteIdx: number }>;
        backgroundTable: BackgroundTableEntry[];
        paletteMap: Map<number, MkAdvanceElementPalette>;
        lastPaletteIdx: number;
    },
) {
    const {
        spriteToCharInfoMap,
        spriteToCharInfoMap2,
        comboSpriteToCharInfoMap,
        backgroundPaletteMap,
        backgroundTable,
        paletteMap,
        lastPaletteIdx,
    } = paletteState;
    let paletteSource: PaletteSource;
    const charInfo = spriteToCharInfoMap.get(mainTableIndex);
    const charInfo2 = spriteToCharInfoMap2.get(mainTableIndex);

    let backgroundInfo: BackgroundTableEntry | undefined;
    const comboTableCharInfo = comboSpriteToCharInfoMap.get(mainTableIndex);

    let paletteId: number;

    if (mainTableIndex in spriteToPalette) {
        paletteSource = 'spriteToPalette';
        const paletteIds =
            spriteToPalette[mainTableIndex as keyof typeof spriteToPalette];
        paletteId = Array.isArray(paletteIds) ? paletteIds[0] : paletteIds;
    } else if (comboTableCharInfo !== undefined) {
        paletteSource = 'comboAniTable';
        paletteId = comboTableCharInfo.mainPaletteIdx;
    } else if (backgroundPaletteMap.has(mainTableIndex)) {
        paletteSource = 'backgroundTable';
        const paletteInfo = backgroundPaletteMap.get(mainTableIndex)!;
        paletteId = paletteInfo.paletteIdx;
        backgroundInfo = backgroundTable.find((bg) => {
            return (
                mainTableIndex === bg.layer0 ||
                mainTableIndex === bg.layer1 ||
                mainTableIndex === bg.layer2
            );
        });
    } else if (charInfo) {
        paletteId = charInfo.mainPaletteIdx;
        paletteSource = 'aniTable1';
    } else if (charInfo2 !== undefined) {
        paletteId = charInfo2.mainPaletteIdx;
        paletteSource = 'aniTable2';
    } else if (paletteMap.has(mainTableIndex + 1)) {
        paletteId = mainTableIndex + 1;
        paletteSource = 'mainTableOrderNext';
    } else {
        paletteSource = 'mainTableOrder';
        paletteId = lastPaletteIdx;
    }

    if (paletteId) {
        paletteState.lastPaletteIdx = paletteId;
    }
    return {
        paletteId,
        paletteSource,
        charInfo: charInfo ?? charInfo2 ?? comboTableCharInfo,
        backgroundInfo,
    };
}

interface HandleType16Args {
    item: MkAdvanceItem;
    imageView: Uint8Array;
    mainTableIndex: number;
    meta: Meta;
    paletteMap: Map<number, MkAdvanceElementPalette>;
    paletteId: number;
    paletteSource: PaletteSource;
    charInfo?: CharInfoTable;
    backgroundInfo?: BackgroundTableEntry;
}

function handleType16({
    item,
    imageView,
    mainTableIndex,
    meta,
    paletteMap,
    paletteId,
    paletteSource,
    charInfo,
    backgroundInfo,
}: HandleType16Args) {
    // const compressedSize = imageView.byteLength;
    imageView = unlzss(imageView) as Uint8Array<ArrayBuffer>;

    const uncompressedSize = imageView.byteLength;
    const width = 8;
    meta.width = width;
    meta.height = Math.ceil(uncompressedSize / width);

    const elements = [];

    const uncompressRLEBlocksResult: UncompressRLEBlocksResult =
        uncompressRLEBlocks(imageView);
    decodeTheRest(imageView, uncompressRLEBlocksResult, meta);

    const unRLEResults = uncompressRLEBlocksResult.uncompressedImages;

    for (const unRLEResult of unRLEResults) {
        const imageView = unRLEResult.buffer;

        const unRLESize = imageView.byteLength;

        const width = 64 * 2;
        meta.width = width;
        meta.height = Math.ceil(unRLESize / width);

        let imageViewUntiled = assembleTiles(imageView.subarray(0));
        imageViewUntiled = assembleQuarters(imageViewUntiled);

        const imageViewUntiledPadded = new Uint8Array(
            Math.max(imageViewUntiled.byteLength, meta.width * meta.height),
        );
        imageViewUntiledPadded.set(imageViewUntiled);

        elements.push(
            makeMkAdvanceElementImage({
                item,
                sectionId: 'images',
                mainTableIndex,
                subimageOffset: unRLEResult.offset,
                meta,
                // imageView: imageViewUntiledPadded,
                imageView: imageViewUntiledPadded,
                palette: paletteMap.get(paletteId) as MkAdvanceElementPalette,
                paletteSource,
                charInfo,
                backgroundInfo,
            }),
        );
    }

    return elements;
}

interface Entry {
    /** offset as found in file */
    rawOffset: number;
    /** offset relative to start of file */
    offset: number;
    size?: number;
}
const mainTableSize = 1564;

function getMainTable(buffer: Uint8Array<ArrayBuffer>) {
    const mainTableOffset = 0x2d_0354;
    const mainTable = [];

    const ptr = new BufferPtr(buffer);
    ptr.offset = mainTableOffset;
    let lastEntry: Entry | undefined;
    while (!ptr.atEnd() && mainTable.length < mainTableSize) {
        const rawOffset = ptr.getAndInc32();
        const offset = rawOffset + mainTableOffset;
        const entry: Entry = {
            rawOffset,
            offset,
        };
        if (lastEntry) {
            lastEntry.size = entry.offset - lastEntry.offset;
        }

        mainTable.push(entry);
        lastEntry = entry;
    }

    return mainTable;
}
