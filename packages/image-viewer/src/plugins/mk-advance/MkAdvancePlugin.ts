import type { Plugin } from '../../plugin';
import { MkAdvanceItem } from './MkAdvanceItem';
import { mainTableSize } from './utils';

let idNum = 0;
function getNextItemId() {
    return `MkAdvance-item-${idNum++}`;
}

const itemLabelPrefix = 'MkAdvance';

export class MkAdvancePlugin implements Plugin<MkAdvanceItem> {
    async getItemsFromFiles(files: File[]): Promise<MkAdvanceItem[]> {
        const items = files.map(async (f) => {
            const lcfname = f.name.toLowerCase();
            if (lcfname === 'gba_mk_advance_us.gba') {
                const items = [];
                for (let i = 0; i < mainTableSize; i += 100) {
                    const item = new MkAdvanceItem({
                        id: getNextItemId(),
                        label: `${itemLabelPrefix}/${f.webkitRelativePath} - ${i} to ${i + 99}`,
                        file: f,
                        plugin: this,
                        mainTableIdxStart: i,
                        mainTableItemCount: 100,
                    });

                    items.push(item);
                }
                return items;
            } else {
                return [];
            }
        });

        return (await Promise.all(items)).flat();
    }
}
