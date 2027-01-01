import { en } from "./i18n/en";
import { fi } from "./i18n/fi";
import { getLanguage } from "./i18n/runtime";

export type Copy = typeof fi;

const tables = { fi, en };

function active(): Copy {
  return tables[getLanguage()];
}

/**
 * Live view of the active language. Existing `copy.foo` reads follow the picker
 * because each access looks up the current resource table.
 */
export const copy: Copy = new Proxy({} as Copy, {
  get(_target, prop) {
    return active()[prop as keyof Copy];
  },
  ownKeys() {
    return Reflect.ownKeys(fi);
  },
  getOwnPropertyDescriptor(_target, prop) {
    const value = active()[prop as keyof Copy];
    if (value === undefined) return undefined;
    return { configurable: true, enumerable: true, writable: false, value };
  },
});
