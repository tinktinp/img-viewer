// import { encodeBuffersAsPng } from '../toPng';
import { BufferPtr } from '../../asm/BufferPtr';
import { processPaletteInFormat } from '../../palettes/palettes';
import type { PluginElementPalette } from '../../plugin';
import { toHex } from '../../utils/toHex';
import type { MkAdvanceItem } from './MkAdvanceItem';

export interface MkAdvanceElementPaletteProps {
    item: MkAdvanceItem;
    paletteView: Uint8Array;
    mainTableIndex: number;
}
export type RgbaData = [number, number, number, number][];
export interface MkAdvanceElementPalette
    extends PluginElementPalette,
        MkAdvanceElementPaletteProps {
    rgbaData?: RgbaData;
    rgbaDataPromise?: Promise<RgbaData>;
}

export function makeMkAdvanceElementPalette(
    props: MkAdvanceElementPaletteProps,
): MkAdvanceElementPalette {
    const { paletteView, mainTableIndex } = props;
    return {
        ...props,
        type: 'palette',
        paletteSize: paletteView.byteLength / 2,
        async rgba() {
            if (this.rgbaDataPromise) {
                return this.rgbaDataPromise;
            }
            this.rgbaDataPromise = getRgbaData(paletteView);
            return this.rgbaDataPromise;
        },
        id: `palette-${toHex(paletteView.byteOffset)}`,
        sectionId: 'palettes',
        name: `#${mainTableIndex}-${toHex(paletteView.byteOffset)}`,
    };
}

async function getRgbaData(view: Uint8Array): Promise<RgbaData> {
    const palette = processPaletteInFormat(
        new BufferPtr(view),
        '',
        'XBGR1555',
        view.byteLength / 2,
    );
    return palette.rgb;
}
