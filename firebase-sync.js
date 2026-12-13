/* Sam Garage.tsi shared content layer. Requires firebase compat SDK and firebase-config.js. */
(function () {
  'use strict';

  var settingKeys = ['sg_profile', 'sg_banner', 'sg_video', 'sg_rifa', 'sg_custom_links', 'sg_manutencao'];
  var state = { db: null, auth: null, ready: false, catalog: null, productsInitialized: false, settings: Object.create(null) };

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }
  function normalizedEmail(value) { return String(value || '').trim().toLowerCase(); }
  function isAdmin(user) {
    return !!user && normalizedEmail(user.email) === normalizedEmail(window.SG_ADMIN_EMAIL);
  }
  function mergeProfile(base, media) {
    var merged = Object.assign({}, base || {});
    if (media && Object.prototype.hasOwnProperty.call(media, 'avatar')) merged.avatar = media.avatar;
    if (media && Object.prototype.hasOwnProperty.call(media, 'banner')) merged.banner = media.banner;
    return merged;
  }
  function reportError(error) {
    console.error('Sam Garage Firebase:', error);
    if (typeof window.showToast === 'function') window.showToast('Não foi possível sincronizar. Confira o Firebase.', 'error');
  }
  function renderRemoteChange(key) {
    if (typeof window.applyProfile === 'function' && key === 'sg_profile') window.applyProfile();
    if (typeof window.renderPage === 'function') window.renderPage();
    if (typeof window.renderQuickLinks === 'function') window.renderQuickLinks();
    if (typeof window.renderManutencao === 'function') window.renderManutencao();
  }
  function requireAdmin() {
    if (!state.auth || !isAdmin(state.auth.currentUser)) throw new Error('Entre com a conta administradora para salvar alterações.');
  }

  async function initialize() {
    var config = window.SG_FIREBASE_CONFIG || {};
    if (!window.firebase || !config.apiKey || config.apiKey.indexOf('PASTE_') === 0 || !config.appId || config.appId.indexOf('PASTE_') === 0) return false;
    try {
      if (!firebase.apps.length) firebase.initializeApp(config);
      state.auth = firebase.auth();
      state.db = firebase.firestore();

      var catalogRef = state.db.collection('content').doc('catalog');
      var initial = await Promise.all([
        catalogRef.get(),
        state.db.collection('productChunks').get(),
        Promise.all(settingKeys.map(function (key) { return state.db.collection('content').doc(key).get(); })),
        state.db.collection('content').doc('profile_media').get()
      ]);
      var catalogDoc = initial[0];
      var productsSnap = initial[1];
      var catalogValue = catalogDoc.exists ? catalogDoc.data() : {};
      var categoryValue = catalogValue.categories;
      state.productsInitialized = catalogValue.productsInitialized === true;
      if (categoryValue || !productsSnap.empty) {
        var fallback = typeof window.loadData === 'function' ? window.loadData() : { cats: [], prods: [] };
        state.catalog = {
          cats: Array.isArray(categoryValue) ? categoryValue : fallback.cats,
          prods: productsSnap.empty && !state.productsInitialized ? fallback.prods : productsSnap.docs.reduce(function (all, doc) { return all.concat(doc.data().products || []); }, [])
        };
      }
      initial[2].forEach(function (doc, index) {
        if (doc.exists && Object.prototype.hasOwnProperty.call(doc.data(), 'value')) state.settings[settingKeys[index]] = doc.data().value;
      });
      if (initial[3].exists) state.settings.sg_profile = mergeProfile(state.settings.sg_profile, initial[3].data());
      state.ready = true;

      catalogRef.onSnapshot(function (snap) {
        if (!snap.exists && !state.catalog) return;
        var fallback = state.catalog || (typeof window.loadData === 'function' ? window.loadData() : { cats: [], prods: [] });
        state.productsInitialized = snap.exists && snap.data().productsInitialized === true;
        state.catalog = { cats: snap.exists && Array.isArray(snap.data().categories) ? snap.data().categories : fallback.cats, prods: fallback.prods };
        renderRemoteChange('catalog');
      }, reportError);
      state.db.collection('productChunks').onSnapshot(function (snap) {
        var fallback = state.catalog || (typeof window.loadData === 'function' ? window.loadData() : { cats: [], prods: [] });
        var products = snap.docs.reduce(function (all, doc) { return all.concat(doc.data().products || []); }, []);
        if (snap.empty && !state.productsInitialized) products = fallback.prods;
        state.catalog = { cats: fallback.cats, prods: products };
        renderRemoteChange('catalog');
      }, reportError);
      settingKeys.forEach(function (key) {
        state.db.collection('content').doc(key).onSnapshot(function (snap) {
          if (!snap.exists || !Object.prototype.hasOwnProperty.call(snap.data(), 'value')) return;
          state.settings[key] = key === 'sg_profile' ? mergeProfile(snap.data().value, state.settings.sg_profile) : snap.data().value;
          try { localStorage.setItem(key, JSON.stringify(state.settings[key])); } catch (e) {}
          renderRemoteChange(key);
        }, reportError);
      });
      state.db.collection('content').doc('profile_media').onSnapshot(function (snap) {
        if (!snap.exists) return;
        state.settings.sg_profile = mergeProfile(state.settings.sg_profile, snap.data());
        renderRemoteChange('sg_profile');
      }, reportError);
      return true;
    } catch (error) {
      reportError(error);
      return false;
    }
  }

  async function saveSetting(key, value) {
    if (key === 'sg_visits' || key === 'sg_password') {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
      return;
    }
    if (!settingKeys.includes(key)) return;
    requireAdmin();
    var safeValue = clone(value);
    if (key === 'sg_profile' && safeValue && typeof safeValue === 'object') {
      delete safeValue.adminEmail;
      var media = { avatar: safeValue.avatar || null, banner: safeValue.banner || null };
      delete safeValue.avatar;
      delete safeValue.banner;
      state.settings[key] = mergeProfile(safeValue, media);
      try { localStorage.setItem(key, JSON.stringify(state.settings[key])); } catch (e) {}
      await Promise.all([
        state.db.collection('content').doc(key).set({ value: safeValue, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }),
        state.db.collection('content').doc('profile_media').set(Object.assign(media, { updatedAt: firebase.firestore.FieldValue.serverTimestamp() }))
      ]);
      return;
    }
    state.settings[key] = safeValue;
    try { localStorage.setItem(key, JSON.stringify(safeValue)); } catch (e) {}
    await state.db.collection('content').doc(key).set({ value: safeValue, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
  }

  async function saveCatalog(cats, products) {
    requireAdmin();
    state.catalog = { cats: clone(cats), prods: clone(products) };
    state.productsInitialized = true;
    try {
      localStorage.setItem('sg_cats', JSON.stringify(cats));
      localStorage.setItem('sg_prods', JSON.stringify(products));
    } catch (e) {}
    var db = state.db;
    var existing = await db.collection('productChunks').get();
    var chunks = [], current = [], currentBytes = 2, maxBytes = 450000;
    products.forEach(function (product) {
      var bytes = new Blob([JSON.stringify(product)]).size + (current.length ? 1 : 0);
      if (bytes > maxBytes) throw new Error('A foto do produto é grande demais para sincronizar. Reduza a imagem e tente novamente.');
      if (current.length && currentBytes + bytes > maxBytes) { chunks.push(current); current = []; currentBytes = 2; }
      current.push(product); currentBytes += bytes;
    });
    if (current.length) chunks.push(current);
    var writes = chunks.map(function (items, index) { return { type: 'set', ref: db.collection('productChunks').doc('chunk-' + index), value: { products: items } }; });
    existing.docs.forEach(function (doc) { if (Number(doc.id.slice(6)) >= chunks.length) writes.push({ type: 'delete', ref: doc.ref }); });
    await db.collection('content').doc('catalog').set({ categories: cats, productsInitialized: true, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    for (var index = 0; index < writes.length; index += 450) {
      var batch = db.batch();
      writes.slice(index, index + 450).forEach(function (write) {
        if (write.type === 'delete') batch.delete(write.ref);
        else batch.set(write.ref, write.value);
      });
      await batch.commit();
    }
  }

  async function login(email, password) {
    var result = await state.auth.signInWithEmailAndPassword(normalizedEmail(email), password);
    if (!isAdmin(result.user)) {
      await state.auth.signOut();
      throw new Error('Este e-mail não tem acesso ao admin.');
    }
    await seedIfEmpty();
    return result.user;
  }

  async function resetPassword(email) {
    if (normalizedEmail(email) !== normalizedEmail(window.SG_ADMIN_EMAIL)) throw new Error('Use o e-mail configurado para o admin.');
    await state.auth.sendPasswordResetEmail(normalizedEmail(email));
  }

  async function changePassword(currentPassword, newPassword) {
    var user = state.auth && state.auth.currentUser;
    if (!isAdmin(user)) throw new Error('Entre novamente para alterar a senha.');
    var credential = firebase.auth.EmailAuthProvider.credential(user.email, currentPassword);
    await user.reauthenticateWithCredential(credential);
    await user.updatePassword(newPassword);
  }

  async function seedIfEmpty() {
    requireAdmin();
    var catalogRef = state.db.collection('content').doc('catalog');
    var result = await Promise.all([catalogRef.get(), state.db.collection('productChunks').limit(1).get()]);
    var catalogData = result[0].exists ? result[0].data() : {};
    if (!result[1].empty || catalogData.productsInitialized === true) return;
    var data = typeof window.loadData === 'function' ? window.loadData() : null;
    if (!data) return;
    await saveCatalog(data.cats || [], data.prods || []);
    if (result[0].exists) return;
    for (var i = 0; i < settingKeys.length; i++) {
      var key = settingKeys[i];
      var current = typeof window.ls === 'function' ? window.ls(key, key === 'sg_custom_links' ? [] : {}) : undefined;
      if (current !== undefined) await saveSetting(key, current);
    }
  }

  window.SG_SYNC = {
    initialize: initialize,
    get ready() { return state.ready; },
    get configured() { return state.ready; },
    getData: function () { return state.catalog ? clone(state.catalog) : null; },
    getSetting: function (key) { return Object.prototype.hasOwnProperty.call(state.settings, key) ? clone(state.settings[key]) : undefined; },
    saveSetting: saveSetting,
    saveCatalog: saveCatalog,
    login: login,
    resetPassword: resetPassword,
    changePassword: changePassword,
    isAdmin: isAdmin,
    seedIfEmpty: seedIfEmpty,
    auth: function () { return state.auth; }
  };
})();

