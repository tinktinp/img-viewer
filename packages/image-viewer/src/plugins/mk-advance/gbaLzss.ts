/**
 * This is based off of https://github.com/lunasorcery/gba-lz77/
 *
 * @file
 */

import { BufferPtr } from '../../asm/BufferPtr';
import { toHex } from '../../utils/toHex';

/**
 * Decompress a buffer that is compressed with the Gameboy Advanced
 * variant of LZ77 / LZSS.
 */
export function gbaLzssDecompress(inBuf: Uint8Array) {
    const inPtr = new BufferPtr(inBuf);

    const header = inPtr.getAndInc32();
    const magic = header & 0xff;
    const decompressedLength = header >>> 8;

    if (magic !== 0x10) {
        throw new Error(
            `Incorrect magic number, expected 0x10, got ${toHex(magic)}`,
        );
    }

    const destBuffer = new Uint8Array(decompressedLength);
    let bytesWritten = 0;
    while (bytesWritten < decompressedLength) {
        const flags = inPtr.getAndInc();
        for (let i = 0; i < 8 && bytesWritten < decompressedLength; ++i) {
            const type = flags & (0x80 >>> i);
            if (!type) {
                const value = inPtr.getAndInc();
                destBuffer[bytesWritten] = value;
                bytesWritten++;
            } else {
                const value = inPtr.getAndInc16();
                const disp = ((value & 0xf) << 8) | (value >>> 8);
                const n = (value >>> 4) & 0xf;
                //	printf("pos %x, src %x, length %d\n", bytesWritten, bytesWritten-disp-1, n+3);
                for (let j = 0; j < n + 3; ++j) {
                    destBuffer[bytesWritten] =
                        destBuffer[bytesWritten - disp - 1];
                    bytesWritten++;
                }
            }
        }
    }

    return destBuffer;
}
