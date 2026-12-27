// Large open-source parts. Each one is read only when it is first used, so the notebook itself stays quick to open.
const extraParts = new Map();
// Device sync needs this, and web views before version 119 do not have it.
Promise.withResolvers ||= function () {
  let resolve, reject;
  const promise = new this((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
// Not named .gz: Android unpacks such files while the app is built and changes their names.
async function extraBytes(name) {
  const packed = $("extra-" + name)?.textContent;
  if (packed) {
    const bytes = Uint8Array.from(atob(packed), letter => letter.charCodeAt(0));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  const response = await fetch(`extras/${name}`);
  if (!response.ok) throw Error(tr("无法载入这个功能，请重新安装应用。"));
  return response.arrayBuffer();
}
const extraUrl = async name => URL.createObjectURL(new Blob([await extraBytes(name)], { type: "text/javascript" }));
function loadExtra(name) {
  if (!extraParts.has(name)) {
    const loading = extraUrl(name).then(url => new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.onload = () => { URL.revokeObjectURL(url); resolve(); };
      script.onerror = () => reject(Error(tr("无法载入这个功能，请重新安装应用。")));
      script.src = url;
      document.head.append(script);
    }));
    loading.catch(() => extraParts.delete(name));
    extraParts.set(name, loading);
  }
  return extraParts.get(name);
}
function downloadFile(blob, name) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
}
