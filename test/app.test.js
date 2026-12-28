// ข้อมูลในการทดสอบเป็นข้อมูลสมมติทั้งหมด
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp, Book } = require('./gas');

const OWNER = 'owner@bp-school.ac.th';
const HEAD = 'headasset@bp-school.ac.th';
const OFFICER = 'officer@bp-school.ac.th';
const KEEPER = 'keeper@bp-school.ac.th';
const KEY = 'a'.repeat(64);

function ready() {
  const app = createApp();
  const token = app.signIn();
  app.run('saveStaff', token, { email: HEAD, name: 'หัวหน้า ทดสอบ', role: 'หัวหน้างาน', area: 'พัสดุ' });
  app.run('saveStaff', token, { email: OFFICER, name: 'เจ้าหน้าที่ ทดสอบ', role: 'เจ้าหน้าที่', area: 'อาคารสถานที่' });
  app.run('saveStaff', token, { email: KEEPER, name: 'ครู ทดสอบ', role: 'ผู้รับผิดชอบ', area: 'อาคารสถานที่' });
  let db = app.run('saveBuilding', token, { name: 'อาคาร 1', structure: { ฐานราก: 'คอนกรีต' } });
  const buildingId = db.buildings[0].id;
  app.run('saveRoom', token, { buildingId, number: '111', name: 'ห้องเรียน' });
  app.run('saveRoom', token, { buildingId, number: '122', name: 'ห้องพักครู' });
  app.sheet('ชนิดครุภัณฑ์').rows.push(['01-014', 'ครุภัณฑ์สำนักงาน', 'เครื่องปรับอากาศ', 'เครื่อง', '8', '10']);
  return { app, token, buildingId, receive: (t, extra) => app.run('receiveAssets', t, { typeCode: '01-014', buildingId, room: '111', fy: '2570', count: '2', ...extra }) };
}

test('สแกน QR เห็นครุภัณฑ์ ห้อง และประวัติ โดยไม่มีข้อมูลส่วนตัว', () => {
  const { app, token, buildingId, receive } = ready();
  const [a] = receive(token, { price: '25000' });
  app.run('submitRepair', verified(app, 'teacher@bp-school.ac.th'), { name: 'ผู้แจ้ง ทดสอบ', position: 'ครู', department: 'ภาษาไทย', phone: '000', buildingId, room: '111', kind: 'asset', urgency: 'ปกติ', items: [{ id: a.id, symptom: 'ไม่เย็น' }] });
  const seen = app.run('scanAsset', a.id);
  assert.equal(seen.code, a.code);
  assert.deepEqual(seen.history.map((h) => h.symptom), ['ไม่เย็น']);
  assert.doesNotMatch(JSON.stringify(seen), /ผู้แจ้ง|teacher|25000|000"/);
  assert.equal(app.run('scanRoom', buildingId, '111').assets.length, 2);
  assert.throws(() => app.run('scanRoom', buildingId, '999'), /ไม่พบห้อง/);
  assert.throws(() => app.run('scanAsset', 'xxx'), /ไม่พบครุภัณฑ์/);
});

test('เลขครุภัณฑ์นับต่อในชนิดและปีงบเดียวกัน ปีใหม่เริ่ม 1', () => {
  const { token, receive } = ready();
  assert.deepEqual(receive(token).map((a) => a.code), ['บ.พ.01-014_1/70/111', 'บ.พ.01-014_2/70/111']);
  assert.deepEqual(receive(token, { room: '122', count: '1' }).map((a) => a.code), ['บ.พ.01-014_3/70/122']);
  assert.deepEqual(receive(token, { fy: '2569', count: '1' }).map((a) => a.code), ['บ.พ.01-014_1/69/111']);
});

test('ย้ายห้องแล้วเลขคงเดิมและมีประวัติ', () => {
  const { app, token, buildingId, receive } = ready();
  const [a] = receive(token);
  const moved = app.run('moveAsset', token, { id: a.id, buildingId, room: '122', reason: 'ใช้ห้องพักครู' });
  assert.equal(moved.asset.code, a.code);
  assert.equal(moved.asset.room, '122');
  assert.deepEqual(moved.history.map((h) => h.action), ['ย้าย', 'รับครุภัณฑ์']);
  assert.throws(() => app.run('moveAsset', token, { id: a.id, buildingId, room: '999', reason: 'x' }), /ไม่พบห้อง/);
});

test('สิทธิ์แยกตามสายงาน', () => {
  const { app, buildingId, receive } = ready();
  const [head, officer, keeper] = [HEAD, OFFICER, KEEPER].map((e) => app.signIn(e));
  assert.equal(receive(head).length, 2);
  assert.throws(() => receive(officer), /พัสดุ/);
  assert.throws(() => app.run('saveBuilding', head, { name: 'อาคาร 2' }), /อาคารสถานที่/);
  assert.equal(app.run('saveBuilding', officer, { name: 'อาคาร 2' }).buildings.length, 2);
  assert.throws(() => app.run('saveRoom', keeper, { buildingId, number: '113' }), /เฉพาะ/);
  assert.throws(() => app.run('saveDuty', officer, {}), /หัวหน้างาน/);
  assert.equal(app.run('staffLoad', keeper).staff, null);
});

test('หัวหน้างานเพิ่มสิทธิ์ข้ามสายหรือยกระดับไม่ได้', () => {
  const { app } = ready();
  const head = app.signIn(HEAD);
  const add = (extra) => app.run('saveStaff', head, { email: 'new@bp-school.ac.th', name: 'ใหม่', role: 'เจ้าหน้าที่', area: 'พัสดุ', ...extra });
  assert.throws(() => add({ area: 'ทุกสาย' }), /สายงาน/);
  assert.throws(() => add({ area: 'อาคารสถานที่' }), /สายงาน/);
  assert.throws(() => add({ role: 'ผู้บริหาร' }), /สายงาน/);
  assert.throws(() => add({ email: OFFICER }), /สายงาน/); // ดึงคนของสายอื่นมาเป็นของตนไม่ได้
  assert.throws(() => app.run('removeStaff', head, OWNER), /ลบผู้ดูแล/);
  add();
});

test('ลบผู้ใช้แล้ว token เดิมใช้ไม่ได้', () => {
  const { app, token } = ready();
  const keeper = app.signIn(KEEPER);
  app.run('removeStaff', token, KEEPER);
  assert.throws(() => app.run('staffLoad', keeper), /เข้าส่วนเจ้าหน้าที่/);
});

test('รหัสผ่าน: ตั้งครั้งแรก เข้าใช้ และล็อกเมื่อผิดครบ', () => {
  const app = createApp();
  app.run('staffVerifyCode', app.run('staffRequestCode', OWNER), app.code(), KEY);
  assert.ok(app.run('staffSignIn', OWNER, KEY, false).token);
  for (let i = 0; i < 5; i++) assert.throws(() => app.run('staffSignIn', OWNER, 'b'.repeat(64)), /ไม่ถูกต้อง/);
  assert.throws(() => app.run('staffSignIn', OWNER, KEY), /15 นาที/);
});

test('คนนอกรายชื่อและคำสั่งที่ไม่มีถูกปฏิเสธ', () => {
  const app = createApp();
  assert.throws(() => app.run('staffRequestCode', 'x@bp-school.ac.th'), /ไม่มีสิทธิ์/);
  assert.throws(() => app.run('staffLoad', 'x|9999999999999|y'), /อีกครั้ง/);
  assert.throws(() => app.run('constructor'), /ไม่รู้จัก/);
});

test('ข้อความขึ้นต้นด้วย = ไม่เป็นสูตร', () => {
  const { app, token } = ready();
  const db = app.run('saveBuilding', token, { name: '=HYPERLINK("x")' });
  assert.equal(db.buildings.at(-1).name, '=HYPERLINK("x")');
});

test('มอบหมายผู้รับผิดชอบและยกเลิก', () => {
  const { app, token, buildingId } = ready();
  const input = { buildingId, room: '111', fy: '2570', email: KEEPER, basis: 'กลุ่มสาระ', unit: 'ภาษาไทย' };
  const db = app.run('saveDuty', token, input);
  assert.equal(db.duties.length, 1);
  assert.throws(() => app.run('saveDuty', token, input), /แล้ว/);
  assert.equal(app.run('removeDuty', token, db.duties[0].id).duties.length, 0);
});

test('นำเข้าจากทะเบียนเดิม รันซ้ำไม่ได้', () => {
  const app = createApp();
  const old = new Book();
  const tab = (name, rows) => { const s = old.insertSheet(name); s.rows = rows; };
  const head = ['BUILDING', 'FLOOR', 'ROOM_NUM', 'ROOM_NAME', 'FISCAL_YEAR', 'DA_GROUP', 'DA_NAME', 'DA_CODE', 'UNIT', 'DA_No', 'DA_OLD_CODE', 'DA_GEN_CODE', 'NOTE', 'USER_NAME', 'PHONE_NUM', 'DA_DEPART', 'DA_DEPART_69', 'STATUS_69', '69_NOTE'];
  const row = (fy, code) => ['อาคาร 1', 'ชั้น 1', '111', 'ห้องเรียน', fy, 'สำนักงาน', 'โต๊ะ', '01-001', 'ตัว', '1', '', code, '', 'ครู ก', '0000000000', 'คณิต', '', 'ปกติ', ''];
  tab('nonPERMANANT-DA_FILE', [head, row('00', 'บ.พ.01-001_1/00/111'), row('68', 'บ.พ.01-001_1/00/111')]);
  tab('DA_GROUP_CODE', [['DA_GROUP', 'DA_NAME', 'DA_CODE', 'UNIT', 'MIN_SERVICE_LIFE', 'MAX_SERVICE_LIFE'], ['สำนักงาน', 'โต๊ะ', '01-001', 'ตัว', '3', '12']]);
  tab('ROOM_DEPART', [['BUILDING', 'FLOOR', 'ROOM_NUM', 'ROOM_NAME', 'USER', 'ประเภทห้อง'], ['อาคาร 1', 'ชั้น 1', '111', 'ห้องเรียน', 'คณิต', 'ห้องเรียน']]);
  app.books.old = old;
  app.props.OLD_SHEET_ID = 'old';
  app.context.runImport();
  const db = app.run('staffLoad', app.signIn());
  assert.equal(db.buildings.length, 1);
  assert.equal(db.rooms.length, 1);
  assert.equal(db.types.length, 1);
  app.now += 61000;
  const found = app.run('findAssets', app.signIn(), {});
  assert.deepEqual(found.items.map((a) => a.fy), ['', '2568']);
  assert.ok(!JSON.stringify(app.books.book.sheets).includes('0000000000'), 'ไม่นำเข้าเบอร์โทร');
  assert.throws(() => app.context.runImport(), /นำเข้าซ้ำ/);
});

test('รับครุภัณฑ์โดยเว้นชื่อว่าง ใช้ชื่อชนิด', () => {
  const { app, token, receive } = ready();
  const [a] = receive(token, { name: '' });
  assert.equal(app.run('getAsset', token, a.id).asset.name, 'เครื่องปรับอากาศ');
});

test('โหมดทดลองตรงกับโค้ดใน src และใช้งานได้', () => {
  const fs = require('fs');
  const built = fs.readFileSync(require.resolve('../docs/demo.js'), 'utf8');
  assert.equal(built, require('../demo/build')(), 'แก้ src แล้วต้องรัน npm run demo');
  const demo = new Function(built + 'return createDemo();')();
  for (const [email] of demo.users) {
    const out = demo.post(JSON.stringify({ action: 'staffLoad', args: [demo.signIn(email).token] }));
    assert.equal(out.data.buildings.length, out.data.me.role === 'ผู้รับผิดชอบ' ? 1 : 3, out.error);
    assert.ok(out.data.repairs.length >= 0);
  }
});

/** ผู้แจ้งยืนยันอีเมลด้วยรหัส */
function verified(app, email) {
  const challenge = app.run('userRequestCode', email);
  return app.run('userVerifyCode', challenge, app.code()).token;
}
const JPEG = 'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, 224, 1, 2]).toString('base64');
const TEACHER = 'teacher@bp-school.ac.th';
function reported(extra) {
  const x = ready();
  const [asset] = x.receive(x.token, { count: '1' });
  const input = { email: TEACHER, name: 'ครู ทดสอบ', position: 'ครู', department: 'ภาษาไทย', phone: '0000000000', kind: 'asset', buildingId: x.buildingId, room: '111', items: [{ id: asset.id, symptom: 'ไม่เย็น' }], urgency: 'ปกติ', photos: [JPEG], ...extra };
  const teacher = verified(x.app, TEACHER);
  const { no } = x.app.run('submitRepair', teacher, input);
  return { ...x, asset, input, no, teacher };
}
const signAll = (app, token, no) => [1, 2, 3, 4].forEach((i) => app.run('signStep', token, no, i, { result: 'yes', date: '2026-12-24' }));

test('แจ้งซ่อม: เลขที่แยกชนิด รูปเก็บใน Drive และข้อมูลสาธารณะไม่มีราคาหรือเบอร์โทร', () => {
  const { app, token, buildingId, no, input, teacher } = reported();
  assert.equal(no, 'อค.04.1.1/70');
  assert.equal(app.run('submitRepair', teacher, { ...input, kind: 'building', category: 'หลังคา', items: [{ name: 'ฝ้า', point: 'กลางห้อง', symptom: 'รั่ว' }], photos: [] }).no, 'อค.04.2.1/70');
  assert.equal(app.run('submitRepair', teacher, input).no, 'อค.04.1.2/70');
  assert.deepEqual(Object.keys(app.run('getRoomAssets', buildingId, '111')[0]).sort(), ['code', 'id', 'name', 'status']);
  const mine = app.run('getMyRepairs', teacher);
  assert.equal(mine.length, 3);
  assert.ok(!JSON.stringify(mine).includes('0000000000'));
  const file = app.run('getRepair', token, no).repair.files[0];
  assert.equal(app.run('getRepairPhoto', token, no, file), JPEG);
  assert.throws(() => app.run('getRepairPhoto', token, no, 'other'), /ไม่พบรูป/);
  assert.throws(() => app.run('getRepair', 'bad', no), /อีกครั้ง/);
});

test('ข้อมูลแจ้งซ่อมไม่ถูกต้องถูกปฏิเสธ และจำกัดจำนวนต่อวัน', () => {
  const { app, input, teacher } = reported();
  for (const bad of [{ room: '999' }, { items: [] }, { items: [{ name: 'พัดลม', symptom: ' ' }] }, { items: [{ id: 'none', symptom: 'x' }] }, { kind: 'building', category: 'หลังคา', items: [{ name: 'ฝ้า', symptom: 'รั่ว' }] }, { photos: ['data:image/png;base64,AAAA'] }, { photos: [JPEG, JPEG, JPEG, JPEG] }]) {
    assert.throws(() => app.run('submitRepair', teacher, { ...input, ...bad }), /กรุณา|ไม่|ได้/, JSON.stringify(bad));
  }
  for (let i = 0; i < 9; i++) app.run('submitRepair', teacher, input);
  assert.throws(() => app.run('submitRepair', teacher, input), /ครบจำนวน/);
});

test('ลงนามตามลำดับ ข้ามขั้นหรือกดซ้ำไม่ได้ ครบแล้วจึงบันทึกงาน', () => {
  const { app, token, no, asset } = reported();
  const yes = { result: 'yes', date: '2026-12-24' };
  assert.throws(() => app.run('workRepair', token, no, {}), /หลังได้รับอนุญาต/);
  // ขั้นผู้แจ้งเสร็จตั้งแต่ส่ง บันทึกซ้ำหรือยกเลิกไม่ได้
  assert.equal(app.run('getRepair', token, no).repair.steps[0].result, 'yes');
  assert.throws(() => app.run('undoStep', token, no), /ไม่มีขั้น/);
  assert.throws(() => app.run('signStep', token, no, 0, yes), /ลำดับ/);
  assert.throws(() => app.run('signStep', token, no, 2, yes), /ลำดับ/);
  app.run('signStep', token, no, 1, yes);
  assert.throws(() => app.run('signStep', token, no, 1, yes), /ลำดับ/);
  assert.throws(() => app.run('signStep', token, no, 2, { result: 'no', date: '2026-12-24' }), /หมายเหตุ/);
  assert.equal(app.run('undoStep', token, no).repair.steps[1].result, undefined);
  signAll(app, token, no);
  assert.equal(app.run('getAsset', token, asset.id).asset.status, 'ชำรุด');
  assert.throws(() => app.run('workRepair', token, no, { done: 'yes' }), /การดำเนินการ/);
  assert.equal(app.run('workRepair', token, no, { done: 'yes', doneBy: 'ช่าง', items: [{ action: 'เติมน้ำยา', result: 'ใช้งานได้', cost: '900' }] }).repair.status, 'ซ่อมเสร็จ');
  assert.equal(app.run('getAsset', token, asset.id).asset.status, 'ปกติ');
});

test('สิทธิ์งานซ่อมแยกสาย ช่างบันทึกงานได้แต่ลงผลนามไม่ได้', () => {
  const { app, token, no } = reported();
  app.run('saveStaff', token, { email: 'tech@bp-school.ac.th', name: 'ช่าง', role: 'ช่าง', area: 'พัสดุ' });
  const [officer, head, keeper, tech] = [OFFICER, HEAD, KEEPER, 'tech@bp-school.ac.th'].map((e) => app.signIn(e));
  const yes = { result: 'yes', date: '2026-12-24' };
  assert.throws(() => app.run('signStep', officer, no, 0, yes), /สิทธิ์/);
  assert.throws(() => app.run('signStep', tech, no, 0, yes), /สิทธิ์/);
  assert.equal(app.run('staffLoad', keeper).repairs.length, 0);
  signAll(app, head, no);
  assert.equal(app.run('workRepair', tech, no, {}).repair.status, 'กำลังซ่อม');
});

test('ผู้รับผิดชอบเห็นเฉพาะห้องที่ได้รับมอบหมาย', () => {
  const { app, token, buildingId, receive } = ready();
  const [mine] = receive(token, { count: '1' });
  const [other] = receive(token, { room: '122', count: '1' });
  const fy = String(app.run('staffLoad', token).fy);
  app.run('saveDuty', token, { buildingId, room: '111', fy, email: KEEPER, basis: 'ได้รับมอบหมาย' });
  const keeper = app.signIn(KEEPER);
  const db = app.run('staffLoad', keeper);
  assert.deepEqual(db.rooms.map((r) => r.number), ['111']);
  assert.equal(db.counts[buildingId].total, 1);
  assert.deepEqual(app.run('findAssets', keeper, {}).items.map((a) => a.id), [mine.id]);
  assert.throws(() => app.run('getAsset', keeper, other.id), /รับผิดชอบ/);
});

test('ตั้งลำดับลงนามได้ มีผลกับรายการใหม่เท่านั้น', () => {
  const { app, token, no, input, teacher } = reported();
  const head = app.signIn(HEAD);
  assert.throws(() => app.run('saveSigners', head, 'building', [{ role: 'x' }]), /หัวหน้างาน/);
  app.run('saveSigners', head, 'asset', [{ role: 'หัวหน้างานพัสดุ', name: 'ก' }, { role: 'ผู้อำนวยการโรงเรียน' }]);
  const next = app.run('submitRepair', teacher, input).no;
  assert.equal(app.run('getRepair', token, no).repair.steps.length, 5);
  assert.deepEqual(app.run('getRepair', token, next).repair.steps.map((s) => s.role), ['ผู้แจ้ง', 'หัวหน้างานพัสดุ', 'ผู้อำนวยการโรงเรียน']);
});

test('บันทึกข้อความมีครั้งที่ซ่อมและค่าซ่อมสะสมของครุภัณฑ์เดิม', () => {
  const { app, token, no, input, teacher } = reported();
  signAll(app, token, no);
  app.run('workRepair', token, no, { done: 'yes', doneBy: 'ช่าง', items: [{ action: 'ซ่อม', result: 'ใช้งานได้', cost: '900' }] });
  const next = app.run('submitRepair', teacher, input).no;
  const { stats } = app.run('getRepair', token, next);
  assert.deepEqual([stats.times, stats.cost], [2, 900]);
});

test('ผู้แจ้งต้องยืนยันอีเมลก่อนแจ้งหรือดูงาน และ token ใช้ข้ามส่วนหรือปลอมไม่ได้', () => {
  const { app, input, teacher } = reported();
  assert.throws(() => app.run('userRequestCode', 'a@gmail.com'), /อีเมลโรงเรียน/);
  for (const bad of [TEACHER, '', teacher.replace('teacher', 'other'), teacher + 'x']) {
    assert.throws(() => app.run('getMyRepairs', bad), /ยืนยันอีเมล/);
    assert.throws(() => app.run('submitRepair', bad, input), /ยืนยันอีเมล/);
  }
  assert.throws(() => app.run('staffLoad', teacher), /เข้าส่วนเจ้าหน้าที่/);
  // อีเมลที่ส่งมาจากหน้าเว็บไม่มีผล ใช้อีเมลที่ยืนยันแล้ว
  app.run('submitRepair', teacher, { ...input, email: 'other@bp-school.ac.th' });
  assert.equal(app.run('getMyRepairs', teacher).length, 2);
  // รหัสของผู้แจ้งใช้ตั้งรหัสผ่านเจ้าหน้าที่ไม่ได้ และใช้ซ้ำไม่ได้
  app.now += 61000;
  const challenge = app.run('userRequestCode', OWNER);
  const code = app.code();
  assert.throws(() => app.run('staffVerifyCode', challenge, code, KEY), /รหัสไม่ถูกต้อง/);
  app.run('userVerifyCode', challenge, code);
  assert.throws(() => app.run('userVerifyCode', challenge, code), /รหัสไม่ถูกต้อง/);
});

test('รายงานผลซ่อม: ออกเลขเมื่อซ่อมเสร็จ ลงนามตามลำดับ และแก้งานไม่ได้หลังเริ่มลงนาม', () => {
  const { app, token, no } = reported();
  signAll(app, token, no);
  const work = (result, extra) => app.run('workRepair', token, no, { done: 'yes', doneBy: 'ร้านสมมติ', items: [{ action: 'เปลี่ยนคอมเพรสเซอร์', result, cost: '6500' }], photos: [JPEG], ...extra });
  assert.throws(() => app.run('signReport', token, no, 0, {}), /ยังไม่มีรายงาน/);
  assert.throws(() => work('ใช้งานได้', { date: '2099-01-01' }), /วันที่แล้วเสร็จ/);
  let { repair } = work('ใช้งานไม่ได้');
  assert.match(repair.reportNo, /^อค\.05\.1\.1\/\d{2}$/);
  assert.deepEqual([repair.cost, repair.reportSteps.length, repair.afterFiles.length], ['6500', 4, 1]);
  assert.equal(app.run('getAsset', token, repair.items[0].id).asset.status, 'ชำรุด');
  assert.match(app.run('getRepairPhoto', token, no, repair.afterFiles[0]), /^data:image/);
  // แก้ได้ก่อนลงนาม เลขรายงานคงเดิม
  const first = repair.reportNo;
  ({ repair } = work('ใช้งานได้'));
  assert.equal(repair.reportNo, first);
  assert.equal(app.run('getAsset', token, repair.items[0].id).asset.status, 'ปกติ');
  assert.equal(app.run('staffLoad', token).repairs.find((r) => r.no === no).reportWaiting, 'เจ้าหน้าที่พัสดุ');
  assert.throws(() => app.run('signReport', token, no, 1, {}), /ลำดับ/);
  app.run('signReport', token, no, 0, { note: 'ทราบ' });
  assert.throws(() => work('ใช้งานได้'), /เริ่มลงนามแล้ว/);
  assert.equal(app.run('undoReport', token, no).repair.reportSteps[0].result, undefined);
  work('ใช้งานได้');
  [0, 1, 2, 3].forEach((i) => app.run('signReport', token, no, i, {}));
  assert.equal(app.run('staffLoad', token).repairs.find((r) => r.no === no).reportWaiting, '');
});

test('เลขเอกสาร: ลำดับไม่เติมศูนย์ นับต่อเกินหลักสิบ และแยกตามรหัสกับปีงบ', () => {
  const { app } = reported();
  const next = (code, used) => app.context.nextNo_(code, used);
  const yy = next('อค.04.1', []).slice(-2);
  assert.equal(next('อค.04.1', ['อค.04.1.9/' + yy, 'อค.04.1.10/' + yy, 'อค.04.2.30/' + yy, 'อค.04.1.50/00', '']), 'อค.04.1.11/' + yy);
});

test('ช่างเห็นงานที่มอบหมายให้ตนแม้คนละสาย บันทึกผลตรวจได้ก่อนลงนาม', () => {
  const { app, token, no } = reported();
  app.run('saveStaff', token, { email: 'tech@bp-school.ac.th', name: 'ช่างอาคาร', role: 'ช่าง', area: 'อาคารสถานที่' });
  const tech = app.signIn('tech@bp-school.ac.th');
  assert.equal(app.run('staffLoad', tech).repairs.length, 0);
  app.run('planRepair', token, no, { assignee: 'ช่างอาคาร' });
  assert.equal(app.run('staffLoad', tech).repairs.length, 1);
  const got = app.run('saveFinding', tech, no, { detail: 'คอมเพรสเซอร์เสีย', proposal: 'ซื้อวัสดุ/อะไหล่', materials: [{ name: 'คอมเพรสเซอร์', qty: '1', unit: 'ตัว' }, { name: '' }] });
  assert.deepEqual(got.repair.finding.materials, [{ name: 'คอมเพรสเซอร์', qty: '1', unit: 'ตัว' }]);
  assert.throws(() => app.run('signStep', tech, no, 1, { result: 'yes' }), /สิทธิ์/);
  app.run('planRepair', token, no, { assignee: 'คนอื่น' });
  assert.throws(() => app.run('getRepair', tech, no), /ไม่พบ/);
});

test('อค.03: ออกได้ทันทีที่เสนอซื้อ แต่ ผอ. อนุญาตได้หลัง อค.04 ลงนามตามลำดับ แล้วรับของและชำระ', () => {
  const { app, token, no } = reported();
  app.run('planRepair', token, no, { assignee: 'ลุงช่าง', method: 'จัดซื้อวัสดุมาซ่อม' });
  assert.ok(app.run('staffLoad', token).techs.includes('ลุงช่าง'));
  const input = { kind: 'asset', supplier: 'ร้านทดสอบ', repairs: [no], items: [{ name: 'น้ำยา', qty: '2', unit: 'ถัง', price: '450.50' }] };
  assert.equal(app.run('staffLoad', token).buyable.length, 1);
  const db = app.run('saveCredit', token, input);
  assert.equal(db.created, 'อค.03.1/70');
  assert.equal(db.credits[0].total, '901');
  assert.equal(db.buyable.length, 0);
  assert.throws(() => app.run('saveCredit', token, input), /ยังขอเครดิตไม่ได้/);
  const id = db.created;
  const yes = { result: 'yes', date: '2026-12-24' };
  assert.throws(() => app.run('signCredit', token, id, 1, yes), /ลำดับ/);
  assert.throws(() => app.run('advanceCredit', token, id, { to: 'received' }), /สถานะ/);
  [0, 1].forEach((i) => app.run('signCredit', token, id, i, yes));
  assert.throws(() => app.run('signCredit', token, id, 2, yes), /อค\.04/);
  signAll(app, token, no);
  app.run('signCredit', token, id, 2, yes);
  app.run('advanceCredit', token, id, { to: 'received' });
  assert.equal(app.run('advanceCredit', token, id, { to: 'paid' }).credits[0].status, 'ชำระแล้ว');
  assert.throws(() => app.run('cancelCredit', token, id, 'x'), /ยกเลิกไม่ได้/);
});

test('อค.03: ร้านเป็นผู้ระบุราคา ออกใบโดยเว้นราคาได้ และต้องกรอกครบก่อนชำระ', () => {
  const { app, token, no } = reported();
  app.run('saveFinding', token, no, { detail: 'น้ำยาหมด', proposal: 'ซื้อวัสดุ/อะไหล่', materials: [{ name: 'น้ำยา', qty: '2', unit: 'ชุด' }] });
  const made = app.run('saveCredit', token, { kind: 'asset', supplier: 'ร้านทดสอบ', repairs: [no], items: [{ name: 'น้ำยา', qty: '2', unit: 'ชุด', price: '' }] });
  const id = made.created;
  const find = (db) => db.credits.find((c) => c.no === id);
  assert.equal(find(made).total, '');
  signAll(app, token, no);
  [0, 1, 2].forEach((i) => app.run('signCredit', token, id, i, { result: 'yes' }));
  app.run('advanceCredit', token, id, { to: 'received' });
  assert.throws(() => app.run('advanceCredit', token, id, { to: 'paid' }), /ราคา/);
  assert.equal(find(app.run('priceCredit', token, id, { price0: '450' })).total, '900');
  app.run('advanceCredit', token, id, { to: 'paid' });
  assert.throws(() => app.run('priceCredit', token, id, { price0: '1' }), /แก้ราคาไม่ได้/);
});
