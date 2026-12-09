/* A recovery code is a bearer secret. Only its hash is used as a document ID. */
(() => {
  const game = 'prefecture-quest';
  const saveKey = keys.store;
  const metaKey = saveKey + '-cloud-v1';
  const dialog = document.getElementById('cloudDialog');
  const status = dialog.querySelector('[role=status]');
  const output = dialog.querySelector('output');
  const input = dialog.querySelector('input');
  const encoder = new TextEncoder();
  let clientPromise, timer, busy = false, retry = 5000;

  const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
  const digest = async text => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));
  const metadata = () => JSON.parse(localStorage.getItem(metaKey) || 'null');
  const persist = data => localStorage.setItem(metaKey, JSON.stringify(data));
  const snapshot = () => localStorage.getItem(saveKey) || JSON.stringify(records);
  const lock = (key, fn) => navigator.locks ? navigator.locks.request(key, fn) : fn();

  function client() {
    if (!clientPromise) clientPromise = Promise.all(['app', 'auth', 'firestore'].map(name =>
      import('https://www.gstatic.com/firebasejs/12.18.0/firebase-' + name + '.js')
    )).then(async ([apps, auths, db]) => {
      const app = apps.getApps().find(item => item.name === game + '-save') || apps.initializeApp({
        projectId: 'castor-kanji-quest-8def2', apiKey: 'AIzaSyC_pFjqjfzpxexW9t4swhaNJoXZOlDeDbc',
        appId: '1:314149178071:web:17ff623bf02b5f59babe92'
      }, game + '-save');
      const auth = auths.getAuth(app);
      await auth.authStateReady();
      if (!auth.currentUser) await auths.signInAnonymously(auth);
      return {db, store: db.getFirestore(app)};
    }).catch(err => { clientPromise = null; throw err; });
    return clientPromise;
  }

  async function address(code) {
    const {db, store} = await client();
    const id = await digest(game + '/' + code);
    const bytes = Uint8Array.from(code.match(/../g), pair => parseInt(pair, 16));
    const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
    return {db, store, ref: db.doc(store, 'kairiGameSaves', id), key};
  }

  function showCode(meta) {
    output.textContent = meta?.base ? meta.code.toUpperCase().match(/.{4}/g).join('-') : '';
  }

  function schedule(delay = 1000) {
    clearTimeout(timer);
    timer = setTimeout(sync, delay);
  }

  async function sync() {
    if (busy) { schedule(); return; }
    busy = true;
    try {
      await lock(metaKey, async () => {
        let meta = metadata();
        if (!meta) {
          meta = {code: hex(crypto.getRandomValues(new Uint8Array(16))), base: null};
          persist(meta);
        }
        showCode(meta);
        const raw = snapshot();
        const hash = await digest(raw);
        if (hash !== meta.base) {
          const {db, store, ref, key} = await address(meta.code);
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const encrypted = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, encoder.encode(raw));
          await db.runTransaction(store, async tx => {
            const record = await tx.get(ref);
            const remote = record.exists() ? record.data().hash : null;
            if (remote === hash) return;
            if (remote !== meta.base) throw Error('save-conflict');
            tx.set(ref, {hash, iv:db.Bytes.fromUint8Array(iv), data:db.Bytes.fromUint8Array(new Uint8Array(encrypted))});
          });
          if (metadata()?.code !== meta.code) return;
          persist({...meta, base:hash});
          if (snapshot() !== raw) schedule();
        }
        showCode(metadata());
        status.textContent = 'この端末の進みぐあいを保存しました。';
        retry = 5000;
      });
    } catch (error) {
      if (error.message === 'save-conflict') {
        status.textContent = 'ほかの端末の記録があります。その記録で続けるには、このコードで復元してください。';
      } else {
        status.textContent = 'クラウド保存は未確認です。通信できるときに再試行します。';
        schedule(retry);
        retry = Math.min(120000, retry * 2);
      }
    } finally { busy = false; }
  }

  async function restore() {
    const code = input.value.normalize('NFKC').replace(/[\s-]/g, '').toLowerCase();
    if (!/^[a-f0-9]{32}$/.test(code)) { status.textContent = 'このゲームの復元コードをすべて入力してください。'; return; }
    const button = dialog.querySelector('[data-restore]');
    button.disabled = true;
    try {
      await lock(metaKey, async () => {
        const {db, ref, key} = await address(code);
        const record = await db.getDocFromServer(ref);
        if (!record.exists()) throw Error();
        const {iv, data, hash} = record.data();
        const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:iv.toUint8Array()}, key, data.toUint8Array());
        const raw = new TextDecoder().decode(plain);
        if (await digest(raw) !== hash) throw Error();
        const saved = JSON.parse(raw);
        if (!valid(saved)) throw Error();
        const summary = '学習した都道府県 ' + saved.seen.length + ' 件';
        if (!confirm(summary + ' の記録で、この端末の進みぐあいを置きかえますか？')) return;
        await lock(saveKey, () => {
          const prior = localStorage.getItem(saveKey);
          localStorage.setItem(saveKey, raw);
          try { persist({code, base:hash}); }
          catch (error) {
            if (prior === null) localStorage.removeItem(saveKey); else localStorage.setItem(saveKey, prior);
            throw error;
          }

          location.reload();
        });
      });
    } catch { status.textContent = '復元できませんでした。通信と、このゲームのコードを確認してください。'; }
    finally { button.disabled = false; }
  }

  window.openCloudSave = () => {
    dialog.showModal();
    showCode(metadata());
    schedule(0);
  };
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.querySelector('[data-restore]').onclick = restore;
  document.addEventListener('kairi-save', () => schedule());
  window.addEventListener('online', () => schedule(0));
  window.addEventListener('storage', event => { if (event.key === saveKey) schedule(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); else schedule(0); });
  schedule(0);
})();
