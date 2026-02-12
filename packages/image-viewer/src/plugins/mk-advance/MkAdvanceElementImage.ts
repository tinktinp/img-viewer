/** biome-ignore-all lint/complexity/useSimpleNumberKeys: <explanation> */
/** biome-ignore-all lint/suspicious/noAssignInExpressions: <explanation> */
import { BufferPtr } from '../../asm/BufferPtr';
import { encodeBuffersAsPng } from '../../consume-worker';
import type { PluginElementImage } from '../../plugin';
import { toHex } from '../../utils/toHex';
import { gbaLzssDecompress } from './gbaLzss';
import { mkAdvanceImgDetails } from './MkAdvanceDetails';
import type { MkAdvanceElementPalette } from './MkAdvanceElementPalette';
import type { MkAdvanceItem } from './MkAdvanceItem';
import type { BackgroundTableEntry, CharInfoTable } from './utils';

export interface MkAdvanceElementImage
    extends PluginElementImage,
        MkAdvanceElementImageProps {
    width: number;
    height: number;
}

export type PaletteSource =
    | 'aniTable1'
    | 'aniTable2'
    | 'comboAniTable'
    | 'backgroundTable'
    | 'mainTableOrder'
    | 'mainTableOrderNext'
    | 'spriteToPalette';

export interface MkAdvanceElementImageProps {
    item: MkAdvanceItem;
    imageView: Uint8Array;
    palette: MkAdvanceElementPalette;
    paletteSource: PaletteSource;
    sectionId: string;
    mainTableIndex: number;
    meta: Meta;
    subimageOffset?: number;
    charInfo?: CharInfoTable | undefined;
    backgroundInfo?: BackgroundTableEntry | undefined;
}

export function makeMkAdvanceElementImage(
    props: MkAdvanceElementImageProps,
): MkAdvanceElementImage {
    const {
        meta: { width, height, offset },
        mainTableIndex,
        subimageOffset,
        charInfo,
        backgroundInfo,
    } = props;

    let niceName = '';
    if (charInfo !== undefined) {
        niceName = `${charInfo.name}-`;
    } else if (backgroundInfo) {
        niceName = `bg${backgroundInfo.id}-`;
    }
    const subimageOffsetStr = subimageOffset
        ? `--${toHex(subimageOffset, 4)}`
        : '';
    return {
        ...props,
        type: 'image',
        id: `img-${mainTableIndex}-${toHex(offset, 6)}${subimageOffsetStr}-${width}x${height}`,
        name: `#${mainTableIndex}-${niceName}${toHex(offset, 6)}${subimageOffsetStr}`,
        width,
        height,
        toPng: imgElementToPng,
        details() {
            return mkAdvanceImgDetails(this);
        },
    };
}

async function imgElementToPng(this: MkAdvanceElementImage) {
    const rgbaData = await this.palette.rgba();
    const { width, height } = this;
    const dataLen = this.imageView.byteLength;
    const neededDataLen = width * height;
    const endIndex = (dataLen > neededDataLen ? neededDataLen : dataLen) + 16;
    const pngUint8Array = await encodeBuffersAsPng(
        this.imageView.subarray(0, endIndex),
        rgbaData,
        '',
        width,
        height,
    );
    return pngUint8Array.buffer;
}

export interface Meta {
    // fields actually in the data
    type: number;
    uncompressedSize?: number;
    unk0?: number;
    width: number;
    height: number;
    tileMapSize?: number;
    tileDataSize?: number;
    flags?: number;
    unk1?: number;
    unk2?: number;

    // calculated fields
    tileMapByteLength?: number;
    tileDataByteLength?: number;
    // other meta
    offset: number;
    mainTableIndex: number;
}
export function imageParseMeta(view: Uint8Array, mainTableIndex: number): Meta {
    const ptr = new BufferPtr(view);
    const type = ptr.getAndInc();
    if (type === 16) {
        ptr.offset = 0;
        const uncompressedSize = ptr.getAndInc32() >>> 8;
        const width = 128;
        const height = 128;

        return {
            type,
            uncompressedSize,
            width,
            height,

            // other meta
            offset: view.byteOffset,
            mainTableIndex,
        };
    }
    const unk0 = ptr.getAndInc();
    const width = ptr.getAndInc16();
    const height = ptr.getAndInc16();

    const tileMapSize = ptr.getAndInc16();
    // TODO: mode 6 needs to omit the `* 2`. But does anything use that?
    const tileMapByteLength = tileMapSize * 2;
    const tileDataSize = ptr.getAndInc16();
    const tileDataByteLength = tileDataSize * 0x20;
    const flags = ptr.getAndInc16();
    const unk1 = ptr.getAndInc16();
    const unk2 = ptr.getAndInc16();

    return {
        // fields from the data
        type,
        unk0,
        width,
        height,
        tileMapSize,
        tileDataSize,
        flags,
        unk1,
        unk2,

        // calculated fields
        tileMapByteLength,
        tileDataByteLength,

        // other meta
        offset: view.byteOffset,
        mainTableIndex,
    };
}

export function handleImagesWithTileMaps(view: Uint8Array, meta: Meta) {
    const { type, width, tileMapSize } = meta;

    const ptr = new BufferPtr(view);
    ptr.offset = 16;

    const tileMap: number[] = [];
    for (let i = 0; i < (tileMapSize ?? 0); i++) {
        tileMap.push(ptr.getAndInc16());
    }

    const offset = ptr.offset;
    let data = view.subarray(offset);
    if (type === 23) {
        data = fourToEight(data);
    }
    const columns = Math.floor(width / 8);
    data = bgTile(data, tileMap, columns);

    return data;
}

const tileVFlipMap = {
    0: 7,
    1: 6,
    2: 5,
    3: 4,
    4: 3,
    5: 2,
    6: 1,
    7: 0,
} as { [i: number]: number };

export function bgTile(
    tileData: Uint8Array,
    tileMap: number[],
    columns: number,
) {
    const outBuf = new Uint8Array(new ArrayBuffer(tileMap.length * 64));
    // console.log(
    //     'buf size is %s tiles %s bytes',
    //     tileMap.length,
    //     outBuf.byteLength,
    // );
    const tileLen = 0x40;
    const tileHeight = 8;
    const tileWidth = 8;

    const width = columns * tileWidth;
    const rowSize = tileLen * columns;

    for (const [tileIndex, tileInfo] of tileMap.entries()) {
        const tileNo = tileInfo & 0b11_1111_1111;
        const tileHFlip = (tileInfo >>> 10) & 1;
        const tileVFlip = (tileInfo >>> 11) & 1;
        const tilePaletteNo = tileInfo >>> 12;

        const paletteShift = tilePaletteNo * 16;

        const currRow = Math.floor(tileIndex / columns);
        const currColumn = tileIndex % columns;
        // console.log(
        //     `tileIndex: ${tileIndex}, row: ${currRow}, column: ${currColumn}, tileNo: ${tileNo}`,
        // );

        const tileDataOffset = tileNo * tileLen;
        const tile = tileData.subarray(
            tileDataOffset,
            tileDataOffset + tileLen,
        );

        const outTileOffset = currRow * rowSize + currColumn * tileWidth;

        for (let i = 0; i < tileHeight; i++) {
            let tileRow: Uint8Array;

            const tileRowIndex = tileVFlip
                ? tileVFlipMap[i] * tileWidth
                : i * tileWidth;
            tileRow = tile.subarray(tileRowIndex, tileRowIndex + tileWidth);
            if (tileHFlip) {
                tileRow = tileRow.toReversed();
            }

            const outOffset = outTileOffset + i * width;
            outBuf.set(tileRow, outOffset);
            if (paletteShift) {
                for (let j = 0; j < tileRow.byteLength; j++) {
                    outBuf[j + outOffset] += paletteShift;
                }
            }
        }
    }

    return outBuf;
}

export function unlzss(inView: Uint8Array): Uint8Array {
    return gbaLzssDecompress(inView);
}

/**
 * Expand packed 4 bit to unpacked.
 *
 * This makes it one byte per pixel instead of two pixels
 * packed into one byte.
 */
export function fourToEight(inView: Uint8Array) {
    const outBuf = new Uint8Array(inView.byteLength * 2);
    for (let i = 0; i < inView.byteLength; i++) {
        const currByte = inView[i];
        const j = i * 2;
        outBuf[j] = currByte & 0xf;
        outBuf[j + 1] = (currByte >>> 4) & 0xf;
    }
    return outBuf;
}

export interface UncompressedImage {
    offset: number;
    buffer: Uint8Array;
}

export function assembleTiles(
    inView: Uint8Array,
    options?: Partial<{ columns: number }>,
) {
    const { columns = 8 } = options ?? {};
    const tileHeight = 8;
    const tileWidth = 8;
    const rowWidth = tileWidth * columns;

    const bytesPerBlock = columns * tileHeight * tileWidth;

    const totalBlocks = Math.ceil(inView.byteLength / bytesPerBlock);
    const outSizeInBytes = totalBlocks * bytesPerBlock;
    const outBuf = new Uint8Array(outSizeInBytes);
    // console.log({ outSizeInBytes });

    let currRow = 0;
    let currCol = 0;
    let tileRow = 0;
    let tileCol = 0;

    // const oneQuarter = Math.floor(inView.byteLength / 1);
    for (let i = 0; i < inView.byteLength; i++) {
        // if (i % oneQuarter === 0) {
        //     console.log('resetting on byte ', i);
        //     tileCol = tileRow = currCol = currRow = 0;
        // }
        // const offset = i % rowWidth;

        const outIndex =
            currRow * rowWidth * tileHeight +
            tileRow * rowWidth +
            currCol * tileWidth +
            tileCol;
        if (outBuf[outIndex] > 0) {
            console.log(`found non-zero value in outbuf[${outIndex}]!`);
        } else if (outIndex >= outBuf.byteLength) {
            console.warn('index out of range!', outIndex);
        }
        outBuf[outIndex] = inView[i];

        tileCol++;
        if (tileCol >= tileWidth) {
            tileCol = 0;
            tileRow++;
            if (tileRow >= tileHeight) {
                tileRow = 0;
                currCol++;
                if (currCol >= columns) {
                    currCol = 0;
                    currRow++;
                }
            }
        }
    }

    return outBuf;
}

export function assembleQuarters(inBuf: Uint8Array) {
    const blockLen = 0x800 * 2;
    const lineLen = 128;
    const halfLineLen = lineLen / 2;
    const subHeight = 64;

    const outBuf = new Uint8Array(new ArrayBuffer(lineLen * halfLineLen * 2));

    for (let blockRow = 0; blockRow < 2; blockRow++) {
        const leftOffset = blockRow * 2 * blockLen;
        const leftBuf = inBuf.subarray(leftOffset, leftOffset + blockLen);
        const rightOffset = (blockRow * 2 + 1) * blockLen;
        const rightBuf = inBuf.subarray(rightOffset, rightOffset + blockLen);

        for (let i = 0; i < subHeight; i++) {
            const srcOffset = halfLineLen * i;
            const dstOffset = i * lineLen + blockLen * 2 * blockRow;
            outBuf.set(
                leftBuf.subarray(srcOffset, srcOffset + halfLineLen),
                dstOffset,
            );
            outBuf.set(
                rightBuf.subarray(srcOffset, srcOffset + halfLineLen),
                dstOffset + halfLineLen,
            );
        }
    }
    return outBuf;
}

export const debugIt = false;
