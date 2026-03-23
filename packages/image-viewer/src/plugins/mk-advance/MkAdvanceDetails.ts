import type { PluginDetailsObj } from '../../plugin/plugin';
import { toHex } from '../../utils/toHex';
import type { MkAdvanceElementImage } from './MkAdvanceElementImage';

export async function mkAdvanceImgDetails(
    img: MkAdvanceElementImage,
): Promise<PluginDetailsObj> {
    return {
        caption: 'Image Details',
        row: [
            { key: 'name', header: 'Name', data: img.name },
            {
                key: 'img-main-table-index',
                header: 'MainTableIndex',
                data: img.mainTableIndex.toLocaleString(),
            },
            {
                key: 'img-type',
                header: 'Type',
                data: `0x${img.meta.type.toString(16)}`,
            },
            {
                key: 'palette-id',
                header: 'Palette Id',
                data: img.palette.mainTableIndex.toLocaleString() ?? '(None)',
            },
            {
                key: 'palette-source',
                header: 'Palette Source',
                data: img.paletteSource,
            },
            img.charInfo && {
                key: 'char-name',
                header: 'Char Name',
                data: img.charInfo?.name,
            },
            img.backgroundInfo && {
                key: 'bg-id',
                header: 'Bg Id',
                data: img.backgroundInfo.id.toString(),
            },
            {
                key: 'width',
                header: 'Width',
                data: img.width?.toString() || '',
            },
            {
                key: 'height',
                header: 'Height',
                data: img.height?.toString() || '',
            },

            img.subimageOffset && {
                key: 'img-subimage-offset',
                header: 'Subimage Offset',
                data: toHex(img.subimageOffset),
            },

            img.meta.uncompressedSize && {
                key: 'uncompressed-size',
                header: 'Uncompressed Size',
                data: img.meta.uncompressedSize.toLocaleString(),
            },

            img.meta.tileMapSize && {
                key: 'tile-map-size',
                header: 'Tile Map Size',
                data: img.meta.tileMapSize.toLocaleString(),
            },
            img.meta.tileDataSize && {
                key: 'tile-data-size',
                header: 'Tile Data Size',
                data: img.meta.tileDataSize.toLocaleString(),
            },
        ],
    };
}
