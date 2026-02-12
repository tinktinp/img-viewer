import * as palettes from './palettes';

/**
 * Palettes found by reading through code.
 * Please don't follow this example, use constants instead.
 */
const miscPalettes = {
    444: 0x18a,
    397: 0x18c,
    548: 0xc5,

    547: 0x125, // fight!
    556: 0xf7, // finish him!
    557: 0xf8, // finish her!
    1485: 0xc3,
    1486: 0xc1,
    1137: 0x4f,
    1489: 0xc0,
    404: 0x16,
    540: 0x48,
    455: 0x5,
    1469: 199,
    637: 0x72,
    409: 0x17,
    1108: 0xbf,
    571: 0x2e,
    1227: 0x5f,
    1280: 0x35,
    611: 0x58,
    583: 0x3a,
    584: 0x3a,
    1370: 0x15,
    1107: 0x49,
    597: 0x49,
    587: 0x3e,
    403: 0x16,
    436: 0x66,
    555: 0xf6,
    1546: 0x2d,
    415: 0x13,
    1121: 0x136,
    1451: 0x93,
    635: 0x70,
    634: 0x6f,
    566: 0x29,
    1434: 1,
    645: 0x7a,
    643: 0x78,
    644: 0x79,
    646: 0x7b,
    994: 0x3a,
    1231: 0,
    623: 100,
    608: 0x55,
    440: 2,
    451: palettes.stageTransRocks,
    636: 0x71,
    609: 0x56,
    416: 0x22,
    417: 0x22,
    418: 0x22,
    419: 0x22,
    422: 0xe,
    678: 0xd,
    840: 0xb0,
    1104: 0xae,
    1374: 0xa6,
    1255: 0x40,
    431: 0x1b0,
    433: 0x1b2,
};

/**
 * List of palettes that we can't determine automatically.
 *
 * When adding new ones, please add constants to `palettes.ts`.
 *
 * The palette can be either a number or an array (and the `palettes.*`'s are often arrays).
 *
 * Right now, if it's an array, we only use the first element. But at some point I want to add
 * an "show alt palettes" button.
 */
export const spriteToPalette = {
    ...miscPalettes,

    // rain
    441: palettes.rain,
    554: palettes.rainLightning,
    569: palettes.redBlood,

    // kung lao
    500: palettes.kungLao,

    // sindel
    449: palettes.sindel,
    507: palettes.sindel,
    508: palettes.sindel,
    509: palettes.sindel,

    // jade
    446: palettes.jade,
    479: palettes.jade,
    535: palettes.jade,
    572: palettes.jade,
    573: palettes.jade,
    574: palettes.jade,
    575: palettes.jade,

    // kitana
    438: palettes.kitana,
    477: palettes.kitana,
    593: palettes.kitana,
    594: palettes.kitana,
    598: palettes.kitana,

    // kitana fans
    539: 72,
    541: 72,
    596: 72,

    // liu kang
    516: palettes.liuKang,
    517: palettes.liuKang,
    518: palettes.liuKang,
    519: palettes.liuKang,

    // reptile
    558: palettes.reptile,
    559: palettes.reptile,
    560: palettes.reptile,

    // sektor
    562: palettes.sektor,
    563: palettes.sektor,
    564: palettes.sektor,
    565: palettes.sektor,

    // jax
    447: palettes.jax,
    576: palettes.jax,
    577: palettes.jax,

    // kabal
    421: palettes.kabal,
    486: palettes.kabal,
    487: palettes.kabal,
    588: palettes.kabal,
    589: palettes.kabal,

    585: palettes.kabalProjectile,

    //ermac
    923: palettes.ermac,

    // shao khan
    435: palettes.shaoKahn,

    // motaro
    458: palettes.motaro,
    461: palettes.motaro,

    // sonya
    481: palettes.sonya,

    // logo
    288: palettes.logo,

    // all character portraits
    249: palettes.towerPortraits,

    // bios
    358: palettes.liuKangBio[0],
    360: palettes.liuKangBio[1],

    // blood
    437: palettes.blood,

    // misc
    211: palettes.kontinue,
    549: palettes.coin,
};
