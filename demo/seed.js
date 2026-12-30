// ข้อมูลสมมติของโหมดทดลอง และปุ่มเข้าใช้ตามระดับผู้ใช้
const USERS = [
  [OWNER, 'ผู้ดูแลระบบ', 'ทำได้ทุกอย่าง'],
  ['building@bp-school.ac.th', 'เจ้าหน้าที่อาคารสถานที่', 'แก้อาคารและห้อง'],
  ['asset@bp-school.ac.th', 'หัวหน้างานพัสดุ', 'รับ แก้ ย้ายครุภัณฑ์'],
  ['keeper@bp-school.ac.th', 'ผู้รับผิดชอบอาคาร', 'ดูงานในอาคารที่รับผิดชอบ'],
  ['tech@bp-school.ac.th', 'ช่าง', 'บันทึกงานซ่อมอาคาร'],
  ['director@bp-school.ac.th', 'ผู้บริหาร', 'ดูภาพรวมและงานที่รอลงนาม'],
];

const run = (action, ...args) => {
  const out = JSON.parse(doPost({ postData: { contents: JSON.stringify({ action, args }) } }).text);
  if (out.error) throw new Error(out.error);
  return out.data;
};

function seed() {
  setup();
  const token = newSession_(OWNER, false).token;
  [['building@bp-school.ac.th', 'ครูอาคาร สมมติ', 'เจ้าหน้าที่', 'อาคารสถานที่'], ['asset@bp-school.ac.th', 'ครูพัสดุ สมมติ', 'หัวหน้างาน', 'พัสดุ'], ['keeper@bp-school.ac.th', 'ครูประจำอาคาร สมมติ', 'ผู้รับผิดชอบ', 'อาคารสถานที่'], ['director@bp-school.ac.th', 'ผู้บริหาร สมมติ', 'ผู้บริหาร', 'ทุกสาย'], ['tech@bp-school.ac.th', 'ช่าง สมมติ', 'ช่าง', 'อาคารสถานที่']]
    .forEach(([email, name, role, area]) => run('saveStaff', token, { email, name, role, area }));
  appendAll_('types', [['01-001', 'ครุภัณฑ์สำนักงาน', 'โต๊ะครู', 'ตัว', '3', '12'], ['01-014', 'ครุภัณฑ์สำนักงาน', 'เครื่องปรับอากาศ', 'เครื่อง', '8', '10'], ['02-007', 'ครุภัณฑ์การศึกษา', 'โทรทัศน์', 'เครื่อง', '5', '8']]
    .map(([code, group, name, unit, minLife, maxLife]) => ({ code, group, name, unit, minLife, maxLife })));
  let db;
  for (const [name, floors] of [['อาคาร ก', '4'], ['อาคาร ข', '3'], ['หอประชุม', '2']]) {
    db = run('saveBuilding', token, { name, type: 'อาคารเรียน', floors, fy: '2540', area: '1200', structure: { ฐานราก: 'คอนกรีตเสริมเหล็ก', วัสดุมุง: 'กระเบื้องลอนคู่' }, systems: { ไฟฟ้า: '3 เฟส', ป้องกันอัคคีภัย: 'ถังดับเพลิง' } });
  }
  const buildingId = db.buildings[0].id;
  for (const [number, name, floor] of [['111', 'ห้องเรียน', '1'], ['112', 'ห้องพักครู', '1'], ['121', 'ห้องปฏิบัติการคอมพิวเตอร์', '2']]) run('saveRoom', token, { buildingId, number, name, floor, unit: 'กลุ่มสาระสมมติ' });
  const add = (typeCode, room, fy, count, price, life) => run('receiveAssets', token, { typeCode, buildingId, room, fy, count, price, life, acquired: Number(fy) - 544 + '-11-01' });
  add('01-014', '111', '2566', '2', '25000', '10');
  add('02-007', '111', '2568', '1', '12000', '8');
  add('01-001', '112', '2569', '6', '3500', '10');
  for (const [kind, roles] of Object.entries(DEFAULT_STEPS)) {
    run('saveSigners', token, kind, roles.map((role, i) => ({ role, title: role, name: ['นางสมมติ ตรวจสอบ', 'นายสมมติ หัวหน้า', 'นางสมมติ รองฯ', 'นายสมมติ ผู้อำนวยการ'][i] })));
  }
  const who = { email: 'teacher@bp-school.ac.th', name: 'นางสาวตัวอย่าง ใจดี', position: 'ครู', department: 'กลุ่มสาระการเรียนรู้ภาษาไทย', phone: '000 000 0000', buildingId, urgency: 'ปกติ' };
  const teacher = newUserSession_(who.email).token;
  const aircon = run('getRoomAssets', buildingId, '111')[0];
  run('submitRepair', teacher, { ...who, kind: 'asset', room: '111', items: [{ id: aircon.id, symptom: 'เปิดแล้วไม่เย็น มีน้ำหยด' }], urgency: 'เร่งด่วน' });
  const roof = run('submitRepair', teacher, { ...who, kind: 'building', room: '112', category: 'หลังคา', items: [{ name: 'ฝ้าเพดาน', point: 'กลางห้อง', symptom: 'ฝนตกแล้วน้ำรั่ว' }] }).no;
  const today = now_().slice(0, 10);
  [1, 2, 3, 4].forEach((i) => run('signStep', token, roof, i, { result: 'yes', date: today }));
  run('workRepair', token, roof, { done: 'yes', doneBy: 'ช่างสมมติ', items: [{ action: 'เปลี่ยนแผ่นฝ้าและอุดรอยรั่ว', result: 'ใช้งานได้', cost: '600' }] });
  run('saveGrant', token, { email: who.email, name: who.name, unit: who.department, kinds: Object.keys(REQUEST_KINDS) });
  run('submitRequest', teacher, { ...who, kind: 'reno', unit: who.department, subject: 'พื้นห้องพักครู', place: 'ห้อง 112', problem: 'กระเบื้องแตกหลายจุด เสี่ยงต่อการสะดุดล้ม', add: ['รื้อกระเบื้องเดิม', 'ปูกระเบื้องชนิดกันลื่น'], estimate: '18000' });
  run('saveDuty', token, { buildingId, fy: String(db.fy), email: 'keeper@bp-school.ac.th', basis: 'ได้รับมอบหมาย' });
}
if (!data.sheets[TABLES.staff[0]]) {
  let n = 1;
  random = () => (n = (n * 48271) % 2147483647) / 2147483647;
  seed();
  random = Math.random;
  save();
}

return {
  users: USERS,
  lastCode: () => lastCode,
  post: (body) => { const out = JSON.parse(doPost({ postData: { contents: body } }).text); save(); return out; },
  signIn: (email) => newSession_(email, false),
  reset: () => { try { memory.removeItem(STORE_KEY); } catch (e) { /* ไม่มีที่เก็บ */ } },
};
