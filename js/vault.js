const Vault = (() => {
  const DB = 'e4u', STORE = 'keys', LS = 'e4u_account';
  const openDb = () => new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const idb = async (mode, fn) => {
    const db = await openDb();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); res(req && req.result); };
      tx.onerror = () => rej(tx.error);
    });
  };
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  async function masterKey() {
    let k = await idb('readonly', s => s.get('master'));
    if (!k) {
      k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await idb('readwrite', s => s.put(k, 'master'));
    }
    return k;
  }
  async function save(username, apiKey) {
    const key = await masterKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(apiKey));
    localStorage.setItem(LS, JSON.stringify({ username, iv: b64(iv), data: b64(ct) }));
  }
  async function load() {
    const raw = localStorage.getItem(LS);
    if (!raw) return null;
    try {
      const { username, iv, data } = JSON.parse(raw);
      const key = await masterKey();
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(data));
      return { username, apiKey: new TextDecoder().decode(pt) };
    } catch { return null; }
  }
  async function clear() {
    localStorage.removeItem(LS);
    try { await idb('readwrite', s => s.delete('master')); } catch {}
  }
  return { save, load, clear };
})();
