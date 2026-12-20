const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");

function createStorage(db, userData) {
  const backupDirectory = path.join(userData, "Backups");
  const configPath = path.join(userData, "sync.json");
  const hash = value => createHash("sha256").update(value).digest("hex");
  const photoKeys = data => new Set([...data.items, ...(data.trash || [])].flatMap(item => item.photos || []));

  function snapshot() {
    const row = db.prepare("SELECT rev,data FROM workspace WHERE id=1").get();
    const keys = JSON.parse(row.data);
    const result = { state: { ...keys, rev: row.rev } };
    const photos = db.prepare("SELECT id,jpeg FROM photos ORDER BY id").all();
    for (const { id, jpeg } of photos) result["image:" + id] = Buffer.from(jpeg).toString("base64");
    return result;
  }

  function atomicWrite(file, contents) {
    const temp = file + "." + randomUUID() + ".tmp";
    fs.writeFileSync(temp, contents, { mode: 0o600 });
    fs.renameSync(temp, file);
  }

  function backups() {
    if (!fs.existsSync(backupDirectory)) return [];
    return fs.readdirSync(backupDirectory)
      .filter(name => /^\d{13}\.json$/.test(name))
      .map(name => name.slice(0, -5)).sort().reverse();
  }

  function checkpoint(force = false) {
    const entries = backups();
    if (!force && Date.now() - Number(entries[0] || 0) < 1800000) return;
    const current = snapshot();
    if (!force && entries.length && readBackup(entries[0]).state.rev === current.state.rev) return;
    fs.mkdirSync(backupDirectory, { recursive: true, mode: 0o700 });
    atomicWrite(path.join(backupDirectory, Date.now() + ".json"), JSON.stringify(current));
    for (const timestamp of backups().slice(10)) {
      fs.unlinkSync(path.join(backupDirectory, timestamp + ".json"));
    }
  }

  function readBackup(timestamp) {
    if (!/^\d{13}$/.test(timestamp)) throw Error("Invalid snapshot date");
    return JSON.parse(fs.readFileSync(path.join(backupDirectory, timestamp + ".json"), "utf8"));
  }

  function configuration() {
    return fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, "utf8")) : {};
  }

  function configure(directory) {
    atomicWrite(configPath, JSON.stringify({ directory }));
  }

  function sync(save, action = 'sync') {
    const config = configuration();
    if (!config.directory) return { message: "请先选择同步文件夹" };
    const location = path.join(config.directory, "OwnNoted-Sync");
    fs.mkdirSync(location, { recursive: true, mode: 0o700 });
    const local = snapshot();
    const file = path.join(location, "workspace.json");
    const currentText = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    const currentHash = currentText && hash(currentText);
    const modified = config.rev !== undefined ? config.rev !== local.state.rev : local.state.rev > 0;
    if (action === "pull" && !currentHash) return { message: "同步文件已移动或移除，请检查文件夹" };
    if (currentHash && action !== "push" && (action === "pull" || currentHash !== config.hash)) {
      if (modified && action !== "pull") return {
        conflict: true, message: "两台设备均有修改，请选择要保留的版本",
      };
      const remote = JSON.parse(currentText);
      const data = remote.state;
      if (!Array.isArray(data?.items) || !data.items.every(item =>
          typeof item.id === "string" && typeof item.title === "string" && typeof item.body === "string")) {
        throw Error("Invalid workspace");
      }
      const uploads = Object.fromEntries([...photoKeys(data)].map(id => [id, remote["image:" + id]]));
      checkpoint(true);
      const result = save({ ...data, rev: local.state.rev, uploads, timer: null });
      if (!result.ok) return { message: "同步失败" };
      atomicWrite(configPath, JSON.stringify({ ...config, hash: currentHash, rev: local.state.rev + 1 }));
      return { message: "已从同步文件夹更新", changed: true };
    }
    if (currentHash && !modified) return { message: "已是最新版本" };
    if (!currentHash && config.hash) return { message: "同步文件已移动或移除，请检查文件夹" };

    // Keep an immutable copy of each published snapshot. A cloud drive
    // may propagate concurrent edits out of order, so keep both copies.
    const contents = JSON.stringify(local);
    const nextHash = hash(contents);
    const lock = path.join(location, "write.lock");
    const handle = fs.openSync(lock, "wx", 0o600);
    try {
      const updated = fs.existsSync(file) ? hash(fs.readFileSync(file, "utf8")) : null;
      if (updated !== currentHash) return { message: "同步文件刚更新，请重试" };
      const revisions = path.join(location, "Versions");
      fs.mkdirSync(revisions, { recursive: true, mode: 0o700 });
      atomicWrite(path.join(revisions, nextHash + ".json"), contents);
      atomicWrite(file, contents);
      atomicWrite(configPath, JSON.stringify({ ...config, hash: nextHash, rev: local.state.rev }));
    } finally {
      fs.closeSync(handle);
      fs.unlinkSync(lock);
    }
    return { message: "已保存到同步文件夹" };
  }
  return { photoKeys, snapshot, checkpoint, backups, readBackup, configure, sync };
}
module.exports = createStorage;
