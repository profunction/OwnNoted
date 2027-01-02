// Joins the notebooks of two devices. `base` is what both had after the last time, so each change can be told
// from what was simply missing. `mine` wins where a single value was changed on both sides.
const deviceOnly = new Set(["rev", "timer", "uploads", "skipVersioning"]);
const plainObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
function sameValue(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((entry, index) => sameValue(entry, b[index]));
  if (!plainObject(a) || !plainObject(b)) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every(key => sameValue(a[key], b[key]));
}
// Old versions of a note stay on the device that made them.
function sharedNotebook(data) {
  const withoutVersions = ({ versions, ...item }) => item;
  const shared = Object.fromEntries(Object.entries(data).filter(([key]) => !deviceOnly.has(key)));
  return { ...shared, items: data.items.map(withoutVersions), trash: (data.trash || []).map(withoutVersions) };
}
const noteWords = item => [item.title, item.body, item.richBlocks];
function shortHash(text) {
  let value = 5381;
  for (let index = 0; index < text.length; index++) value = (value * 33 ^ text.charCodeAt(index)) >>> 0;
  return value.toString(36);
}

function mergeValues(base, mine, theirs) {
  if (sameValue(mine, theirs) || sameValue(theirs, base)) return mine;
  if (sameValue(mine, base)) return theirs;
  // One side removed it while the other changed it: the change is kept.
  if (mine === undefined || theirs === undefined) return mine ?? theirs;
  if (plainObject(mine) && plainObject(theirs)) return mergeFields(base, mine, theirs);
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeLists(Array.isArray(base) ? base : [], mine, theirs);
  return mine;
}
function mergeFields(base, mine, theirs) {
  const result = {};
  for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const value = mergeValues(plainObject(base) ? base[key] : undefined, mine[key], theirs[key]);
    if (value !== undefined) result[key] = value;
  }
  return result;
}
function mergeLists(base, mine, theirs, mergeEntry = mergeValues) {
  const named = list => list.every(entry => plainObject(entry) && typeof entry.id === "string") && new Set(list.map(entry => entry.id)).size === list.length;
  if (![base, mine, theirs].every(named)) {
    const has = (list, entry) => list.some(other => sameValue(other, entry));
    return [...mine.filter(entry => has(theirs, entry) || !has(base, entry)),
      ...theirs.filter(entry => !has(mine, entry) && !has(base, entry))];
  }
  const [before, ours, others] = [base, mine, theirs].map(list => new Map(list.map(entry => [entry.id, entry])));
  const pick = id => mergeEntry(before.get(id), ours.get(id), others.get(id));
  const added = theirs.filter(entry => !ours.has(entry.id)).map(entry => pick(entry.id));
  return [...added, ...mine.map(entry => pick(entry.id))].filter(entry => entry !== undefined);
}

function mergeNotebooks(base, mine, theirs, copyLabel) {
  const copies = [];
  const mergeNote = (old, a, b) => {
    if (!a || !b || sameValue(a, b)) return mergeValues(old, a, b);
    const bothWrote = !sameValue(noteWords(a), noteWords(b)) &&
      !(old && (sameValue(noteWords(a), noteWords(old)) || sameValue(noteWords(b), noteWords(old))));
    const result = mergeFields(old, a, b);
    if (!bothWrote) {
      // Title, text and blocks belong together.
      const words = old && sameValue(noteWords(a), noteWords(old)) ? b : a;
      for (const key of ["title", "body", "richBlocks"]) words[key] === undefined ? delete result[key] : result[key] = words[key];
      return result;
    }
    for (const key of ["title", "body", "richBlocks"]) a[key] === undefined ? delete result[key] : result[key] = a[key];
    // Nobody's words are lost: the other text becomes its own note. Its name is always the same, so it is made once.
    copies.push({ id: `${b.id}-${shortHash(JSON.stringify(noteWords(b)))}`, kind: 0, title: `${b.title} ${copyLabel}`.slice(0, 250),
      body: b.body || "", created: b.created || 0, photos: b.photos || [], folder: b.folder || "",
      ...(b.richBlocks && { richBlocks: b.richBlocks }), ...(b.cover && { cover: b.cover }) });
    return result;
  };
  base ||= { items: [], trash: [] };
  const { items: _, trash: __, ...oldRest } = base, { items, trash, ...rest } = mine, { items: items2, trash: trash2, ...rest2 } = theirs;
  const result = mergeFields(oldRest, rest, rest2);
  const notes = mergeLists(base.items, items, items2, mergeNote);
  const known = new Set(notes.map(item => item.id));
  // A day has one journal page.
  const days = new Set();
  for (const note of notes) if (note.journalDate) days.has(note.journalDate) ? delete note.journalDate : days.add(note.journalDate);
  result.items = [...copies.filter(copy => !known.has(copy.id)), ...notes];
  // A note that was changed on one device and deleted on the other stays in the notebook.
  result.trash = mergeLists(base.trash || [], trash || [], trash2 || []).filter(item => !known.has(item.id));
  return result;
}
