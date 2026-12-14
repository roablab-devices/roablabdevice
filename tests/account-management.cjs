const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const codeSource = fs.readFileSync(path.join(__dirname, '../Code.gs'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const frontendScript = html.slice(html.indexOf('const { createApp }'), html.lastIndexOf('</script>'));

function setupBackend() {
  const devices = [['header'], ['D1', 'Device 1', '', '', '', '', '', '', 'Trong kho', '', '', '', '']];
  const logs = [['header']];
  const users = [
    ['ID', 'PIN', 'Name', 'Phone', 'Role', 'Khóa'],
    ['admin', 'admin-pin-123', 'Admin Lab', '0900000001', 'ADMIN', ''],
    ['qa01', 'qa-pin-1234', 'Inspector One', '0900000002', 'INSPECTOR', ''],
    ['sv01', 'student-pin-1', 'Nguyen Van An', '0900000003', 'STUDENT', 'K68'],
    ['sv02', '', 'Tran Thi Binh', '0900000004', 'STUDENT', 'K69']
  ];
  const loans = [['loan_id', 'device_id', 'user_id', 'user_name', 'quantity', 'purpose', 'note', 'created_at', 'request_id', 'request_hash']];
  const returns = [['return_id', 'loan_id', 'device_id', 'user_id', 'user_name', 'quantity', 'condition', 'note', 'audit_status', 'auditor', 'audit_note', 'created_at', 'repaired_at', 'request_id', 'request_hash']];
  const bookings = [['booking_id', 'device_id', 'user_id', 'user_name', 'kind', 'quantity', 'start_at', 'end_at', 'purpose', 'note', 'status', 'approver', 'review_note', 'actual_start', 'actual_end', 'finish_condition', 'finish_note', 'created_at', 'updated_at', 'request_id', 'request_hash', 'session']];

  const cache = new Map();
  function sheet(rows) {
    return {
      getDataRange: () => ({ getValues: () => rows.map(r => [...r]) }),
      getLastRow: () => rows.length,
      appendRow: row => { rows.push(row); },
      deleteRow: r => { rows.splice(r - 1, 1); },
      getRange: (r, c) => ({
        setValue: value => { rows[r - 1][c - 1] = value; },
        setFormula: value => { rows[r - 1][c - 1] = value; }
      })
    };
  }
  const sheets = { Devices: sheet(devices), Logs: sheet(logs), Users: sheet(users), Loans: sheet(loans), Returns: sheet(returns), Bookings: sheet(bookings) };
  const ctx = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n] }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k), put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ setMimeType: () => JSON.parse(text) }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (_alg, value) => Array.from(require('node:crypto').createHash('sha256').update(value).digest()),
      formatDate: () => '2026-12-14 21:38:00',
      getUuid: (() => { let n = 0; return () => 'uuid-' + (++n); })()
    }
  });
  vm.runInContext(codeSource, ctx);

  const adminSession = ctx.inventorySession({ user_id: 'admin' });
  const qaSession = ctx.inventorySession({ user_id: 'qa01' });
  const sv01Session = ctx.inventorySession({ user_id: 'sv01' });

  return {
    ctx, users, devices, loans, bookings, logs,
    adminSession, qaSession, sv01Session,
    get: () => ctx.doGet({}),
    post: p => ctx.doPost({ postData: { contents: JSON.stringify(p) } })
  };
}

// --- 1. Backend tests ---
{
  const b = setupBackend();
  const data = b.get();
  assert.equal(data.success, true);
  const sv01 = data.whitelist.find(u => u.user_id === 'sv01');
  const sv02 = data.whitelist.find(u => u.user_id === 'sv02');
  assert.equal(sv01.has_pin, true);
  assert.equal(sv02.has_pin, false);
  assert.equal('pin' in sv01, false, 'Whitelist must never expose PIN');

  // Non-admin cannot create/delete users
  assert.equal(b.post({ action: 'admin_save_user', staff_session: b.qaSession, is_new: true, user_id: 'sv03', full_name: 'C', role: 'STUDENT' }).success, false);
  assert.equal(b.post({ action: 'admin_delete_user', staff_session: b.qaSession, user_id: 'sv02' }).success, false);

  // Admin creates new user
  const created = b.post({ action: 'admin_save_user', staff_session: b.adminSession, is_new: true, user_id: 'sv03', full_name: '=1+1', phone: '0911', cohort: 'K70', role: 'STUDENT', pin: 'init-pin-123' });
  assert.equal(created.success, true);
  assert.equal(b.users.find(r => r[0] === 'sv03')[2], "'=1+1", 'Formula escaping applied');
  assert.equal(b.post({ action: 'user_login', user_id: 'sv03', pin: 'init-pin-123' }).success, true);

  // Duplicate user rejected
  assert.equal(b.post({ action: 'admin_save_user', staff_session: b.adminSession, is_new: true, user_id: 'SV03', full_name: 'Dup', role: 'STUDENT' }).success, false);

  // Self-demotion & last-admin demotion rejected
  assert.equal(b.post({ action: 'admin_save_user', staff_session: b.adminSession, is_new: false, user_id: 'admin', full_name: 'Admin Lab', role: 'STUDENT' }).success, false);

  // Edit user
  assert.equal(b.post({ action: 'admin_save_user', staff_session: b.adminSession, is_new: false, user_id: 'sv03', full_name: 'Le Van Cuong', phone: '0922', cohort: 'K70', role: 'INSPECTOR' }).success, true);
  assert.equal(b.users.find(r => r[0] === 'sv03')[4], 'INSPECTOR');

  // Delete user blocked when holding device, loan, or active booking
  b.devices[1][8] = 'Đang mượn';
  b.devices[1][9] = 'sv02';
  assert.equal(b.post({ action: 'admin_delete_user', staff_session: b.adminSession, user_id: 'sv02' }).success, false);
  b.devices[1][8] = 'Trong kho';
  b.devices[1][9] = '';

  // Self-delete & last-admin delete rejected
  assert.equal(b.post({ action: 'admin_delete_user', staff_session: b.adminSession, user_id: 'admin' }).success, false);

  // Delete sv02 succeeds
  assert.equal(b.post({ action: 'admin_delete_user', staff_session: b.adminSession, user_id: 'sv02' }).success, true);
  assert.equal(b.users.some(r => r[0] === 'sv02'), false);

  // Member self-service password change
  assert.equal(b.post({ action: 'user_change_password', session: b.sv01Session, current_pin: 'wrong-pin', new_pin: 'new-student-pin' }).success, false);
  assert.equal(b.post({ action: 'user_change_password', session: b.sv01Session, current_pin: 'student-pin-1', new_pin: 'short' }).success, false);
  assert.equal(b.post({ action: 'user_change_password', session: b.sv01Session, current_pin: 'student-pin-1', new_pin: 'student-pin-1' }).success, false);

  const selfRes = b.post({ action: 'user_change_password', session: b.sv01Session, current_pin: 'student-pin-1', new_pin: 'new-student-pin-99' });
  assert.equal(selfRes.success, true);
  assert.ok(selfRes.session && selfRes.session !== b.sv01Session, 'Issues fresh session');
  assert.equal(b.post({ action: 'user_login', user_id: 'sv01', pin: 'student-pin-1' }).success, false, 'Old PIN rejected');
  assert.equal(b.post({ action: 'user_login', user_id: 'sv01', pin: 'new-student-pin-99' }).success, true, 'New PIN accepted');

  // Throttle after 5 wrong attempts
  for (let i = 0; i < 5; i++) {
    assert.equal(b.post({ action: 'user_change_password', session: b.qaSession, current_pin: 'bad-pin', new_pin: 'valid-new-pin-1' }).success, false);
  }
  const throttled = b.post({ action: 'user_change_password', session: b.qaSession, current_pin: 'qa-pin-1234', new_pin: 'valid-new-pin-1' });
  assert.equal(throttled.success, false);
  assert.match(throttled.message, /quá nhiều lần/);
}

// --- 2. Frontend tests ---
(async () => {
  let config;
  const storage = new Map();
  const session = new Map();
  const calls = [];
  const ctx = vm.createContext({
    Vue: { createApp: o => { config = o; return { mount() {} }; } },
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    sessionStorage: { getItem: k => session.get(k) || null, setItem: (k, v) => session.set(k, v), removeItem: k => session.delete(k) },
    URL,
    URLSearchParams,
    Date,
    confirm: () => true,
    setTimeout,
    clearTimeout,
    fetch: async (_url, opts) => {
      if (opts && opts.method === 'POST') {
        const body = JSON.parse(opts.body);
        calls.push(body);
        if (body.action === 'user_change_password') {
          return { json: async () => ({ success: true, session: 'FRESH-STU-SESSION', message: 'Đã đổi mật khẩu thành công!' }) };
        }
        return { json: async () => ({ success: true, message: 'OK' }) };
      }
      return {
        json: async () => ({
          success: true,
          devices: [],
          whitelist: [
            { user_id: 'admin', full_name: 'Admin Lab', role: 'ADMIN', cohort: '', phone: '', has_pin: true },
            { user_id: 'sv01', full_name: 'Nguyen Van An', role: 'STUDENT', cohort: 'K68', phone: '0901', has_pin: true },
            { user_id: 'sv02', full_name: 'Tran Thi Binh', role: 'STUDENT', cohort: 'K69', phone: '', has_pin: false }
          ],
          audit_queue: [],
          edit_logs: [],
          loans: [],
          quantity_returns: [],
          bookings: []
        })
      };
    }
  });
  vm.runInContext(frontendScript, ctx);
  const app = config.data();
  Object.entries(config.methods).forEach(([k, fn]) => { app[k] = fn.bind(app); });
  Object.entries(config.computed).forEach(([k, fn]) => { Object.defineProperty(app, k, { get: fn.bind(app) }); });

  app.adminUser = { user_id: 'admin', full_name: 'Admin Lab', role: 'ADMIN' };
  app.staffSession = 'STAFF-TOK';
  await app.fetchData();

  // openPasswordModal ignores MouseEvent
  app.openPasswordModal({ type: 'click' });
  assert.equal(app.passwordForm.target_id, '');
  app.openPasswordModal('sv01');
  assert.equal(app.passwordForm.target_id, 'sv01');
  app.closePasswordModal();

  // Role filter & search in adminAccountResults
  app.adminAccountRoleFilter = 'ADMIN';
  assert.equal(app.adminAccountResults.length, 1);
  app.adminAccountRoleFilter = 'ALL';
  app.adminStudentSearch = 'binh';
  assert.equal(app.adminAccountResults.length, 1);
  assert.equal(app.adminAccountResults[0].user_id, 'sv02');

  // Add user & save
  app.openAddUserModal();
  app.userForm = { user_id: 'sv09', full_name: 'Pham Van D', phone: '0999', cohort: 'K70', role: 'STUDENT', pin: '12345678' };
  await app.saveUserAsAdmin();
  assert.equal(app.showUserEditModal, false);
  assert.equal(calls.at(-1).action, 'admin_save_user');
  assert.equal(calls.at(-1).is_new, true);

  // Delete user
  await app.deleteUserAsAdmin({ user_id: 'sv02', full_name: 'Tran Thi Binh' });
  assert.equal(calls.at(-1).action, 'admin_delete_user');

  // Student self-service password change updates session
  app.adminUser = null;
  app.currentStudent = { user_id: 'sv01', full_name: 'Nguyen Van An', role: 'STUDENT' };
  app.studentSession = 'OLD-STU-SESSION';
  app.openSelfPasswordModal();
  app.selfPasswordForm = { current_pin: 'old-pin-1', new_pin: 'new-pin-123', confirm_pin: 'new-pin-123' };
  await app.changeSelfPassword();
  assert.equal(app.showSelfPasswordModal, false);
  assert.equal(app.studentSession, 'FRESH-STU-SESSION');
  assert.equal(session.get('slam_student_session'), 'FRESH-STU-SESSION');

  console.log('PASS: backend & frontend account management + self-service password change');
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
