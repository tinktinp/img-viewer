import { BufferPtr } from '../../../asm/BufferPtr';
import { toHex } from '../../../utils/toHex';
import type { Meta } from '../MkAdvanceElementImage';
import { spriteDecodingAlg2WithFourTwoEight } from './spriteDecodingAlg2WithFourTwoEight';
import type { UncompressedImage } from './UncompressedImage';

const quarterSpriteBytes = 0x800 * 2;

export interface UncompressRLEBlocksResult {
    nextOffset: number;
    outBufFull: Uint8Array;
    uncompressedImages: UncompressedImage[];
    uncompressedSubImages: UncompressedImage[];
}

export function uncompressRLEBlocks(
    inView: Uint8Array,
): UncompressRLEBlocksResult {
    const uncompressedImages: UncompressedImage[] = [];
    const uncompressedSubImages: UncompressedImage[] = [];

    const inPtr = new BufferPtr(inView);
    const outBufFull = new Uint8Array(new ArrayBuffer(quarterSpriteBytes * 4));

    uncompressedImages.push({
        offset: 0,
        buffer: outBufFull,
    });

    let outBytesRunningTotal = 0;
    let outPtr: BufferPtr | undefined;
    let quarter = 0;
    while (!inPtr.atEnd()) {
        if (outPtr) {
            outBytesRunningTotal += outPtr.offset;
        }
        const outBuf = outBufFull.subarray(
            quarter * quarterSpriteBytes,
            quarter * quarterSpriteBytes + quarterSpriteBytes,
        );
        quarter++;
        outPtr = new BufferPtr(outBuf);

        const everyFourBlocks = 0x800 * 2 * 4;
        if (
            outBytesRunningTotal > 0 &&
            outBytesRunningTotal % everyFourBlocks === 0
        ) {
            break;
            // inPtr.offset += 16;
        }

        uncompressedSubImages.push({
            offset: inPtr.offset,
            buffer: outBuf,
        });
        //
        // outPtr.offset += 0x10;
        const outBytes = quarterSpriteBytes;
        const nextBlock = outPtr.offset + outBytes;
        while (!inPtr.atEnd() && outPtr.offset < nextBlock) {
            let currByte = inPtr.getAndIncS8();
            const outBeginOffset = outPtr.offset;
            if (currByte < 0) {
                currByte = -currByte;
                // this is a run of regular bytes to just copy
                for (let i = 0; i < currByte; i++) {
                    const both = inPtr.getAndInc();
                    // outPtr.putAndInc(both);

                    // outPtr.putAndInc(both >>> 4);
                    outPtr.putAndInc(both & 0xf);
                    outPtr.putAndInc(both >>> 4);
                }
            } else if (currByte > 0) {
                // this is a run of repeated bytes
                const fillValue = inPtr.getAndInc();
                outPtr.fill(fillValue & 0xf, currByte * 2);
            } else {
                // //const skip = inPtr.getAndInc();
                console.warn(
                    'unhandled zero case at offset %s!',
                    toHex(inPtr.offset),
                );
            }
            if (outPtr.offset !== currByte * 2 + outBeginOffset) {
                throw new Error('we cannot count!');
            }
        }
    }

    const nextOffset = inPtr.offset;

    return {
        nextOffset,
        outBufFull,
        uncompressedImages,
        uncompressedSubImages,
    };
}

export function decodeTheRest(
    inView: Uint8Array<ArrayBufferLike>,
    uncompressRLEBlocksResult: UncompressRLEBlocksResult,
    meta: Meta,
) {
    let { nextOffset, uncompressedImages } = uncompressRLEBlocksResult;
    //     while (inView.byteLength - leftoversOffset > 0x21 + 16 * 16) {
    let prevLayer = uncompressRLEBlocksResult.outBufFull;
    while (inView.byteLength - nextOffset > 0x21) {
        const decode2Results = spriteDecodingAlg2WithFourTwoEight(
            inView.subarray(nextOffset),
            prevLayer,
            meta,
        );
        prevLayer = decode2Results.buffer;

        uncompressedImages.push({
            offset: nextOffset,
            buffer: decode2Results.buffer,
        });
        nextOffset += decode2Results.offset;
    }
    return nextOffset;
}
