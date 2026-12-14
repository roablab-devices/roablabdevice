const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const script = html.slice(html.indexOf('const { createApp }'), html.lastIndexOf('</script>'));

function createBrowserEnv(initialHash = '') {
  const storage = new Map();
  const session = new Map();
  const listeners = new Map();
  const historyEntries = [{ state: null, url: initialHash || '' }];
  let historyIndex = 0;
  let scrollYValue = 0;
  const scrollCalls = [];

  const location = {
    get hash() {
      const u = historyEntries[historyIndex].url || '';
      const idx = u.indexOf('#');
      return idx >= 0 ? u.slice(idx) : '';
    },
    set hash(val) {
      const h = val.startsWith('#') ? val : '#' + val;
      historyEntries[historyIndex] = { ...historyEntries[historyIndex], url: h };
    }
  };

  const windowObj = {
    location,
    get scrollY() { return scrollYValue; },
    set scrollY(v) { scrollYValue = v; },
    scrollTo(opts) {
      const top = typeof opts === 'object' ? Number(opts.top || 0) : Number(opts || 0);
      scrollYValue = top;
      scrollCalls.push(top);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (listeners.has(type)) listeners.get(type).delete(fn);
    },
    dispatchEvent(type, event) {
      const set = listeners.get(type);
      if (set) for (const fn of [...set]) fn(event);
    },
    history: {
      get length() { return historyEntries.length; },
      get state() { return historyEntries[historyIndex].state; },
      pushState(state, _title, url) {
        historyEntries.splice(historyIndex + 1);
        historyEntries.push({ state, url: url !== undefined ? url : historyEntries[historyIndex].url });
        historyIndex = historyEntries.length - 1;
      },
      replaceState(state, _title, url) {
        historyEntries[historyIndex] = {
          state,
          url: url !== undefined ? url : historyEntries[historyIndex].url
        };
      },
      back() {
        if (historyIndex <= 0) return;
        historyIndex--;
        const st = historyEntries[historyIndex].state;
        setImmediate(() => windowObj.dispatchEvent('popstate', { state: st }));
      },
      forward() {
        if (historyIndex >= historyEntries.length - 1) return;
        historyIndex++;
        const st = historyEntries[historyIndex].state;
        setImmediate(() => windowObj.dispatchEvent('popstate', { state: st }));
      }
    }
  };

  const documentObj = {
    title: 'ROAB LAB - Hệ Thống Quản Lý Thiết Bị',
    body: { style: { overflow: '' } }
  };

  return {
    storage,
    session,
    windowObj,
    documentObj,
    scrollCalls,
    getHistoryEntries: () => historyEntries.map(e => ({ ...e })),
    getHistoryIndex: () => historyIndex,
    setScrollY: (v) => { scrollYValue = v; }
  };
}

function mountApp(env, { apiResponse = null, initialStaff = null } = {}) {
  if (initialStaff) {
    env.storage.set('slam_staff_user', JSON.stringify(initialStaff));
  }
  let config;
  const ctx = vm.createContext({
    Vue: { createApp: o => { config = o; return { mount() {} }; } },
    createApp: o => { config = o; return { mount() {} }; },
    window: env.windowObj,
    document: env.documentObj,
    URL,
    URLSearchParams,
    Date,
    localStorage: {
      getItem: k => env.storage.get(k) || null,
      setItem: (k, v) => env.storage.set(k, v),
      removeItem: k => env.storage.delete(k)
    },
    sessionStorage: {
      getItem: k => env.session.get(k) || null,
      setItem: (k, v) => env.session.set(k, v),
      removeItem: k => env.session.delete(k)
    },
    confirm: () => true,
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    fetch: async () => ({
      json: async () => apiResponse || {
        success: true,
        schema_version: 2,
        devices: [
          { device_id: 'MCU-01', name: 'ESP32-S3', category: 'MCU/SBC', status: 'Trong kho', usage_mode: 'portable', tracking_mode: 'individual', total_quantity: 1, stock: { available: 1, total: 1 } },
          { device_id: 'ROBOT', name: 'reBot Arm', category: 'Robot', status: 'Trong kho', usage_mode: 'lab', tracking_mode: 'individual', total_quantity: 1, stock: { available: 1, total: 1 } }
        ],
        whitelist: [],
        audit_queue: [],
        edit_logs: [],
        loans: [],
        quantity_returns: [],
        bookings: []
      }
    })
  });

  vm.runInContext(script, ctx);

  const rawData = config.data();
  const computedGetters = {};
  for (const [k, fn] of Object.entries(config.computed)) {
    computedGetters[k] = fn;
  }

  let prevNavKey;
  let prevHasModal;
  const pendingTicks = [];

  const app = new Proxy(rawData, {
    get(target, prop) {
      if (prop === '$nextTick') return (fn) => pendingTicks.push(fn);
      if (prop in computedGetters) return computedGetters[prop].call(app);
      if (prop in config.methods) return config.methods[prop].bind(app);
      return target[prop];
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    }
  });

  function flushWatchers() {
    const nextNavKey = app.navKey;
    if (nextNavKey !== prevNavKey) {
      prevNavKey = nextNavKey;
      config.watch.navKey.call(app, nextNavKey);
    }
    const nextHasModal = app.hasOpenModal;
    if (nextHasModal !== prevHasModal) {
      prevHasModal = nextHasModal;
      config.watch.hasOpenModal.call(app, nextHasModal);
    }
    while (pendingTicks.length) {
      const fn = pendingTicks.shift();
      fn();
    }
  }

  config.mounted.call(app);
  prevNavKey = app.navKey;
  prevHasModal = app.hasOpenModal;

  return { app, config, flushWatchers, unmount: () => config.beforeUnmount.call(app) };
}

const tick = () => new Promise(r => setImmediate(r));

(async () => {
  // 1. Multi-step view & tab navigation + Back/Forward
  {
    const env = createBrowserEnv('');
    const { app, flushWatchers, unmount } = mountApp(env);
    await tick(); flushWatchers();
    assert.equal(app.currentViewMode, 'SHOWROOM');
    assert.equal(env.windowObj.location.hash, '');
    assert.equal(app.showBackBar, false);

    app.openResourceWorkspace('AGENDA'); flushWatchers();
    assert.equal(app.currentViewMode, 'RESOURCES');
    assert.equal(app.resourceTab, 'AGENDA');
    assert.equal(env.windowObj.location.hash, '#resources/agenda');
    assert.equal(app.showBackBar, true);
    assert.equal(app.navPrevLabel, 'Thiết bị');

    app.resourceTab = 'LOANS'; flushWatchers();
    assert.equal(env.windowObj.location.hash, '#resources/loans');
    assert.equal(env.getHistoryEntries().length, 3);

    env.windowObj.history.back(); await tick(); flushWatchers();
    assert.equal(app.currentViewMode, 'RESOURCES');
    assert.equal(app.resourceTab, 'AGENDA');

    env.windowObj.history.back(); await tick(); flushWatchers();
    assert.equal(app.currentViewMode, 'SHOWROOM');

    env.windowObj.history.forward(); await tick(); flushWatchers();
    assert.equal(app.currentViewMode, 'RESOURCES');
    assert.equal(app.resourceTab, 'AGENDA');
    unmount();
  }

  // 2. Modal open & Browser Back dismiss + X close pops history cleanly
  {
    const env = createBrowserEnv('');
    const { app, flushWatchers, unmount } = mountApp(env);
    await tick(); flushWatchers();

    app.openPinoutModal(app.devices[0]); flushWatchers();
    assert.equal(app.pinoutModal.device_id, 'MCU-01');
    assert.equal(env.documentObj.body.style.overflow, 'hidden');
    assert.match(env.windowObj.location.hash, /modal=pinout/);

    env.windowObj.history.back(); await tick(); flushWatchers();
    assert.equal(app.pinoutModal, null);
    assert.equal(env.documentObj.body.style.overflow, '');
    assert.equal(app.currentViewMode, 'SHOWROOM');

    // Close via X button pops history instead of leaving duplicate entry
    app.openHistoryModal(app.devices[0]); flushWatchers();
    assert.equal(env.getHistoryIndex(), 1);
    app.closeHistoryModal(); flushWatchers(); await tick();
    assert.equal(app.historyModal, null);
    assert.equal(env.getHistoryIndex(), 0);
    unmount();
  }

  // 3. Rapid close-then-open (queuedAfterBack)
  {
    const env = createBrowserEnv('');
    const { app, flushWatchers, unmount } = mountApp(env);
    await tick(); flushWatchers();

    app.openPinoutModal(app.devices[0]); flushWatchers();
    app.closePinoutModal(); flushWatchers(); // triggers async history.back()
    app.openHistoryModal(app.devices[0]); flushWatchers(); // queued while pendingBacks > 0
    await tick(); flushWatchers();
    assert.equal(app.historyModal.device_id, 'MCU-01');
    assert.match(env.windowObj.location.hash, /modal=history/);
    unmount();
  }

  // 4. Nested custody + loanAction 2-step back & Escape key
  {
    const env = createBrowserEnv('');
    const { app, flushWatchers, unmount } = mountApp(env, {
      initialStaff: { user_id: 'admin', full_name: 'Admin', role: 'ADMIN' }
    });
    await tick(); flushWatchers();

    app.enterAdminMode(); flushWatchers();
    const qtyDev = { device_id: 'MOT-01', name: 'Motor', tracking_mode: 'quantity', usage_mode: 'portable', stock: { total: 5, available: 5, borrowed: 0, pending: 0, faulty: 0 } };
    app.devices.push(qtyDev);
    app.openAdminCustodyModal(qtyDev); flushWatchers();
    assert.equal(app.adminCustodyDevice.device_id, 'MOT-01');

    app.toggleAdminLoanAction({ loan_id: 'LN1', outstanding: 2, user_id: 'sv01', purpose: 'Test' }, 'return');
    flushWatchers();
    assert.equal(app.adminLoanAction.loan_id, 'LN1');

    // Escape closes nested loanAction first
    env.windowObj.dispatchEvent('keydown', { key: 'Escape' });
    flushWatchers(); await tick();
    assert.equal(app.adminLoanAction, null);
    assert.equal(app.adminCustodyDevice.device_id, 'MOT-01');

    // Second Escape closes custody modal
    env.windowObj.dispatchEvent('keydown', { key: 'Escape' });
    flushWatchers(); await tick();
    assert.equal(app.adminCustodyDevice, null);
    assert.equal(app.currentViewMode, 'ADMIN');
    unmount();
  }

  // 5. Busy & resourceRetryPending guard on popstate
  {
    const env = createBrowserEnv('');
    const { app, flushWatchers, unmount } = mountApp(env);
    await tick(); flushWatchers();

    app.currentStudent = { user_id: 'sv01', full_name: 'An', role: 'STUDENT' };
    app.openResourceDialog('borrow', app.devices[0]); flushWatchers();
    app.resourceRetryPending = true;

    env.windowObj.history.back(); await tick(); flushWatchers();
    assert.ok(app.resourceDialog, 'Retry pending keeps resourceDialog open on popstate');
    assert.match(app.toastMessage, /Đang chờ xác nhận/);
    unmount();
  }

  // 6. Permission guard after logoutStaff()
  {
    const env = createBrowserEnv('');
    const { app, flushWatchers, unmount } = mountApp(env, {
      initialStaff: { user_id: 'admin', full_name: 'Admin', role: 'ADMIN' }
    });
    await tick(); flushWatchers();

    app.enterAdminMode(); flushWatchers();
    app.adminSubTab = 'LOGS'; flushWatchers();
    app.logoutStaff(); flushWatchers();
    assert.equal(app.currentViewMode, 'SHOWROOM');

    env.windowObj.history.back(); await tick(); flushWatchers();
    assert.equal(app.currentViewMode, 'SHOWROOM', 'Unauthorized history entry falls back to SHOWROOM');
    unmount();
  }

  // 7. Cold hash load + pendingHashModal after fetchData()
  {
    const env = createBrowserEnv('#showroom?modal=pinout&device=MCU-01');
    const { app, flushWatchers, unmount } = mountApp(env);
    await tick(); flushWatchers();
    assert.equal(app.pinoutModal.device_id, 'MCU-01');
    unmount();
  }

  // 8. Scroll restoration & navigateBack() deep-link fallback
  {
    const env = createBrowserEnv('#admin/logs');
    const { app, flushWatchers, unmount } = mountApp(env, {
      initialStaff: { user_id: 'admin', full_name: 'Admin', role: 'ADMIN' }
    });
    await tick(); flushWatchers();
    assert.equal(app.currentViewMode, 'ADMIN');
    assert.equal(app.adminSubTab, 'LOGS');

    app.navigateBack(); flushWatchers();
    assert.equal(app.adminSubTab, 'DEVICES');
    unmount();
  }

  // 8b. Scroll restoration & navigateBack() from ADMIN/DEVICES at cursor 0 -> SHOWROOM
  {
    const env = createBrowserEnv('#admin/devices');
    const { app, flushWatchers, unmount } = mountApp(env, {
      initialStaff: { user_id: 'admin', full_name: 'Admin', role: 'ADMIN' }
    });
    await tick(); flushWatchers();
    app.navigateBack(); flushWatchers();
    assert.equal(app.currentViewMode, 'SHOWROOM');

    // Scroll save & restore
    env.setScrollY(420);
    app.openResourceWorkspace('AGENDA'); flushWatchers();
    env.windowObj.history.back(); await tick(); flushWatchers();
    assert.equal(env.windowObj.scrollY, 420);
    unmount();
  }

  console.log('PASS: 8 navigation, history, modal back-stack, Escape, guard, hash-routing, and scroll scenarios');
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
