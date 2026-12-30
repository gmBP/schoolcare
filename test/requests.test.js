// สิทธิ์ยื่นเรื่อง อค. ของแต่ละกลุ่ม และงานแจ้งซ่อมที่ทุกคนดูได้ ข้อมูลเป็นข้อมูลสมมติทั้งหมด
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('./gas');

const PHOTO = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(40);
const mail = (name) => name + '@bp-school.ac.th';
const THAI = 'กลุ่มสาระการเรียนรู้ภาษาไทย';
const MATH = 'กลุ่มสาระการเรียนรู้คณิตศาสตร์';
const WHO = { name: 'ครู ทดสอบ', position: 'ครู', phone: '000 000 0000' };

function ready() {
  const app = createApp();
  const token = app.signIn();
  const staff = (email, role, area) => app.run('saveStaff', token, { email: mail(email), name: email, role, area });
  staff('headb', 'หัวหน้างาน', 'อาคารสถานที่');
  staff('build', 'เจ้าหน้าที่', 'อาคารสถานที่');
  staff('asset', 'เจ้าหน้าที่', 'พัสดุ');
  staff('keeper', 'ผู้รับผิดชอบ', 'อาคารสถานที่');
  const b = app.run('saveBuilding', token, { name: 'อาคาร 1' }).buildings[0].id;
  for (const number of ['111', '122']) app.run('saveRoom', token, { buildingId: b, number, name: 'ห้องเรียน' });
  app.sheet('ชนิดครุภัณฑ์').rows.push(['01-015', 'ครุภัณฑ์สำนักงาน', 'พัดลม', 'เครื่อง', '5', '8']);
  const items = app.run('receiveAssets', token, { typeCode: '01-015', buildingId: b, room: '111', fy: '2568', count: '3', price: '900' });
  const as = (name) => { app.now += 61000; return app.signIn(mail(name)); };
  const user = (name) => app.context.newUserSession_(mail(name)).token;
  const grant = (name, unit, kinds, by = token) => app.run('saveGrant', by, { email: mail(name), name, unit, kinds });
  const reno = (u, unit, extra) => app.run('submitRequest', u, { ...WHO, kind: 'reno', unit, subject: 'พื้นห้องเรียน', buildingId: b, place: 'ห้อง 111', problem: 'กระเบื้องแตก', add: ['ปูใหม่'], estimate: '5000', ...extra });
  return { app, token, b, items, as, user, grant, reno };
}

test('ผู้ไม่ได้รับสิทธิ์ไม่เห็นและยื่นไม่ได้ ผู้ได้รับสิทธิ์เห็นเฉพาะของกลุ่มตัวเอง', () => {
  const { app, user, grant, reno } = ready();
  const [a, a2, m, none] = ['a', 'a2', 'm', 'none'].map(user);
  assert.deepEqual(app.run('getRequests', a), { grants: [], list: [] });
  assert.throws(() => reno(a, THAI), /ยังไม่ได้รับสิทธิ์/);
  grant('a', THAI, ['reno', 'move']);
  grant('a2', THAI, ['reno']);
  grant('m', MATH, ['reno']);
  assert.throws(() => reno(a, MATH), /ยังไม่ได้รับสิทธิ์/);
  assert.throws(() => app.run('submitRequest', a2, { ...WHO, kind: 'move', unit: THAI }), /ยังไม่ได้รับสิทธิ์/);
  const { list } = reno(a, THAI, { photos: [PHOTO] });
  assert.equal(list[0].status, 'รอรับเรื่อง');
  assert.equal('phone' in list[0] || 'email' in list[0], false);
  assert.equal(app.run('getRequests', a2).list.length, 1);
  assert.equal(app.run('getRequests', a2).list[0].mine, false);
  assert.equal(app.run('getRequests', m).list.length, 0);
  assert.equal(app.run('getRequests', none).list.length, 0);
  assert.throws(() => app.run('cancelRequest', a2, list[0].id), /ไม่พบ/);
  assert.equal(app.run('cancelRequest', a, list[0].id).list[0].status, 'ยกเลิก');
  assert.throws(() => app.run('getRequests', 'x|9999999999999|y'), /ยืนยันอีเมล/);
});

test('หัวหน้างานตั้งสิทธิ์ได้เฉพาะเรื่องในสายของตน และถอนสิทธิ์แล้วมองไม่เห็น', () => {
  const { app, token, as, user, grant, reno } = ready();
  const head = as('headb');
  assert.throws(() => grant('a', THAI, ['reno'], as('build')), /เฉพาะหัวหน้างาน/);
  assert.throws(() => grant('a', THAI, ['dispose'], head), /สายงานของตน/);
  assert.throws(() => grant('a', THAI, []), /อย่างน้อย 1/);
  grant('a', THAI, ['dispose', 'reno']);
  let db = grant('a', THAI, ['credit'], head); // เรื่องของสายพัสดุคงเดิม
  assert.deepEqual(db.grants.map((g) => g.kinds), [['credit', 'dispose']]);
  assert.equal(app.run('staffLoad', as('build')).grants, null);
  db = app.run('removeGrant', head, db.grants[0].id);
  assert.deepEqual(db.grants[0].kinds, ['dispose']);
  assert.throws(() => app.run('removeGrant', head, db.grants[0].id), /ไม่มีสิทธิ์/);
  assert.equal(app.run('removeGrant', token, db.grants[0].id).grants.length, 0);
  const a = user('a');
  grant('a', THAI, ['reno']);
  const id = reno(a, THAI).list[0].id;
  assert.ok(id);
  app.run('removeGrant', token, app.run('staffLoad', token).grants[0].id);
  assert.equal(app.run('getRequests', a).list.length, 0);
});

test('เจ้าหน้าที่รับเรื่อง อค.02 ออกเอกสาร และผู้ยื่นติดตามได้', () => {
  const { app, token, b, as, user, grant, reno } = ready();
  const a = user('a');
  grant('a', THAI, ['reno']);
  app.mail.length = 0;
  const id = reno(a, THAI, { photos: [PHOTO] }).list[0].id;
  assert.deepEqual(app.mail.map((m) => m.to).sort(), [mail('build'), mail('headb')]);
  const build = as('build');
  assert.equal(app.run('staffLoad', as('asset')).requests.length, 0);
  assert.equal(app.run('staffLoad', as('keeper')).requests.length, 0);
  const [r] = app.run('staffLoad', build).requests;
  assert.match(app.run('getPhoto', build, 'request', id, r.files[0]), /^data:image/);
  assert.throws(() => app.run('getPhoto', as('asset'), 'request', id, r.files[0]), /ไม่พบรูป/);
  const input = { requestId: id, subject: r.subject, buildingId: b, place: r.data.place, problem: r.data.problem, add: r.data.add, group: r.unit, division: 'กลุ่มบริหารทั่วไป', requester: r.name, submit: true };
  const { created, requests } = app.run('saveReno', build, input);
  assert.equal(requests.length, 0);
  assert.deepEqual(app.run('getDoc', build, created).doc.files, r.files);
  assert.throws(() => app.run('saveReno', build, input), /ดำเนินการไปแล้ว/);
  assert.throws(() => app.run('returnRequest', build, id, 'ซ้ำ'), /ดำเนินการไปแล้ว/);
  assert.throws(() => app.run('cancelRequest', a, id), /ยกเลิกไม่ได้/);
  let [mine] = app.run('getRequests', a).list;
  assert.deepEqual([mine.docNo, mine.status, mine.waiting], [created, 'รอเสนอ', 'หัวหน้างานอาคารสถานที่']);
  app.mail.length = 0;
  for (let i = 0; i < 5; i++) app.run('signDoc', token, created, i, { result: 'yes', date: '2026-12-24' });
  [mine] = app.run('getRequests', a).list;
  assert.equal(mine.status, 'ลงนามครบ');
  assert.ok(app.mail.some((m) => m.to === mail('a') && /ลงนามครบ/.test(m.subject)));
  // ไม่รับเรื่อง ผู้ยื่นเห็นเหตุผล
  const second = reno(a, THAI).list[0].id;
  assert.throws(() => app.run('returnRequest', as('asset'), second, 'x'), /ไม่พบ/);
  app.run('returnRequest', build, second, 'ข้อมูลไม่ครบ');
  assert.deepEqual(app.run('getRequests', a).list.filter((x) => x.id === second).map((x) => [x.status, x.note]), [['ไม่รับเรื่อง', 'ข้อมูลไม่ครบ']]);
  // อค.02 ที่เจ้าหน้าที่ออกให้กลุ่มโดยตรง เห็นเฉพาะกลุ่มนั้น
  app.run('saveReno', build, { ...input, requestId: '', group: MATH });
  assert.equal(app.run('getRequests', a).list.length, 2);
});

test('ยื่นจำหน่าย เคลื่อนย้าย และขอเครดิต', () => {
  const { app, token, b, items, as, user, grant } = ready();
  const a = user('a');
  grant('a', THAI, ['dispose', 'move', 'credit']);
  const send = (x) => app.run('submitRequest', a, { ...WHO, unit: THAI, buildingId: b, room: '111', ...x });
  const officer = as('asset');
  const waiting = () => app.run('staffLoad', officer).requests;
  assert.throws(() => send({ kind: 'dispose', items: [{ id: items[0].id }] }), /เหตุผล/);
  assert.throws(() => send({ kind: 'dispose', items: [{ id: 'AS-x', reason: 'พัง' }] }), /ไม่พบครุภัณฑ์/);
  send({ kind: 'dispose', items: [{ id: items[0].id, reason: 'มอเตอร์ไหม้' }], photos: [PHOTO] });
  let [r] = waiting();
  const out = app.run('createDisposal', officer, { requestId: r.id, normal: true, items: r.data.items, requester: r.name });
  assert.equal(app.run('getDoc', officer, out.created).doc.files.length, 1);
  assert.throws(() => send({ kind: 'dispose', items: [{ id: items[0].id, reason: 'ซ้ำ' }] }), /ระหว่างเอกสารจำหน่าย/);
  assert.throws(() => send({ kind: 'move', items: [{ id: items[1].id }], toBuildingId: b, toRoom: '111', purpose: 'สอน' }), /ห้องใหม่/);
  send({ kind: 'move', items: [{ id: items[1].id }], toBuildingId: b, toRoom: '122', purpose: 'สอน' });
  [r] = waiting();
  assert.throws(() => app.run('createDisposal', officer, { requestId: r.id, normal: true, items: [{ id: items[2].id, reason: 'x' }] }), /ไม่พบเรื่อง/);
  const moved = app.run('createMove', officer, { requestId: r.id, ids: r.data.items.map((x) => x.id), ...r.data.to, purpose: r.data.purpose, requester: r.name });
  assert.equal(app.run('getRequests', a).list.find((x) => x.kind === 'move').docNo, moved.created);
  const job = app.run('submitRepair', a, { ...WHO, department: THAI, kind: 'asset', buildingId: b, room: '111', urgency: 'ปกติ', items: [{ id: items[2].id, symptom: 'ไม่หมุน' }] }).no;
  assert.throws(() => send({ kind: 'credit', repairNo: 'x', items: [] }), /เลือกงานแจ้งซ่อม/);
  send({ kind: 'credit', repairNo: job, supplier: 'ร้านตัวอย่าง', items: [{ name: 'คาปาซิเตอร์', qty: '1', unit: 'ตัว' }] });
  [r] = waiting();
  const credit = { requestId: r.id, kind: 'asset', supplier: 'ร้านตัวอย่าง', requester: r.name, repairs: [job], items: r.data.items };
  assert.throws(() => app.run('saveCredit', officer, credit), /ยังขอเครดิตไม่ได้/);
  assert.equal(waiting().length, 1);
  app.run('saveFinding', token, job, { detail: 'คาปาซิเตอร์เสีย', proposal: 'ซื้อวัสดุ/อะไหล่', materials: [{ name: 'คาปาซิเตอร์', qty: '1', unit: 'ตัว', price: '' }] });
  const c = app.run('saveCredit', officer, credit).created;
  assert.equal(app.run('getRequests', a).list.find((x) => x.kind === 'credit').docNo, c);
});

test('อค.04 ทุกคนที่ยืนยันอีเมลแล้วดูได้ทุกงาน ไม่มีเบอร์โทรและอีเมล', () => {
  const { app, b, items, user } = ready();
  app.run('submitRepair', user('a'), { ...WHO, department: THAI, kind: 'asset', buildingId: b, room: '111', urgency: 'ปกติ', items: [{ id: items[0].id, symptom: 'ไม่หมุน' }] });
  const all = app.run('getAllRepairs', user('m'));
  assert.deepEqual([all.fy, all.total, all.list[0].name, all.list[0].department], ['2570', 1, 'ครู ทดสอบ', THAI]);
  assert.equal(/000 000|@/.test(JSON.stringify(all)), false);
  assert.equal(app.run('getAllRepairs', user('m'), '2569').total, 0);
  assert.throws(() => app.run('getAllRepairs', ''), /ยืนยันอีเมล/);
});

test('ค้นครุภัณฑ์ด้วยเลขห้อง ชื่อห้อง และรหัสเครื่อง แม้เลขครุภัณฑ์ลงท้ายด้วยห้องเดิม', () => {
  const { app, token, b, items } = ready();
  app.run('saveRoom', token, { buildingId: b, number: '524', name: 'ห้องดนตรี' });
  app.run('moveAsset', token, { id: items[1].id, buildingId: b, room: '524', reason: 'ทดสอบ' });
  const sheet = app.sheet('ครุภัณฑ์').rows;
  sheet.find((r) => r[0] === items[2].id)[19] = 'AC-0099';
  const find = (q, extra) => app.run('findAssets', token, { q, ...extra }).items.map((a) => a.id);
  assert.deepEqual(find('524'), [items[1].id]);
  assert.deepEqual(find('ห้องดนตรี'), [items[1].id]);
  assert.deepEqual(find('ac-0099'), [items[2].id]);
  assert.deepEqual(find('111').length, 3); // ตัวที่ย้ายแล้วยังพบจากเลขเดิม
  assert.equal(find('111')[2], items[1].id); // แต่ของที่อยู่ในห้อง 111 จริงขึ้นก่อน
  assert.deepEqual(find('', { buildingId: b, room: '524' }), [items[1].id]);
});
