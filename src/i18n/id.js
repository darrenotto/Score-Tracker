// Bahasa Indonesia. Key = the English sentence used in the code, value = the Indonesian text ({placeholders} must stay).
// Written to sound natural (informal "kamu"), not word for word. Split in three files only to keep each one readable.
// Run `node tools/i18n.mjs` to see what is still missing or has a mismatched {placeholder}.
import { part1 } from './id-1.js';
import { part2 } from './id-2.js';
import { part3 } from './id-3.js';

export const id = Object.fromEntries([].concat(part1, part2, part3));
