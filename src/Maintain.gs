// บำรุงรักษาครุภัณฑ์: แผนตามรอบ แบบบันทึก อค.06.1 (แอร์) / อค.06.2 (ชนิดอื่น) และบันทึกรายงาน อค.06

// วิธีบันทึกผลของแต่ละข้อ
const CHECK_MODES = { ok: ['ปกติ', 'ผิดปกติ'], change: ['ปกติ', 'ผิดปกติ', 'เปลี่ยน'], clean: ['เป่าฝุ่น', 'ดูดฝุ่น', 'ล้างทำความสะอาด', 'อื่นๆ'], number: [] };
const CHECK_SUMMARY = { ac: ['เครื่องอยู่ในสภาพปกติ', 'เครื่องสามารถใช้งานได้และมีอุปกรณ์ที่ต้องแก้ไข', 'เครื่องไม่สามารถใช้งานได้ ปิดชั่วคราว'], general: ['ใช้งานได้ตามปกติ', 'ใช้งานได้ มีจุดที่ต้องแก้ไข', 'ใช้งานไม่ได้'] };
// แบบเดิมของ AC Care
const AC_ITEMS = [
  ['1. ชุดคอลย์เย็น (Evaporator)', '1.1 ชุดควบคุมอุณหภูมิ', 'ok'], ['', '1.2 ชุดคอลย์เย็นและฟิลเตอร์', 'clean'], ['', '1.3 ตรวจแผ่นฟิลเตอร์', 'clean'], ['', '1.4 ตรวจสอบถาดน้ำและท่อระบายน้ำทิ้ง', 'clean'],
  ['', '1.5 มอเตอร์พัดลมคอลย์เย็น', 'ok'], ['', '1.6 ตรวจสอบจุดต่อสายไฟฟ้า', 'ok'], ['', '1.7 ตรวจสอบน็อตและสกรูยึดโครง', 'ok'],
  ['2. ชุดคอลย์ร้อน (Condenser)', '2.1 ชุดคอลย์ร้อน', 'clean'], ['', '2.2 ตรวจสอบคอมเพรสเซอร์', 'ok'], ['', '2.3 ตรวจสอบมอเตอร์ระบายความร้อน', 'ok'], ['', '2.4 ตรวจวัดความดันของระบบน้ำยา', 'ok'],
].map((x) => ({ group: x[0], name: x[1], mode: x[2] }));
const AC_MONTHS = '6';

const canMaintain_ = (me) => me.role === ROLE.TECH || canEdit_(me, AREA.ASSET) || canEdit_(me, AREA.BUILDING);
const checkView_ = (c) => Object.assign(clean_(c), { items: json_(c.items, []), extra: json_(c.extra, {}), files: json_(c.files, []) });

const checkAsset_ = (id) => { const a = read_('assets').find((x) => x.id === id) || {}; return { code: a.code, name: a.name, machineNo: a.machineNo, brand: a.brand, spec: a.spec }; };

/** รายการตรวจที่ตั้งไว้ รวมแบบแอร์ที่มีมาให้ */
function templates_() {
  const saved = read_('templates').map((t) => ({ key: t.key, months: t.months, form: t.form, items: json_(t.items, []) }));
  const defaults = read_('types').filter((t) => t.name.indexOf('เครื่องปรับอากาศ') >= 0 && !saved.some((s) => s.key === t.code)).map((t) => ({ key: t.code, months: AC_MONTHS, form: 'ac', items: AC_ITEMS }));
  return saved.concat(defaults);
}

const templateFor_ = (a, list) => list.find((t) => t.key === 'asset:' + a.id) || list.find((t) => t.key === a.typeCode);

function saveTemplate_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const key = String(input.key || '');
  const own = key.indexOf('asset:') === 0;
  const base = own ? findAsset_(key.slice(6)).typeCode : key;
  if (!own && !read_('types').some((t) => t.code === key)) throw userError_('กรุณาเลือกชนิดครุภัณฑ์');
  const months = number_(input.months, 'รอบบำรุงรักษา');
  if (!(Number(months) >= 1 && Number(months) <= 60) || Number(months) % 1) throw userError_('รอบบำรุงรักษาต้องเป็น 1 ถึง 60 เดือน');
  const items = (Array.isArray(input.items) ? input.items : []).map((x) => ({ group: text_(x.group, 'หัวข้อ', 100), name: text_(x.name, 'รายการตรวจ', 150, true), mode: oneOf_(x.mode, Object.keys(CHECK_MODES), 'วิธีบันทึกผล'), unit: text_(x.unit, 'หน่วย', 20) }));
  if (!items.length || items.length > 25) throw userError_('รายการตรวจต้องมี 1 ถึง 25 ข้อ');
  withLock_(() => {
    const known = templates_().find((t) => t.key === base);
    const old = read_('templates').find((t) => t.key === key);
    const row = { key: key, months: months, form: known ? known.form : 'general', items: JSON.stringify(items) };
    if (old) update_('templates', Object.assign(row, { row: old.row })); else append_('templates', row);
    log_('รายการตรวจ', me.email, 'ตั้งรายการตรวจ', key + ' ' + items.length + ' ข้อ');
  });
  return staffLoad_(token);
}

function removeTemplate_(token, key) {
  const me = requireEdit_(token, AREA.ASSET);
  withLock_(() => {
    const old = read_('templates').find((t) => t.key === String(key));
    if (!old) throw userError_('รายการนี้เป็นแบบเริ่มต้น ลบไม่ได้');
    deleteRow_('templates', old.row);
    log_('รายการตรวจ', me.email, 'ลบรายการตรวจ', String(key));
  });
  return staffLoad_(token);
}

/** แผนของชนิดหนึ่ง: ครั้งล่าสุด วันครบรอบ และสถานะ */
function getPlan_(token, typeCode) {
  const me = requireStaff_(token);
  const can = scope_(me);
  const list = templates_();
  const checks = read_('checks').filter((c) => c.typeCode === String(typeCode));
  const last = checks.reduce((o, c) => { if (!o[c.assetId] || c.date > o[c.assetId]) o[c.assetId] = c.date; return o; }, {});
  const rounds = read_('rounds').reduce((o, r) => { o[r.assetId] = r; return o; }, {});
  const today = now_().slice(0, 10);
  const soon = addDays_(today, 30);
  return read_('assets').filter((a) => a.typeCode === String(typeCode) && a.status !== 'จำหน่ายแล้ว' && a.status !== 'รอจำหน่าย' && can(a.buildingId, a.room)).map((a) => {
    const t = templateFor_(a, list);
    const due = t && last[a.id] ? addMonths_(last[a.id], Number(t.months)) : '';
    const r = rounds[a.id] || {};
    return { id: a.id, code: a.code, name: a.name, machineNo: a.machineNo, buildingId: a.buildingId, room: a.room, last: last[a.id] || '', due: due,
      state: !last[a.id] ? 'none' : due < today ? 'late' : due <= soon ? 'soon' : 'ok', assignee: r.assignee || '', date: r.due || '', own: !!t && t.key.indexOf('asset:') === 0 };
  });
}

const iso_ = (date) => date.toISOString().slice(0, 10);
const addDays_ = (day, n) => iso_(new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000));
function addMonths_(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const end = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return iso_(new Date(Date.UTC(y, m - 1 + n, Math.min(d, end))));
}

function assignPlan_(token, input) {
  const me = requireStaff_(token);
  if (!canEdit_(me, AREA.ASSET) && !canEdit_(me, AREA.BUILDING)) throw userError_('เฉพาะหัวหน้างานหรือเจ้าหน้าที่');
  const ids = Array.isArray(input.ids) ? input.ids.map(String) : [];
  if (!ids.length || ids.length > 400) throw userError_('เลือกครุภัณฑ์ที่จะมอบหมาย');
  const assignee = text_(input.assignee, 'ช่าง', 100, true);
  const due = text_(input.date, 'วันที่นัด', 10);
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) throw userError_('วันที่นัดไม่ถูกต้อง');
  withLock_(() => {
    const known = read_('assets').reduce((o, a) => { o[a.id] = a; return o; }, {});
    if (ids.some((id) => !known[id])) throw userError_('ไม่พบครุภัณฑ์');
    if (techNames_().indexOf(assignee) < 0) append_('techs', { name: assignee });
    const old = read_('rounds');
    const fresh = [];
    ids.forEach((id) => {
      const next = { assetId: id, assignee: assignee, due: due, by: me.email };
      const o = old.find((x) => x.assetId === id);
      if (o) update_('rounds', Object.assign(next, { row: o.row })); else fresh.push(next);
    });
    appendAll_('rounds', fresh);
    log_('แผนบำรุงรักษา', me.email, 'มอบหมายบำรุงรักษา', assignee + ' ' + ids.length + ' รายการ');
  });
  return getPlan_(token, input.typeCode);
}

/** งานบำรุงรักษาที่มอบหมายไว้ ช่างเห็นของตน */
function myRounds_(me) {
  if (!canMaintain_(me)) return [];
  const rounds = read_('rounds').filter((r) => me.role !== ROLE.TECH || r.assignee === me.name);
  const assets = rounds.length ? read_('assets') : [];
  return rounds.map((r) => { const a = assets.find((x) => x.id === r.assetId); return a && { id: a.id, code: a.code, name: a.name, buildingId: a.buildingId, room: a.room, assignee: r.assignee, date: r.due }; }).filter(Boolean);
}

/** แบบตรวจของครุภัณฑ์หนึ่งตัว พร้อมครั้งก่อน */
function getCheckForm_(token, id) {
  const me = requireStaff_(token);
  if (!canMaintain_(me)) throw userError_('ไม่มีสิทธิ์บันทึกบำรุงรักษา');
  const a = findAsset_(id);
  const t = templateFor_(a, templates_());
  if (!t) throw userError_('ยังไม่ได้ตั้งรายการตรวจของครุภัณฑ์ชนิดนี้');
  return { asset: { id: a.id, code: a.code, name: a.name, typeCode: a.typeCode, buildingId: a.buildingId, room: a.room, brand: a.brand, spec: a.spec, machineNo: a.machineNo }, template: t,
    before: read_('checks').filter((c) => c.assetId === a.id).map(checkView_).reverse().slice(0, 10) };
}

function saveCheck_(token, input) {
  const me = requireStaff_(token);
  if (!canMaintain_(me)) throw userError_('ไม่มีสิทธิ์บันทึกบำรุงรักษา');
  const a = findAsset_(input.assetId);
  if (a.status === 'จำหน่ายแล้ว') throw userError_('ครุภัณฑ์นี้จำหน่ายแล้ว');
  const t = templateFor_(a, templates_());
  if (!t) throw userError_('ยังไม่ได้ตั้งรายการตรวจของครุภัณฑ์ชนิดนี้');
  const sent = Array.isArray(input.items) ? input.items : [];
  const items = t.items.map((x, i) => {
    const v = sent[i] || {};
    // ข้อทำความสะอาดเลือกได้หลายอย่าง ข้ออื่นเลือกอย่างเดียว
    const value = x.mode === 'number' ? number_(v.value, x.name) : x.mode === 'clean' ? (Array.isArray(v.value) ? v.value : [v.value]).filter(Boolean).map((k) => oneOf_(k, CHECK_MODES.clean, x.name)) : oneOf_(v.value, CHECK_MODES[x.mode], x.name);
    if (x.mode === 'clean' && !value.length) throw userError_('กรุณาเลือก' + x.name);
    return Object.assign({}, x, { value: value, note: text_(v.note, 'หมายเหตุ', 150) });
  });
  const summary = String(input.summary);
  if (['0', '1', '2'].indexOf(summary) < 0) throw userError_('กรุณาเลือกสรุปผล');
  const extra = {};
  ['model', 'volt', 'amp'].forEach((k) => { const v = k === 'model' ? text_(input[k], 'รุ่นคอมเพรสเซอร์', 60) : number_(input[k], k === 'volt' ? 'แรงดัน' : 'กระแส'); if (v) extra[k] = v; });
  const photos = Array.isArray(input.photos) ? input.photos : [];
  if (t.form === 'ac' && !photos.length) throw userError_('ต้องแนบภาพหลักฐานอย่างน้อย 1 รูป');
  const row = { id: Utilities.getUuid().slice(0, 12), createdAt: now_(), date: dateBetween_(input.date, '2000-01-01', 'วันที่ดำเนินการ'), assetId: a.id, typeCode: a.typeCode, buildingId: a.buildingId, room: a.room, form: t.form,
    items: JSON.stringify(items), extra: JSON.stringify(extra), summary: summary, result: text_(input.result, 'ผลการทำงาน', 200), note: text_(input.note, 'หมายเหตุ', 500), doneBy: text_(input.doneBy, 'ผู้ดำเนินการ', 150, true), cost: number_(input.cost, 'ค่าใช้จ่าย'), docNo: '', by: me.email };
  row.files = JSON.stringify(savePhotos_('บำรุง-' + row.id, photos, MAX_PHOTOS));
  withLock_(() => {
    append_('checks', row);
    const round = read_('rounds').find((r) => r.assetId === a.id);
    if (round) deleteRow_('rounds', round.row);
    const text = CHECK_SUMMARY[t.form][Number(summary)];
    log_(a.id, me.email, 'บำรุงรักษา', row.date + ' ' + text + ' โดย ' + row.doneBy);
    // ใช้งานไม่ได้ให้ทะเบียนแสดงว่าชำรุด จะได้มีคนแจ้งซ่อมต่อ
    const now = findAsset_(a.id);
    if (summary === '2' && now.status === GOOD) update_('assets', Object.assign(now, { status: 'ชำรุด' }));
  });
  return { id: row.id };
}

/** ลบบันทึกที่คีย์ผิด ทำได้ก่อนนำไปออกรายงาน */
function removeCheck_(token, id) {
  const me = requireStaff_(token);
  withLock_(() => {
    const c = read_('checks').find((x) => x.id === String(id));
    if (!c) throw userError_('ไม่พบบันทึก');
    if (!canEdit_(me, AREA.ASSET) && c.by !== me.email) throw userError_('ลบได้เฉพาะเจ้าหน้าที่พัสดุหรือผู้บันทึก');
    if (c.docNo) throw userError_('บันทึกนี้อยู่ในรายงาน ' + c.docNo + ' แล้ว');
    deleteRow_('checks', c.row);
    log_(c.assetId, me.email, 'ลบบันทึกบำรุงรักษา', c.date);
  });
  return true;
}

function getChecks_(token, input) {
  const me = requireStaff_(token);
  const can = scope_(me);
  const f = input || {};
  const assets = read_('assets').reduce((o, a) => { o[a.id] = a; return o; }, {});
  return read_('checks').filter((c) => (!f.typeCode || c.typeCode === f.typeCode) && (!f.pending || !c.docNo) && (!f.from || c.date >= f.from) && (!f.to || c.date <= f.to) && can(c.buildingId, c.room)).reverse().slice(0, 500)
    .map((c) => { const a = assets[c.assetId] || {}; return { id: c.id, date: c.date, assetId: c.assetId, code: a.code, name: a.name, machineNo: a.machineNo, room: c.room, buildingId: c.buildingId, summary: c.summary, doneBy: c.doneBy, docNo: c.docNo, form: c.form }; });
}

function createMaintDoc_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const ids = Array.isArray(input.ids) ? input.ids.map(String) : [];
  if (!ids.length || ids.length > 100) throw userError_('เลือกบันทึก 1 ถึง 100 รายการ');
  const subject = text_(input.subject, 'เรื่อง', 200, true);
  const term = oneOf_(input.term, ['1', '2'], 'ภาคเรียน');
  const year = number_(input.year, 'ปีการศึกษา');
  if (!/^25\d\d$/.test(year)) throw userError_('ปีการศึกษาต้องเป็น พ.ศ. 4 หลัก');
  const no = withLock_(() => {
    const rows = read_('checks').filter((c) => ids.indexOf(c.id) >= 0);
    if (rows.length !== ids.length) throw userError_('ไม่พบบันทึกบางรายการ');
    if (rows.some((c) => c.docNo)) throw userError_('มีบันทึกที่ออกรายงานไปแล้ว');
    if (rows.some((c) => c.form !== rows[0].form || c.typeCode !== rows[0].typeCode)) throw userError_('รายงานหนึ่งฉบับใช้กับครุภัณฑ์ชนิดเดียวกัน');
    const dates = rows.map((c) => c.date).sort();
    const type = read_('types').find((t) => t.code === rows[0].typeCode) || { name: '', unit: 'รายการ' };
    const d = addDoc_(me, 'maint', { subject: subject, data: { term: term, year: year, form: rows[0].form, typeName: type.name, unit: type.unit, dates: [dates[0], dates[dates.length - 1]], sums: ['0', '1', '2'].map((k) => rows.filter((c) => c.summary === k).length),
      doneBy: Array.from(new Set(rows.map((c) => c.doneBy))).join(', '), cost: String(rows.reduce((s, c) => s + (Number(c.cost) || 0), 0) || '') } });
    rows.forEach((c) => update_('checks', Object.assign(c, { docNo: d.no })));
    return d.no;
  });
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}
