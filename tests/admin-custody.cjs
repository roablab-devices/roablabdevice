const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { harness } = require('./inventory-harness.cjs');

let passed = 0;

// 1. Backend security & functional scenarios
{
  const h = harness();
  h.addDevice('IND1', { usage_mode: 'portable', tracking_mode: 'individual', total_quantity: 1 });
  h.addDevice('MOTOR', { usage_mode: 'portable', tracking_mode: 'quantity', total_quantity: 20 });
  const adminRow = h.rows.Users.find(r => r[0] === 'admin');
  const adminSession = h.context.inventorySession({ user_id: 'admin' });

  const adminPost = (p) => h.post({ ...p, staff_session: adminSession });
  const qaPost = (p) => h.post({ ...p, staff_session: h.qa });
  const svPost = (p) => h.post({ ...p, session: h.students.sv01 });

  // Security: unauthenticated, STUDENT, INSPECTOR must be rejected with 0 writes
  for (const action of ['admin_update_holding', 'admin_loan_borrow', 'admin_loan_return', 'admin_loan_transfer']) {
    assert.equal(h.post({ action, device_id: 'IND1' }).success, false);
    assert.equal(svPost({ action, device_id: 'IND1' }).success, false);
    assert.equal(qaPost({ action, device_id: 'IND1' }).success, false);
    passed++;
  }

  // admin_update_holding: Trong kho -> Đang mượn
  const h1 = adminPost({
    action: 'admin_update_holding',
    device_id: 'IND1',
    status: 'Đang mượn',
    holder_id: 'sv01',
    project_tag: '=VLA',
    note: '=note'
  });
  assert.equal(h1.success, true);
  let g = h.get();
  let ind1 = g.devices.find(d => d.device_id === 'IND1');
  assert.equal(ind1.status, 'Đang mượn');
  assert.equal(ind1.holder_id, 'sv01');
  assert.equal(ind1.holder_name, 'An');
  assert.equal(ind1.project_tag, "'=VLA");
  assert.ok(g.edit_logs.some(l => l.action === '[Admin] Cập nhật người giữ' && l.device_ids === 'IND1'));
  passed++;

  // admin_update_holding: reject invalid holder or quantity device
  assert.equal(adminPost({ action: 'admin_update_holding', device_id: 'IND1', status: 'Đang mượn', holder_id: 'missing' }).success, false);
  assert.equal(adminPost({ action: 'admin_update_holding', device_id: 'MOTOR', status: 'Trong kho' }).success, false);
  passed++;

  // admin_update_holding: Đang mượn -> Trong kho clears holder
  assert.equal(adminPost({ action: 'admin_update_holding', device_id: 'IND1', status: 'Trong kho', note: 'Thu hồi' }).success, true);
  ind1 = h.get().devices.find(d => d.device_id === 'IND1');
  assert.equal(ind1.status, 'Trong kho');
  assert.equal(ind1.holder_id, '');
  assert.equal(ind1.holder_name, '');
  assert.equal(ind1.project_tag, '');
  passed++;

  // admin_loan_borrow: Admin borrows 5 units for sv01, idempotent retry, over-capacity rejected
  const reqBorrow = { action: 'admin_loan_borrow', device_id: 'MOTOR', user_id: 'sv01', quantity: 5, purpose: 'VLA', note: 'Test', request_id: 'ADM-REQ-001' };
  const b1 = adminPost(reqBorrow);
  assert.equal(b1.success, true);
  assert.equal(adminPost(reqBorrow).loan_id, b1.loan_id);
  assert.equal(adminPost({ ...reqBorrow, quantity: 25, request_id: 'ADM-REQ-002' }).success, false);
  g = h.get();
  assert.equal(g.devices.find(d => d.device_id === 'MOTOR').stock.available, 15);
  assert.equal(g.loans.length, 1);
  passed++;

  // admin_loan_return: auto_approve=true with good -> approved immediately
  const r1 = adminPost({ action: 'admin_loan_return', loan_id: b1.loan_id, quantity: 2, condition: 'good', auto_approve: true, note: 'OK', request_id: 'ADM-RET-001' });
  assert.equal(r1.success, true);
  g = h.get();
  assert.equal(g.quantity_returns[0].audit_status, 'approved');
  assert.equal(g.devices.find(d => d.device_id === 'MOTOR').stock.available, 17);
  assert.equal(g.loans[0].outstanding, 3);
  passed++;

  // admin_loan_return: auto_approve=true with faulty -> never auto-approved, requires note
  assert.equal(adminPost({ action: 'admin_loan_return', loan_id: b1.loan_id, quantity: 1, condition: 'faulty', auto_approve: true, note: '', request_id: 'ADM-RET-002' }).success, false);
  const r2 = adminPost({ action: 'admin_loan_return', loan_id: b1.loan_id, quantity: 1, condition: 'faulty', auto_approve: true, note: 'Cháy driver', request_id: 'ADM-RET-003' });
  assert.equal(r2.success, true);
  g = h.get();
  assert.equal(g.quantity_returns.find(r => r.return_id === r2.return_id).audit_status, 'pending');
  assert.equal(g.loans[0].outstanding, 2);
  passed++;

  // admin_loan_transfer: partial transfer on loan that already has returns
  const t1 = adminPost({ action: 'admin_loan_transfer', loan_id: b1.loan_id, new_user_id: 'sv02', quantity: 1, purpose: 'AMR', note: 'Chuyển' });
  assert.equal(t1.success, true);
  g = h.get();
  assert.equal(g.loans.length, 2);
  const oldLoan = g.loans.find(l => l.loan_id === b1.loan_id);
  const newLoan = g.loans.find(l => l.loan_id !== b1.loan_id);
  assert.equal(oldLoan.outstanding, 1);
  assert.equal(newLoan.user_id, 'sv02');
  assert.equal(newLoan.outstanding, 1);
  const motor = g.devices.find(d => d.device_id === 'MOTOR');
  assert.equal(motor.stock.borrowed, 2);
  assert.equal(motor.stock.pending, 1);
  assert.equal(motor.stock.available, 17);
  passed++;

  // admin_loan_transfer: full transfer on untouched loan updates in-place
  const t2 = adminPost({ action: 'admin_loan_transfer', loan_id: newLoan.loan_id, new_user_id: 'sv01', quantity: 1, purpose: 'VLA 2', note: '' });
  assert.equal(t2.success, true);
  g = h.get();
  assert.equal(g.loans.length, 2);
  assert.equal(g.loans.find(l => l.loan_id === newLoan.loan_id).user_id, 'sv01');
  passed++;
}

// 2. Frontend integration with index.html
(async () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const script = html.slice(html.indexOf('const { createApp }'), html.lastIndexOf('</script>'));
  const h = harness();
  h.addDevice('IND1', { usage_mode: 'portable', tracking_mode: 'individual', total_quantity: 1 });
  h.addDevice('MOTOR', { usage_mode: 'portable', tracking_mode: 'quantity', total_quantity: 10 });
  const adminSession = h.context.inventorySession({ user_id: 'admin' });

  let config;
  const storage = new Map(), session = new Map();
  const ctx = vm.createContext({
    Vue: { createApp: o => { config = o; return { mount() {} }; } },
    URL,
    Date: h.context.Date,
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    sessionStorage: { getItem: k => session.get(k) || null, setItem: (k, v) => session.set(k, v), removeItem: k => session.delete(k) },
    crypto: require('node:crypto').webcrypto,
    confirm: () => true,
    setTimeout() {},
    fetch: async (url, options) => {
      const result = options && options.method === 'POST' ? h.post(JSON.parse(options.body)) : h.get();
      return { json: async () => result };
    }
  });
  vm.runInContext(script, ctx);
  const app = config.data();
  Object.entries(config.methods).forEach(([k, fn]) => app[k] = fn.bind(app));
  Object.entries(config.computed).forEach(([k, fn]) => Object.defineProperty(app, k, { get: fn.bind(app) }));

  app.adminUser = { user_id: 'admin', full_name: 'Admin', role: 'ADMIN' };
  app.staffSession = adminSession;
  assert.equal(app.isAdmin, true);
  await app.fetchData();

  // Individual update via UI methods
  app.openAdminCustodyModal(app.deviceById('IND1'));
  app.adminHoldingForm.status = 'Đang mượn';
  app.adminHoldingForm.holder_id = 'sv01';
  app.adminHoldingForm.project_tag = 'Gripper';
  await app.submitAdminHoldingUpdate();
  assert.equal(app.deviceById('IND1').status, 'Đang mượn');
  assert.equal(app.deviceById('IND1').holder_id, 'sv01');
  app.closeAdminCustodyModal();

  // Quantity borrow, transfer, return via UI methods
  app.openAdminCustodyModal(app.deviceById('MOTOR'));
  app.adminLoanBorrowForm = { user_id: 'sv01', quantity: 4, purpose: 'AMR', note: 'Test' };
  await app.submitAdminLoanBorrow();
  assert.equal(app.deviceById('MOTOR').stock.available, 6);

  const loan = app.adminCustodyActiveLoans[0];
  app.toggleAdminLoanAction(loan, 'transfer');
  app.adminLoanTransferForm.new_user_id = 'sv02';
  app.adminLoanTransferForm.quantity = 2;
  await app.submitAdminLoanTransfer();
  assert.equal(app.loans.length, 2);

  const loan2 = app.loans.find(l => l.user_id === 'sv02');
  app.toggleAdminLoanAction(loan2, 'return');
  app.adminLoanReturnForm.quantity = 2;
  app.adminLoanReturnForm.condition = 'good';
  app.adminLoanReturnForm.auto_approve = true;
  await app.submitAdminLoanReturn();
  assert.equal(app.deviceById('MOTOR').stock.available, 8);

  passed++;
  console.log(`PASS: ${passed} admin custody & borrow/return scenarios`);
})().catch(e => { console.error(e); process.exitCode = 1; });
