import { BufferPtr } from '../../../asm/BufferPtr';
import { toHex } from '../../../utils/toHex';
import type { Meta, UncompressedImage } from '../MkAdvanceElementImage';

const debugIt = false;
const debugCase3Zeros = false;
const debugLevel3Skip = false;

/**
 * The first four act as a base that we copy the others on top of.
 */
function copyFirstFour(baseBufs: UncompressedImage[]) {
    const spriteSize = 8 * 8 * 8 * 8;
    let startingLength = spriteSize * 4;
    // for (let i = 0; i < 4 && i < baseBufs.length; i++) {
    //     startingLength += baseBufs[i].buffer.length;
    // }
    const outBuf = new Uint8Array(
        new ArrayBuffer(startingLength, {
            maxByteLength: startingLength * 16,
        }),
    );

    for (let i = 0, offset = 0; i < 4 && i < baseBufs.length; i++) {
        const buffer = baseBufs[i].buffer;
        // if (offset + buffer.length >= outBuf.length) {
        //     break;
        // }
        outBuf.set(buffer.subarray(0, spriteSize), offset);
        // offset += 8 + buffer.byteLength - 8 * 8 - 8 * 8;
        offset += spriteSize;
    }

    return outBuf;
}

/** a simple RLE, made complicated by two pixel per byte packing */

export function spriteDecodingAlg2WithFourTwoEight(
    inBuf: Uint8Array,
    outBufFull: Uint8Array<ArrayBufferLike>,
    meta: Meta,
) {
    // const outBuf = copyFirstFour(baseBufs);
    const outBuf = outBufFull.slice(0);
    // const outBufCopy = outBuf.slice(0);

    const compBufPtr = new BufferPtr(inBuf);
    const headerPtr = new BufferPtr(inBuf);
    headerPtr.offset = 1;

    const outBufPtr = new BufferPtr(outBuf);

    compBufPtr.offset += 0x21;

    /* We run this loop four times */
    for (let slotOffset = 0; slotOffset < 4; slotOffset++) {
        // outBufPtr.offset += 16 * 2;
        /* We run this loop 8 times  */
        for (
            let blockCounter = 0;
            blockCounter < 8 /*&& inBuf.byteLength - compBufPtr.offset >= 4*/;
            blockCounter++
        ) {
            let currWord = headerPtr.get32();
            headerPtr.offset += 1;
            for (let level3Counter = 0; level3Counter < 8; level3Counter++) {
                if ((currWord & 0x80) === 0) {
                    //outBufPtr.offset += 32 * 2;
                    if (debugLevel3Skip) {
                        outBufPtr.fill(0x1, 32 * 2);
                    } else {
                        outBufPtr.offset += 32 * 2;
                    }
                } else {
                    // there are two pixels per byte!
                    let level4CounterPixelsLeft = 0x40;
                    let pixelCountIsEven = 1;
                    do {
                        // if (compBufPtr.atEnd()) {
                        //     break outerLoop;
                        // }
                        const currByte = compBufPtr.getAndInc();
                        if ((currByte & 0x80) === 0) {
                            // this is the repeated, non-zero pixel case
                            const pixelValue = currByte & 0xf;
                            const pixelCount = ((currByte >>> 4) & 0xf) + 1;
                            level4CounterPixelsLeft -= pixelCount;
                            if (level4CounterPixelsLeft < 0) {
                                console.log(
                                    `#${meta.mainTableIndex} currByte & 0x80 error`,
                                    {
                                        level4CounterPixelsLeft,
                                        currByte: toHex(currByte),
                                        offset: toHex(compBufPtr.offset),
                                        meta,
                                    },
                                );
                            }
                            debugIt &&
                                console.log({
                                    level4Counter: level4CounterPixelsLeft,
                                    highNybble: pixelCount,
                                });

                            // pixelCountIsEven = ~pixelCount & 1; // checking if even
                            pixelCountIsEven = pixelCount % 2 === 0 ? 1 : 0;

                            outBufPtr.fill(pixelValue, pixelCount);
                            //outBufPtr.fill(0, pixelCount);
                        } else if ((currByte & 0x40) === 0) {
                            // this is the "literal bytes" case
                            const pixelCount = (currByte & 0x3f) + 1;
                            level4CounterPixelsLeft -= pixelCount;
                            if (level4CounterPixelsLeft < 0) {
                                console.log(
                                    `#${meta.mainTableIndex} literal bases case error`,
                                    {
                                        level4CounterPixelsLeft,
                                        currByte: toHex(currByte),
                                        offset: toHex(compBufPtr.offset),
                                        meta,
                                    },
                                );
                            }
                            debugIt &&
                                console.log({
                                    level4Counter: level4CounterPixelsLeft,
                                    uVar3: pixelCount,
                                });

                            pixelCountIsEven = ~pixelCount & 1;
                            // divide by two, which makes it a byte count
                            // let byteCount =
                            //    (pixelCount * 0x1000000) >>> 0x19;
                            // multiplying by 0x100_0000 is the same as `<< 0x18`
                            for (
                                let byteCount = pixelCount >>> 1;
                                byteCount > 0;
                                byteCount--
                            ) {
                                const highAndLow = compBufPtr.getAndInc();
                                const high = highAndLow >>> 4;
                                const low = highAndLow & 0xf;
                                outBufPtr.putAndInc(low);
                                outBufPtr.putAndInc(high);
                                //outBufPtr.fill(0, 2);
                            }
                            if (pixelCountIsEven === 0) {
                                // this matches the game, but seems wrong since it
                                // reads two nybbles of compBufPtr and merging the
                                // high one with the previous value.
                                const byte = compBufPtr.getAndInc();
                                const onlyLow = byte & 0xf;
                                outBufPtr.putAndInc(onlyLow);
                                // outBufPtr.putAndInc(0x0);
                                if (byte & 0xf0) {
                                    console.log(
                                        `#${meta.mainTableIndex} hit this case`,
                                        onlyLow,
                                        `0x${byte.toString(16).padStart(2, '0')}`,
                                        {
                                            level4CounterPixelsLeft,
                                            currByte: toHex(currByte),
                                            offset: toHex(compBufPtr.offset),
                                            meta,
                                        },
                                    );
                                }
                            }
                        } else {
                            // this is the "write zeros" case
                            const pixelCount = (currByte & 0x3f) + 1;
                            // outBufPtr.offset += pixelCount;
                            if (debugCase3Zeros) {
                                outBufPtr.fill(253, pixelCount);
                            } else {
                                outBufPtr.offset += pixelCount;
                            }
                            pixelCountIsEven = ~pixelCount & 1;
                            // if ((pixelCount & 1) !== 0) {
                            //     pixelCountIsEven ^= 1;
                            //     if (pixelCountIsEven !== 0) {
                            //         outBufPtr.offset += 1;
                            //     }
                            // }
                            level4CounterPixelsLeft -= pixelCount;
                            if (level4CounterPixelsLeft < 0) {
                                console.log(
                                    `#${meta.mainTableIndex} zero case`,
                                    {
                                        level4CounterPixelsLeft,
                                        currByte: toHex(currByte),
                                        offset: toHex(compBufPtr.offset),
                                        meta,
                                    },
                                );
                            }
                            debugIt &&
                                console.log({
                                    level4Counter: level4CounterPixelsLeft,
                                    uVar3: pixelCount,
                                });

                            // outBufPtr.offset += pixelCount >>> 1;
                        }
                        if (
                            level4CounterPixelsLeft < 0 ||
                            level4CounterPixelsLeft === undefined ||
                            !Number.isFinite(level4CounterPixelsLeft)
                        ) {
                            // throw new Error(`level4Counter! ${level4Counter}`);
                            console.warn(
                                `level4Counter! ${level4CounterPixelsLeft}`,
                            );
                        }
                    } while (level4CounterPixelsLeft > 0);
                }
                currWord = (currWord << 0x19) >>> 0x18;
            }
        }
    }

    // console.log(`input has ${inBuf.byteLength - compBufPtr.offset} bytes left`);
    return {
        buffer: outBuf,
        //buffer: outBuf.subarray(0, outBufPtr.offset),
        // buffer: outBufCopy,
        offset: compBufPtr.offset,
    };
}
