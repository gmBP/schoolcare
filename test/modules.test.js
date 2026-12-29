// อค.02 อค.06 อค.07 ตรวจประจำปี ตรวจอาคาร ลงนามออนไลน์ และรายงาน ข้อมูลเป็นข้อมูลสมมติทั้งหมด
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('./gas');

const PHOTO = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(40);
const TODAY = '2026-12-24';
const PEOPLE = ['ก', 'ข', 'ค'].map((x) => ({ name: 'ครู ' + x, title: 'ครู' }));
const mail = (name) => name + '@bp-school.ac.th';

function ready() {
  const app = createApp();
  const token = app.signIn();
  const staff = (email, name, role, area) => app.run('saveStaff', token, { email: mail(email), name, role, area });
  staff('asset', 'พัสดุ ทดสอบ', 'เจ้าหน้าที่', 'พัสดุ');
  staff('build', 'อาคาร ทดสอบ', 'เจ้าหน้าที่', 'อาคารสถานที่');
  staff('keeper', 'ครู ทดสอบ', 'ผู้รับผิดชอบ', 'อาคารสถานที่');
  staff('tech', 'ช่าง ทดสอบ', 'ช่าง', 'อาคารสถานที่');
  staff('boss', 'ผอ. ทดสอบ', 'ผู้บริหาร', 'ทุกสาย');
  const b = app.run('saveBuilding', token, { name: 'อาคาร 1', built: '2540' }).buildings[0].id;
  for (const number of ['111', '122']) app.run('saveRoom', token, { buildingId: b, number, name: 'ห้องเรียน' });
  app.sheet('ชนิดครุภัณฑ์').rows.push(['01-014', 'ครุภัณฑ์สำนักงาน', 'เครื่องปรับอากาศ', 'เครื่อง', '8', '10'], ['01-015', 'ครุภัณฑ์สำนักงาน', 'พัดลม', 'เครื่อง', '5', '8']);
  const receive = (typeCode, count, extra) => app.run('receiveAssets', token, { typeCode, buildingId: b, room: '111', fy: '2568', count: String(count), price: '24000', acquired: '2024-10-01', life: '8', ...extra });
  app.run('saveDuty', token, { buildingId: b, room: '111', fy: '2570', email: mail('keeper'), basis: 'ได้รับมอบหมาย' });
  const as = (name) => { app.now += 61000; return app.signIn(mail(name)); };
  const signAll = (no, from = 0) => { const n = app.run('getDoc', token, no).doc.steps.length; let out; for (let i = from; i < n; i++) out = app.run('signDoc', token, no, i, { result: 'yes', date: TODAY }); return out; };
  return { app, token, b, receive, as, signAll };
}

test('บำรุงรักษา: แผน บันทึกแอร์ และออก อค.06', () => {
  const { app, token, b, receive, as, signAll } = ready();
  const [one, two] = receive('01-014', 2);
  assert.deepEqual(app.run('getPlan', token, '01-014').map((x) => x.state), ['none', 'none']);
  app.run('assignPlan', token, { typeCode: '01-014', ids: [one.id], assignee: 'ช่าง ทดสอบ', date: '2026-12-30' });
  const tech = as('tech');
  assert.deepEqual(app.run('staffLoad', tech).rounds.map((x) => x.id), [one.id]);
  const form = app.run('getCheckForm', tech, one.id);
  assert.equal(form.template.items.length, 11);
  const items = form.template.items.map((x) => ({ value: x.mode === 'clean' ? ['ล้างทำความสะอาด'] : 'ปกติ' }));
  const input = { assetId: one.id, date: '2026-05-31', items, summary: '0', doneBy: 'ช่าง ทดสอบ', volt: '220', photos: [PHOTO] };
  assert.throws(() => app.run('saveCheck', tech, { ...input, photos: [] }), /ภาพหลักฐาน/);
  assert.throws(() => app.run('saveCheck', tech, { ...input, items: items.slice(1) }), /กรุณาเลือก/);
  app.run('saveCheck', tech, input);
  app.run('saveCheck', token, { ...input, assetId: two.id, date: TODAY, summary: '2' });
  assert.deepEqual(app.run('getPlan', token, '01-014').map((x) => [x.state, x.due]), [['late', '2026-11-30'], ['ok', '2027-06-24']]);
  assert.equal(app.run('getAsset', token, two.id).asset.status, 'ชำรุด');
  assert.equal(app.run('staffLoad', tech).rounds.length, 0);
  const ids = app.run('getChecks', token, { pending: true }).map((x) => x.id);
  assert.throws(() => app.run('createMaintDoc', tech, { ids }), /เฉพาะ/);
  const { created } = app.run('createMaintDoc', token, { ids, subject: 'รายงานผล', term: '2', year: '2569' });
  assert.equal(created, 'อค.06.1/70');
  assert.deepEqual(app.run('getDoc', token, created).doc.data.sums, [1, 0, 1]);
  assert.throws(() => app.run('createMaintDoc', token, { ids, subject: 'ซ้ำ', term: '2', year: '2569' }), /ออกรายงานไปแล้ว/);
  assert.throws(() => app.run('removeCheck', token, ids[0]), /อยู่ในรายงาน/);
  app.run('cancelDoc', token, created, 'เลือกผิด');
  const again = app.run('createMaintDoc', token, { ids, subject: 'รายงานผล', term: '2', year: '2569' }).created;
  assert.equal(again, 'อค.06.2/70');
  assert.equal(signAll(again).doc.status, 'เสร็จสิ้น');
  assert.equal(app.run('getBuildingFile', token, b).events[0].type, 'บำรุงรักษา');
});

test('ตั้งรายการตรวจเอง และตั้งเฉพาะตัว', () => {
  const { app, token, receive, as } = ready();
  const [fan] = receive('01-015', 1);
  assert.throws(() => app.run('getCheckForm', token, fan.id), /ยังไม่ได้ตั้ง/);
  const items = [{ name: 'ใบพัด', mode: 'change' }, { name: 'แรงลม', mode: 'number', unit: 'm/s' }];
  assert.throws(() => app.run('saveTemplate', as('tech'), { key: '01-015', months: '3', items }), /พัสดุ/);
  app.run('saveTemplate', token, { key: '01-015', months: '3', items });
  app.run('saveTemplate', token, { key: 'asset:' + fan.id, months: '1', items: items.slice(0, 1) });
  assert.equal(app.run('getCheckForm', token, fan.id).template.items.length, 1);
  app.run('removeTemplate', token, 'asset:' + fan.id);
  app.run('saveCheck', token, { assetId: fan.id, date: TODAY, items: [{ value: 'เปลี่ยน' }, { value: '3.5' }], summary: '0', doneBy: 'ร้าน', cost: '150' });
  assert.equal(app.run('getAssetForms', token, { id: fan.id }).repairs[0].cost, '150');
});

test('อค.02: ร่าง เสนอ ลงนาม ดำเนินการ ตรวจรับ แล้วเข้าประวัติอาคาร', () => {
  const { app, token, b, as, signAll } = ready();
  const input = { subject: 'พื้นโรงอาหาร', buildingId: b, group: 'งานอาคารสถานที่', division: 'กลุ่มบริหารทั่วไป', place: 'โรงอาหาร', problem: 'กระเบื้องแตก', remove: ['รื้อพื้น'], add: ['ปูใหม่', ''], clause: true, estimate: '50000', requester: 'ครู ก', photos: [PHOTO] };
  assert.throws(() => app.run('saveReno', as('asset'), input), /อาคารสถานที่/);
  const build = as('build');
  const no = app.run('saveReno', build, input).created;
  assert.equal(no, 'อค.02.1/70');
  assert.throws(() => app.run('signDoc', build, no, 0, { result: 'yes' }), /ร่าง/);
  app.run('saveReno', build, { ...input, no, subject: 'พื้นโรงอาหารใหม่', photos: [], submit: true });
  const d = app.run('getDoc', build, no).doc;
  assert.equal(d.files.length, 1);
  assert.deepEqual(d.data.add, ['ปูใหม่']);
  assert.match(app.run('getPhoto', build, 'doc', no, d.files[0]), /^data:image/);
  assert.throws(() => app.run('getPhoto', build, 'doc', no, 'other'), /ไม่พบรูป/);
  assert.throws(() => app.run('workReno', build, no, { contractor: 'ช่าง' }), /ลงนามครบ/);
  assert.equal(signAll(no).doc.status, 'ลงนามครบ');
  app.run('workReno', build, no, { contractor: 'ผู้รับจ้าง', amount: '48000', source: 'เงินรายได้', start: TODAY });
  assert.equal(app.run('acceptReno', build, no, { date: TODAY, photos: [PHOTO] }).doc.status, 'เสร็จสิ้น');
  assert.deepEqual(app.run('getBuildingFile', build, b).events.map((e) => [e.no, e.cost]), [[no, '48000']]);
  assert.throws(() => app.run('getDoc', as('tech'), no), /ไม่พบเอกสาร/);
});

test('จำหน่ายแบบตั้งกรรมการครบทุกฉบับ', () => {
  const { app, token, receive, signAll } = ready();
  const [a] = receive('01-015', 1);
  const order = { orderNo: '12/2570', date: TODAY };
  const c = app.run('createDisposal', token, { normal: false, items: [{ id: a.id, reason: 'ตกแตก' }], people: PEOPLE, days: '15' }).created;
  assert.equal(c, 'อค.07.1.1/70');
  assert.equal(app.run('getAsset', token, a.id).asset.status, 'รอจำหน่าย');
  assert.throws(() => app.run('createDisposal', token, { normal: true, items: [{ id: a.id, reason: 'ซ้ำ' }] }), /อยู่ในเอกสาร/);
  assert.throws(() => app.run('nextDisposal', token, c, {}), /ลงนามไม่ครบ/);
  signAll(c);
  assert.throws(() => app.run('nextDisposal', token, c, { cause: 'x' }), /คำสั่ง/);
  app.run('saveOrder', token, c, order);
  const f = app.run('nextDisposal', token, c, { cause: 'ตกจากโต๊ะ', liable: 'no', opinion: 'ควรจำหน่าย', way: 'ขาย' }).created;
  assert.equal(f, 'อค.07.2.1/70');
  signAll(f);
  const d = app.run('nextDisposal', token, f, {}).created;
  assert.equal(d, 'อค.07.1/70');
  signAll(d);
  const s = app.run('nextDisposal', token, d, { people: PEOPLE, way: 'ขาย' }).created;
  assert.equal(s, 'อค.07.3.1/70');
  // ฉบับนี้ไม่อนุมัติ ฉบับก่อนกลับมารอดำเนินการ แล้วออกใหม่ได้
  app.run('signDoc', token, s, 0, { result: 'no', note: 'รายชื่อไม่ครบ' });
  assert.equal(app.run('getDoc', token, d).doc.status, 'ลงนามครบ');
  assert.equal(app.run('getAsset', token, a.id).asset.status, 'รอจำหน่าย');
  const s2 = app.run('nextDisposal', token, d, { people: PEOPLE, way: 'ขาย' }).created;
  signAll(s2);
  assert.throws(() => app.run('finishDisposal', token, s2, { way: 'ขาย' }), /คำสั่ง/);
  app.run('saveOrder', token, s2, order);
  const end = app.run('finishDisposal', token, s2, { way: 'ขาย', amount: '200', to: 'ร้านรับซื้อ', date: TODAY });
  assert.equal(end.doc.data.sold.due, '2027-01-23');
  assert.equal(app.run('getAsset', token, a.id).asset.status, 'จำหน่ายแล้ว');
  assert.equal(app.run('reportDisposal', token, s2, { date: TODAY, reportNo: 'ศธ 1' }).doc.data.sold.reported, TODAY);
});

test('กรรมการเห็นควรซ่อม หรือยกเลิก คืนสภาพให้ครุภัณฑ์', () => {
  const { app, token, receive, signAll } = ready();
  const [a, b2] = receive('01-015', 2);
  const c = app.run('createDisposal', token, { normal: false, items: [{ id: a.id, reason: 'x' }], people: PEOPLE }).created;
  signAll(c); app.run('saveOrder', token, c, { orderNo: '1/2570', date: TODAY });
  const f = app.run('nextDisposal', token, c, { cause: 'x', opinion: 'ควรซ่อมใช้ต่อ' }).created;
  signAll(f);
  assert.throws(() => app.run('nextDisposal', token, f, {}), /ไม่ได้เสนอ/);
  app.run('finishDisposal', token, f, {});
  assert.equal(app.run('getAsset', token, a.id).asset.status, 'ชำรุด');
  const d = app.run('createDisposal', token, { normal: true, items: [{ id: b2.id, reason: 'เก่า' }] }).created;
  app.run('cancelDoc', token, d, 'กดผิด');
  assert.equal(app.run('getAsset', token, b2.id).asset.status, 'ปกติ');
});

test('เปลี่ยนตัวใหม่: ออกเลขใหม่ ตัวเก่ารอจำหน่าย และมี อค.07', () => {
  const { app, token, receive } = ready();
  const [a] = receive('01-015', 1);
  assert.throws(() => app.run('replaceAsset', token, { id: a.id, reason: 'มอเตอร์ไหม้' }), /รูปสภาพ/);
  const input = { id: a.id, reason: 'มอเตอร์ไหม้', price: '1200', acquired: TODAY, photos: [PHOTO] };
  const no = app.run('replaceAsset', token, input).created;
  const item = app.run('getDoc', token, no).doc.data.items[0];
  assert.equal(item.newCode, 'บ.พ.01-015_1/70/111');
  assert.throws(() => app.run('replaceAsset', token, input), /อยู่ในเอกสาร/);
  assert.equal(app.run('findAssets', token, {}).total, 2);
});

test('แบบเคลื่อนย้าย ย้ายจริงเมื่อลงนามครบ', () => {
  const { app, b, receive, as, signAll } = ready();
  const [a] = receive('01-015', 1);
  const keeper = as('keeper');
  const no = app.run('createMove', keeper, { ids: [a.id], buildingId: b, room: '122', requester: 'ครู ทดสอบ', purpose: 'ห้องพักครู' }).created;
  assert.equal(no, 'ย้าย-001/2570');
  assert.throws(() => app.run('signDoc', keeper, no, 0, { result: 'yes' }), /ไม่มีสิทธิ์/);
  assert.equal(app.run('getAsset', keeper, a.id).asset.room, '111');
  signAll(no);
  assert.throws(() => app.run('getAsset', keeper, a.id), /นอกห้อง/); // ย้ายออกจากห้องที่ดูแลแล้ว
});

test('ตรวจประจำปี ต้องครบก่อนส่ง แล้วสภาพเปลี่ยนตาม', () => {
  const { app, token, b, receive, as } = ready();
  const [a, c] = receive('01-015', 2);
  const keeper = as('keeper');
  const input = { buildingId: b, room: '111', results: { [a.id]: 1 } };
  assert.throws(() => app.run('saveSurvey', keeper, { ...input, room: '122' }), /นอกความรับผิดชอบ/);
  assert.equal(app.run('saveSurvey', keeper, input).rooms[0].checked, 1);
  assert.equal(app.run('getAsset', token, a.id).asset.status, 'ปกติ');
  assert.throws(() => app.run('saveSurvey', keeper, { ...input, submit: true }), /เหลือ 1/);
  const done = app.run('saveSurvey', keeper, { ...input, results: { [a.id]: 1, [c.id]: 0 }, extra: [{ name: 'ตู้ไม่มีเลข' }], submit: true });
  assert.deepEqual(done.sums, [1, 1, 0, 0]);
  assert.equal(app.run('getAsset', token, a.id).asset.status, 'ชำรุด');
  assert.throws(() => app.run('saveSurvey', keeper, input), /ส่งผลแล้ว/);
  assert.throws(() => app.run('reopenSurvey', keeper, b, '111'), /พัสดุ/);
  app.run('reopenSurvey', token, b, '111');
  app.run('saveSurvey', keeper, { ...input, results: { [a.id]: 0, [c.id]: 0 }, submit: true });
  const [form] = app.run('getSurveyForms', token, { buildingId: b });
  assert.equal(form.items.length, 2);
  assert.equal(form.keeper, 'ครู ทดสอบ');
});

test('ตรวจอาคาร แจ้งจุดอันตราย ออก อค.04.2 และคำของบ', () => {
  const { app, token, b, as } = ready();
  const { term, year } = app.run('getBuildingFile', token, b).term;
  assert.deepEqual([term, year], ['2', '2569']);
  const results = Array.from({ length: 11 }, () => ({ result: 'ปกติ' }));
  results[3] = { result: 'ควรซ่อม', note: 'น้ำรั่ว' };
  results[6] = { result: 'อันตราย', note: 'สายไฟเปลือย' };
  assert.throws(() => app.run('saveInspection', as('asset'), { buildingId: b, results }), /ตรวจได้เฉพาะ/);
  const build = as('build');
  assert.throws(() => app.run('saveInspection', build, { buildingId: b, term, year, date: TODAY, results: results.map((x) => ({ result: x.result })) }), /รายละเอียด/);
  const file = app.run('saveInspection', build, { buildingId: b, term, year, date: TODAY, results });
  assert.match(app.mail.at(-1).subject, /อันตราย/);
  assert.equal(app.mail.at(-1).to.includes(mail('boss')), true);
  const no = app.run('repairFromInspection', build, file.inspections[0].id).created;
  assert.equal(no, 'อค.04.2.1/70');
  assert.equal(app.run('getRepair', build, no).repair.urgency, 'เร่งด่วน');
  assert.throws(() => app.run('repairFromInspection', build, file.inspections[0].id), /แล้ว/);
  const { worn } = app.run('getNeeds', build);
  assert.equal(worn.length, 2);
  const needs = app.run('saveNeed', build, { ...worn[0], use: 'ปรับปรุง/ซ่อมแซม', budget: '120,000' });
  assert.equal(needs.worn.length, 1);
  assert.equal(app.run('saveImprovement', build, needs.needs[0].id, { improved: 'เปลี่ยนฝ้า' }).needs[0].improved, 'เปลี่ยนฝ้า');
  assert.equal(app.run('getBuildingSummary', token).rows[0].inspected, 'มีจุดอันตราย');
});

test('ลงนามออนไลน์: เปิดก่อน ตามลำดับ เฉพาะเจ้าของขั้น และส่งกลับแก้ได้', () => {
  const { app, token, b, as } = ready();
  const roles = ['เจ้าหน้าที่อาคารสถานที่', 'หัวหน้างานอาคารสถานที่', 'รองผู้อำนวยการกลุ่มบริหารทั่วไป', 'ผู้อำนวยการโรงเรียน'];
  const who = { เจ้าหน้าที่อาคารสถานที่: 'build', ผู้อำนวยการโรงเรียน: 'boss' };
  app.run('saveSigners', token, 'building', roles.map((role) => ({ role, title: role, name: role, email: who[role] ? mail(who[role]) : '' })));
  const [build, boss] = [as('build'), as('boss')];
  const teacher = app.run('userVerifyCode', app.run('userRequestCode', mail('t')), app.code()).token;
  const no = app.run('submitRepair', teacher, { name: 'ครู', position: 'ครู', department: 'ไทย', phone: '0', buildingId: b, kind: 'building', urgency: 'ปกติ', category: 'ไฟฟ้า', items: [{ name: 'หลอดไฟ', point: 'ทางเดิน', symptom: 'ดับ' }] }).no;
  assert.throws(() => app.run('approveStep', build, no, 1, { result: 'yes' }), /บนกระดาษ/);
  assert.throws(() => app.run('saveOnline', build, 'repair.building', true), /หัวหน้างาน/);
  app.run('saveOnline', token, 'repair.building', true);
  assert.deepEqual(app.run('staffLoad', build).queue.map((q) => q.no), [no]);
  assert.throws(() => app.run('approveStep', boss, no, 1, { result: 'yes' }), /ยังไม่ถึงลำดับ/);
  app.run('saveSignature', build, PHOTO);
  app.run('approveStep', build, no, 1, { result: 'yes' });
  assert.deepEqual(Object.keys(app.run('getSignatures', token, no)), [mail('build')]);
  app.run('signStep', token, no, 2, { result: 'yes', date: TODAY }); // ขั้นนี้คีย์จากกระดาษ
  const sent = app.mail.length;
  app.run('signStep', token, no, 3, { result: 'yes', date: TODAY });
  assert.equal(app.mail.length, sent + 1); // ถึงคิว ผอ. จึงส่งอีเมล
  assert.throws(() => app.run('approveStep', boss, no, 4, { result: 'back' }), /เหตุผล/);
  app.run('approveStep', boss, no, 4, { result: 'back', note: 'แนบราคา' });
  const r = app.run('getRepair', token, no).repair;
  assert.equal(r.status, 'รอเสนอ');
  assert.deepEqual(r.steps.map((s) => !!s.result), [true, false, false, false, false]);
  assert.ok(app.run('getNotices', token).list.some((n) => n.action === 'ส่งกลับให้แก้'));
  assert.equal(app.run('readNotices', token).list.some((n) => n.unread), false);
});

test('เก็บแฟ้มได้เมื่อลงนามครบ', () => {
  const { app, token, receive, signAll } = ready();
  const [a] = receive('01-015', 1);
  const no = app.run('createDisposal', token, { normal: true, items: [{ id: a.id, reason: 'เก่า' }] }).created;
  const paper = { no, sign: 'ลงนามสด', cabinet: 'แฟ้ม 1', date: TODAY };
  assert.throws(() => app.run('savePaper', token, paper), /ไม่ครบ/);
  signAll(no);
  assert.equal(app.run('savePaper', token, paper).papers[0].cabinet, 'แฟ้ม 1');
});

test('รายงาน ค่าเสื่อม และนำเข้าประวัติเดิม', () => {
  const { app, token, b, receive, as } = ready();
  const [a] = receive('01-014', 1);
  const [form] = app.run('getAssetForms', token, { id: a.id }).assets;
  assert.deepEqual(form.rows, [{ fy: '2568', year: '3000.00', total: '3000.00', net: '21000.00' }, { fy: '2569', year: '3000.00', total: '6000.00', net: '18000.00' }]);
  assert.equal(app.run('getDepreciation', token, '2569').rows[0].net, '18000.00');
  const rows = [[a.code, '3 ก.พ. 68', 'เปลี่ยนแคปรัน', 'ช่าง', '850', 'เดิม 1'], ['อาคาร 1', '12/5/2568', 'ทาสี', '', '1,200', ''], ['ไม่มี', '1/1/68', 'x'], [a.code, '31/2/68', 'x']];
  assert.equal(app.run('importOldRepairs', token, rows, true).count, 2);
  const res = app.run('importOldRepairs', token, rows);
  assert.deepEqual([res.count, res.skipped], [2, 2]);
  assert.equal(app.run('importOldRepairs', token, rows).same, 2);
  assert.equal(app.run('getAssetForms', token, { id: a.id }).repairs[0].date, '2025-02-03');
  assert.equal(app.run('getBuildingFile', token, b).events[0].date, '2025-05-12');
  assert.equal(app.run('getStats', token, '2026-10-01', TODAY).total, 0);
  assert.throws(() => app.run('getStats', as('tech'), '2026-10-01', TODAY), /ไม่มีสิทธิ์/);
});
