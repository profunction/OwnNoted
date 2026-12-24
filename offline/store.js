const localDB = new Promise((resolve,reject)=>{
 const request=indexedDB.open("OwnNoted-Offline",1)
 request.onupgradeneeded=()=>request.result.createObjectStore("workspace")
 request.onsuccess=()=>resolve(request.result)
 request.onerror=()=>reject(request.error)
})
async function offlineRequest(path,options){
 if(path!=="/api/state")throw Error("此版本仅支持离线笔记")
 const db=await localDB
 return new Promise((resolve,reject)=>{
   const tx=db.transaction("workspace",options?"readwrite":"readonly")
   const store=tx.objectStore("workspace")
   const get=store.get("state")
   let response
   get.onsuccess=()=>{
     const previous=get.result||{rev:0,items:[],timer:null}
     if(!options){response=Response.json(previous);return}
     const {uploads={},...next}=JSON.parse(options.body)
     if(next.rev!==previous.rev){response=new Response(null,{status:409});return}
     for(const [id,raw] of Object.entries(uploads))store.put(raw,"image:"+id)
     const keep=new Set(photoIds(next))
     for(const id of photoIds(previous)){
       if(!keep.has(id))store.delete("image:"+id)
     }
     next.rev++
     store.put(next,"state")
     response=Response.json({rev:next.rev})
   }
   tx.oncomplete=()=>resolve(response)
   tx.onabort=()=>reject(Error("未保存，请检查浏览器储存空间"))
 })
}
async function loadImage(img,id){
 const db=await localDB
 const get=db.transaction("workspace").objectStore("workspace").get("image:"+id)
 get.onsuccess=()=>{if(get.result)img.src="data:image/jpeg;base64,"+get.result}
}
async function inOfflineStore(mode, action) {
  const db = await localDB;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspace", mode);
    const result = action(tx.objectStore("workspace"));
    tx.oncomplete = () => resolve(typeof result === "function" ? result() : undefined);
    tx.onabort = () => reject(tx.error);
  });
}
function readOfflineSnapshot() {
  return inOfflineStore("readonly", store => {
    // Read only what is needed. The daily backups can be large.
    const snapshot = {}, keys = store.getAllKeys();
    keys.onsuccess = () => {
      for (const key of keys.result) if (key === "state" || key.startsWith("image:")) {
        store.get(key).onsuccess = event => { snapshot[key] = event.target.result; };
      }
    };
    return () => snapshot;
  });
}
const backupKeys = keys => keys.filter(key => key.startsWith("backup:")).sort().reverse();
function listOfflineBackups() {
  return inOfflineStore("readonly", store => {
    const keys = store.getAllKeys();
    return () => backupKeys(keys.result).map(key => key.slice(7));
  });
}
async function latestOfflineBackup() {
  return Number((await listOfflineBackups())[0] || 0);
}
function saveOfflineSnapshot(snapshot) {
  if (!snapshot.state) return;
  return inOfflineStore("readwrite", store => {
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      for (const key of backupKeys(keys.result).slice(4)) store.delete(key);
      store.put(snapshot, "backup:" + Date.now());
    };
  });
}
function loadOfflineBackup(timestamp) {
  return inOfflineStore("readonly", store => {
    const value = store.get("backup:" + timestamp);
    return () => value.result;
  });
}
