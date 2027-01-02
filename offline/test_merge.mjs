// Checks the joining of two notebooks with thousands of random changes. Run: node offline/test_merge.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert";
const { mergeNotebooks, sameValue } = new Function(readFileSync(new URL("../public/merge.js", import.meta.url), "utf8") + "; return { mergeNotebooks, sameValue };")();
let seed = 7;
const random = limit => (seed = seed * 1103515245 + 12345 & 0x7fffffff) % limit;
const pick = list => list[random(list.length)];
const change = (data, side) => {
  const copy = structuredClone(data);
  for (let count = random(5); count >= 0; count--) {
    const item = pick(copy.items), id = `${side}${random(1e9)}`;
    if (random(4) === 0 || !item) copy.items.unshift({ id, kind: 0, title: id, body: "" });
    else if (random(5) === 0) { copy.items = copy.items.filter(entry => entry !== item); copy.trash.push({ ...item, deletedAt: 1 }); }
    else if (random(6) === 0) copy.items = copy.items.filter(entry => entry !== item);
    else if (random(3)) item.body = id;
    else item.done = id;
    if (random(3) === 0) (copy.goals[pick(["mon", "tue"])] ||= []).push({ title: id });
  }
  return copy;
};
for (let round = 0; round < 4000; round++) {
  let base = { items: Array.from({ length: random(6) }, (_, index) => ({ id: "n" + index, kind: 0, title: "t" + index, body: "" })), trash: [], goals: {} };
  const mine = change(base, "a"), theirs = change(base, "b"), before = JSON.stringify([base, mine, theirs]);
  const merged = mergeNotebooks(base, mine, theirs, "(copy)");
  assert.equal(JSON.stringify([base, mine, theirs]), before, "inputs were changed");
  const all = [...merged.items, ...merged.trash], ids = all.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length, "an entry appears twice");
  // Every text written on either side is still there.
  for (const side of [mine, theirs]) for (const item of side.items) {
    const old = base.items.find(entry => entry.id === item.id);
    if (!old || old.body !== item.body) assert(all.some(entry => entry.body === item.body && (old || entry.id === item.id)), "words were lost");
  }
  // Joining again changes nothing, also when the other side never got the result.
  assert(sameValue(mergeNotebooks(merged, merged, merged, "(copy)"), merged));
  const again = mergeNotebooks(base, merged, theirs, "(copy)");
  assert.deepEqual(new Set(again.items.map(item => item.id)), new Set(merged.items.map(item => item.id)), "a second try made more entries");
}
console.log("Joining notebooks OK");

// All scripts share one page, so a name used twice silently replaces the first one.
{
  const { readFileSync, existsSync } = await import("node:fs");
  const seen = new Map();
  for (const [, file] of readFileSync("public/index.html", "utf8").matchAll(/<script src="([^"]+)"/g)) {
    if (file.includes("vendor") || !existsSync("public/" + file)) continue;
    for (const match of readFileSync("public/" + file, "utf8").matchAll(/^(?:async )?function\*? (\w+)|^(?:const|let|var) (\w+)/gm)) {
      const name = match[1] || match[2];
      if (seen.has(name)) throw new Error(`${name} is defined in both ${seen.get(name)} and ${file}`);
      seen.set(name, file);
    }
  }
  console.log("No name is used twice");
}
