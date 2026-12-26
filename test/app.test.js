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
    assert.equal(out.data.buildings.length, 3, out.error);
  }
});
