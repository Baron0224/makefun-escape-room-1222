// inventory.js — everything the archivist can carry, and the small rules for carrying it.

export const ITEM_CATALOG = {
  'desk-note': {
    id: 'desk-note',
    name: 'DESK NOTE',
    blurb: '“Shelve by the seasons: spring first, then summer, autumn, winter.” Margin verse: “Begin where the year begins.” 1147, crossed out: “The clock lies.”',
  },
  'uv-torch': {
    id: 'uv-torch',
    name: 'UV TORCH',
    blurb: 'A violet torch from the cabinet. It makes hidden ink glow.',
  },
  'key-bow': {
    id: 'key-bow',
    name: 'KEY BOW',
    blurb: 'The round handle half of a brass key. It has no teeth yet.',
  },
  'key-shaft': {
    id: 'key-shaft',
    name: 'KEY SHAFT',
    blurb: 'The toothed half of a brass key, kept in the desk drawer.',
  },
  'brass-key': {
    id: 'brass-key',
    name: 'BRASS KEY',
    blurb: 'Bow and shaft joined. It fits the third lock of the archive door.',
  },
};

export function createEmptyInventory() {
  return [];
}

export function addItemToInventory(inventory, itemId) {
  if (!ITEM_CATALOG[itemId]) return { ok: false, reason: 'unknown-item' };
  if (inventory.includes(itemId)) return { ok: false, reason: 'already-carried' };
  inventory.push(itemId);
  return { ok: true, item: ITEM_CATALOG[itemId] };
}

export function removeItemFromInventory(inventory, itemId) {
  const at = inventory.indexOf(itemId);
  if (at === -1) return false;
  inventory.splice(at, 1);
  return true;
}

export function inventoryHas(inventory, itemId) {
  return inventory.includes(itemId);
}

export function describeInventory(inventory) {
  return inventory.map((id) => ITEM_CATALOG[id]);
}
