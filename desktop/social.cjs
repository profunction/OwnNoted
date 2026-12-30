// Talks to Postiz, the open-source program that posts to TikTok, Instagram, YouTube and others.
// The key stays in this program: the page can only ask for the few things in "allowed".
const fs = require("node:fs");
const path = require("node:path");
const allowed = {
  GET: /^(?:\/integrations|\/posts\?[\w=&%.:-]+|\/analytics\/post\/[\w-]+\?date=\d{1,3})$/,
  POST: /^\/posts$/,
  DELETE: /^\/posts\/[\w-]+$/,
};
const addresses = /^(?:https:\/\/[\w.-]+(?::\d+)?|http:\/\/127\.0\.0\.1:\d+)(?:\/[\w-]+)*\/public\/v1$/;
const videoTypes = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska" };

// "seal" and "unseal" are the lock of the computer's own user account.
module.exports = ({ file, seal, unseal }) => {
  let kept = {};
  try { kept = JSON.parse(unseal(fs.readFileSync(file))); } catch { /* Nothing is kept yet, or it belongs to another user. */ }
  async function send(address, key, method, where, body, type) {
    if (!addresses.test(address || "")) throw Error("Not a Postiz address");
    const response = await fetch(address + where, {
      method, body, redirect: "manual", signal: AbortSignal.timeout(where === "/upload" ? 30 * 60 * 1000 : 60000),
      headers: { Authorization: key, Accept: "application/json", ...(type && { "Content-Type": type }) },
    });
    return { status: response.status, body: await response.text() };
  }
  return {
    address: () => kept.address || "",
    forget() { kept = {}; fs.rmSync(file, { force: true }); },
    // The key is kept only after it has opened the list of accounts.
    async connect(address, key) {
      const answer = await send(address, key.trim(), "GET", "/integrations");
      if (answer.status === 200 && answer.body.startsWith("[")) {
        kept = { address, key: key.trim() };
        // Without a lock it is kept only until the program closes.
        const sealed = seal(JSON.stringify(kept));
        if (sealed) fs.writeFileSync(file, sealed, { mode: 0o600 });
      }
      return answer;
    },
    async call(method, where, body) {
      if (!Object.hasOwn(allowed, method) || !allowed[method].test(where)) throw Error("Not allowed");
      return send(kept.address, kept.key, method, where, method === "POST" ? body : undefined, method === "POST" && "application/json");
    },
    async upload(video) {
      const end = path.extname(video).toLowerCase(), form = new FormData();
      form.append("file", await fs.openAsBlob(video, { type: videoTypes[end] || "video/mp4" }), "video" + (end || ".mp4"));
      return send(kept.address, kept.key, "POST", "/upload", form);
    },
  };
};
