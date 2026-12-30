// ทะเบียนเอกสารกลาง: อค.02 อค.06 อค.07 ทุกฉบับ และแบบเคลื่อนย้าย ใช้ลำดับลงนามชุดเดียวกัน
// กระดาษเป็นหลักฐานหลัก เปิดให้ผู้ลงนามกดในระบบได้ทีละชนิดเอกสารที่เมนูตั้งค่า

const DOC = { DRAFT: 'ร่าง', NEW: 'รอเสนอ', SIGNING: 'รอลงนาม', APPROVED: 'ลงนามครบ', WORKING: 'กำลังดำเนินการ', DONE: 'เสร็จสิ้น', REJECTED: 'ไม่อนุมัติ', CANCELLED: 'ยกเลิก' };
const ASSET_ROLES = ['เจ้าหน้าที่พัสดุ', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'];
// ack = ทุกขั้นลงว่าทราบเท่านั้น online = กลุ่มที่เปิดลงนามออนไลน์พร้อมกัน
const DOC_KINDS = {
  reno: { code: 'อค.02', area: 'อาคารสถานที่', label: 'ขอปรับปรุงอาคาร', online: 'reno',
    roles: ['หัวหน้างานอาคารสถานที่', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารทั่วไป', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'] },
  maint: { code: 'อค.06', area: 'พัสดุ', label: 'รายงานผลการบำรุงรักษา', online: 'maint', ack: true, roles: ASSET_ROLES },
  committee: { code: 'อค.07.1', area: 'พัสดุ', label: 'ขอแต่งตั้งกรรมการสอบหาข้อเท็จจริง', online: 'dispose', roles: ASSET_ROLES },
  fact: { code: 'อค.07.2', area: 'พัสดุ', label: 'รายงานผลการสอบหาข้อเท็จจริง', online: 'dispose', roles: ASSET_ROLES },
  dispose: { code: 'อค.07', area: 'พัสดุ', label: 'ขออนุญาตจำหน่ายครุภัณฑ์', online: 'dispose', roles: ASSET_ROLES },
  sale: { code: 'อค.07.3', area: 'พัสดุ', label: 'ขอแต่งตั้งกรรมการจำหน่ายพัสดุ', online: 'dispose', roles: ASSET_ROLES },
  move: { code: 'ย้าย', area: 'พัสดุ', label: 'ขอเคลื่อนย้ายครุภัณฑ์', online: 'move', roles: ASSET_ROLES.slice(0, 3) },
};
const ONLINE_KINDS = {
  'repair.asset': ['อค.04.1', 'พัสดุ'], 'repair.building': ['อค.04.2', 'อาคารสถานที่'], 'report.asset': ['อค.05.1', 'พัสดุ'], 'report.building': ['อค.05.2', 'อาคารสถานที่'],
  'credit.asset': ['อค.03 ครุภัณฑ์', 'พัสดุ'], 'credit.building': ['อค.03 อาคาร', 'อาคารสถานที่'], reno: ['อค.02', 'อาคารสถานที่'], maint: ['อค.06', 'พัสดุ'], dispose: ['อค.07 ทุกฉบับ', 'พัสดุ'], move: ['แบบเคลื่อนย้าย', 'พัสดุ'],
};
const MAIL_DEFAULTS = { queue: true, job: true, result: true, digest: false };
const MAX_DOC_PHOTOS = 6;

// ---------- ค่าตั้งที่เก็บเป็นคู่ ----------

const pref_ = (key) => (read_('prefs').find((p) => p.key === key) || { value: '' }).value;
/** ต้องเรียกภายใน withLock_ */
function setPref_(key, value) {
  const old = read_('prefs').find((p) => p.key === key);
  if (old) update_('prefs', Object.assign(old, { value: value })); else append_('prefs', { key: key, value: value });
}
const mailPrefs_ = (email) => Object.assign({}, MAIL_DEFAULTS, json_(pref_('mail:' + email), {}));
const wantsMail_ = (email, kind) => mailPrefs_(String(email).toLowerCase())[kind] === true;
const onlineSet_ = () => json_(pref_('online'), {});

// ---------- รูป ----------

/** ย่อมาจากหน้าเว็บแล้ว เก็บในโฟลเดอร์ของระบบ คืนรายการรหัสไฟล์ */
function savePhotos_(name, photos, max) {
  const list = Array.isArray(photos) ? photos : [];
  if (list.length > max) throw userError_('แนบรูปได้ไม่เกิน ' + max + ' รูป');
  const bytes = list.map(photoBytes_);
  if (!bytes.length) return [];
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  return bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', String(name).replace(/\//g, '-') + '-' + (i + 1) + '.jpg')).getId());
}
const readPhoto_ = (id) => 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(String(id)).getBlob().getBytes());

/** ส่งรูปเฉพาะไฟล์ที่ผูกกับรายการที่ผู้ใช้มีสิทธิ์เห็น */
function getPhoto_(token, type, key, id) {
  const me = requireStaff_(token);
  const can = scope_(me);
  const row = (table, field) => read_(table).find((x) => x[field] === String(key)) || {};
  let ids = [];
  if (type === 'doc') { const d = findDoc_(me, key); ids = json_(d.files, []).concat(json_(d.afterFiles, [])); }
  if (type === 'check') { const c = row('checks', 'id'); if (c.id && (canMaintain_(me) || can(c.buildingId, c.room))) ids = json_(c.files, []); }
  if (type === 'inspection') { const c = row('inspections', 'id'); if (c.id && can(c.buildingId, '')) ids = json_(c.files, []); }
  if (type === 'need') { const c = row('needs', 'id'); if (c.id && can(c.buildingId, '')) ids = json_(c.files, []).concat(json_(c.afterFiles, [])); }
  if (type === 'building' && can(String(key), '')) ids = Object.values(json_(row('buildings', 'id').files, {}));
  if (type === 'request') { const r = row('requests', 'id'); if (r.id && canEdit_(me, requestArea_(r))) ids = json_(r.files, []); }
  if (type === 'paper' && canEdit_(me, docArea_(key))) ids = [row('papers', 'no').file];
  if (ids.filter(Boolean).indexOf(String(id)) < 0) throw userError_('ไม่พบรูป');
  return readPhoto_(id);
}

// ---------- เอกสาร ----------

const docOpen_ = (d) => d.status === DOC.NEW || d.status === DOC.SIGNING;
const docView_ = (d) => Object.assign(clean_(d), { data: json_(d.data, {}), files: json_(d.files, []), afterFiles: json_(d.afterFiles, []), steps: json_(d.steps, []) });

/** ช่างไม่เห็นทะเบียนเอกสาร ผู้รับผิดชอบเห็นเฉพาะที่ตนจัดทำ */
function visibleDocs_(me) {
  if (me.role === ROLE.TECH) return [];
  return read_('docs').filter((d) => me.role !== ROLE.KEEPER || d.by === me.email);
}

function findDoc_(me, no) {
  const d = visibleDocs_(me).find((x) => x.no === String(no));
  if (!d) throw userError_('ไม่พบเอกสาร');
  return d;
}

function getDoc_(token, no) {
  const me = requireStaff_(token);
  const d = findDoc_(me, no);
  const kind = DOC_KINDS[d.kind];
  const checks = d.kind === 'maint' ? read_('checks').filter((c) => c.docNo === d.no).map((c) => Object.assign(checkView_(c), { asset: checkAsset_(c.assetId) })) : [];
  return { doc: docView_(d), canEdit: canEdit_(me, kind.area), checks: checks, linked: read_('docs').filter((x) => json_(x.data, {}).from === d.no).map((x) => ({ no: x.no, kind: x.kind, status: x.status })),
    history: read_('history').filter((h) => h.ref === d.no).map(clean_).reverse() };
}

/** ออกเลขและบันทึกเอกสารใหม่ ต้องเรียกภายใน withLock_ */
function addDoc_(me, kind, d) {
  const k = DOC_KINDS[kind];
  const used = read_('docs').map((x) => x.no);
  let no;
  if (kind === 'move') { // แบบเดิมของงานพัสดุใช้เลข 3 หลักกับปีเต็ม เช่น ย้าย-003/2570
    const fy = '/' + fiscalYear_();
    const last = used.filter((x) => /^ย้าย-\d+\//.test(x) && x.slice(-fy.length) === fy).reduce((m, x) => Math.max(m, parseInt(x.slice(5), 10)), 0);
    no = 'ย้าย-' + String(last + 1).padStart(3, '0') + fy;
  } else no = nextNo_(k.code, used);
  const row = { no: no, createdAt: now_(), updatedAt: now_(), kind: kind, status: d.draft ? DOC.DRAFT : DOC.NEW, subject: d.subject, buildingId: d.buildingId || '', by: me.email,
    data: JSON.stringify(d.data || {}), files: JSON.stringify(d.files || []), steps: JSON.stringify(stepsFor_(k.roles)) };
  append_('docs', row);
  log_(no, me.email, d.draft ? 'ร่างเอกสาร' : 'ออกเอกสาร', d.subject);
  return row;
}

/** แก้เอกสารใต้ล็อก change(d, me, data) คืน [รายการ, รายละเอียด] แล้วส่งข้อมูลล่าสุดกลับ */
function updateDoc_(token, no, change, allowed) {
  const me = requireStaff_(token);
  withLock_(() => {
    const d = findDoc_(me, no);
    if (!(allowed ? allowed(me, d) : canEdit_(me, DOC_KINDS[d.kind].area))) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    const data = json_(d.data, {});
    const entry = change(d, me, data);
    d.data = JSON.stringify(data);
    d.updatedAt = now_();
    update_('docs', d);
    log_(d.no, me.email, entry[0], entry[1]);
  });
  return getDoc_(token, no);
}

function submitDoc_(token, no) {
  const out = updateDoc_(token, no, (d) => {
    if (d.status !== DOC.DRAFT) throw userError_('เอกสารนี้เสนอไปแล้ว');
    d.status = DOC.NEW;
    return ['เสนอเอกสาร', ''];
  });
  mailNext_(no);
  return out;
}

function markDocPrinted_(token, no) {
  return updateDoc_(token, no, (d) => {
    if (d.status === DOC.DRAFT) throw userError_('ส่งเสนอก่อนพิมพ์เพื่อลงนาม');
    d.printedAt = now_();
    if (d.status === DOC.NEW) d.status = DOC.SIGNING;
    return ['พิมพ์เอกสาร', ''];
  });
}

function signDoc_(token, no, index, input) {
  const out = updateDoc_(token, no, (d, me, data) => docSign_(d, me, index, input, false, data));
  mailNext_(no);
  return out;
}

function docSign_(d, me, index, input, online, data) {
  if (!docOpen_(d)) throw userError_(d.status === DOC.DRAFT ? 'ยังเป็นร่าง ส่งเสนอก่อนลงนาม' : 'เอกสารนี้ลงนามครบหรือปิดแล้ว');
  const steps = json_(d.steps, []);
  const k = DOC_KINDS[d.kind];
  const done = takeStep_(steps, me, index, k.ack ? { result: 'yes', date: input.date, note: input.note } : input, (v) => dateBetween_(v, d.createdAt.slice(0, 10), 'วันที่ลงนาม'), online);
  d.steps = JSON.stringify(steps);
  d.status = !done.yes ? DOC.REJECTED : done.last ? DOC.APPROVED : DOC.SIGNING;
  if (d.status === DOC.REJECTED) docDropped_(d, me, data);
  if (d.status === DOC.APPROVED) docApproved_(d, me, data);
  return [done.yes ? 'ลงนามแล้ว' : 'ไม่อนุมัติ', stepText_(done.step)];
}

/** ผลที่เกิดเมื่อลงนามครบ */
function docApproved_(d, me, data) {
  if (d.kind === 'maint') { d.status = DOC.DONE; d.doneAt = now_().slice(0, 10); }
  if (d.kind === 'move') { moveAll_(d, me, data); d.status = DOC.DONE; d.doneAt = now_().slice(0, 10); }
}

/** เอกสารไม่อนุมัติหรือยกเลิก คืนสิ่งที่จองไว้ */
function docDropped_(d, me, data) {
  if (d.kind === 'maint') read_('checks').filter((c) => c.docNo === d.no).forEach((c) => update_('checks', Object.assign(c, { docNo: '' })));
  if (['committee', 'fact', 'dispose', 'sale'].indexOf(d.kind) >= 0) dropDisposal_(d, me, data);
}

function undoDoc_(token, no) {
  return updateDoc_(token, no, (d, me, data) => {
    const steps = json_(d.steps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 0 || !(docOpen_(d) || d.status === DOC.APPROVED)) throw userError_(d.status === DOC.REJECTED ? 'เอกสารนี้ปิดแล้ว ให้ออกใบใหม่' : 'ไม่มีขั้นให้ยกเลิก');
    if (data.orderNo || read_('docs').some((x) => json_(x.data, {}).from === d.no && x.status !== DOC.CANCELLED)) throw userError_('มีขั้นตอนถัดไปแล้ว ยกเลิกผลลงนามไม่ได้');
    const role = steps[last].role;
    clearStep_(steps[last]);
    d.steps = JSON.stringify(steps);
    d.status = DOC.SIGNING;
    return ['ยกเลิกผลลงนาม', role];
  });
}

function cancelDoc_(token, no, reason) {
  return updateDoc_(token, no, (d, me, data) => {
    if (!docOpen_(d) && d.status !== DOC.DRAFT) throw userError_('ลงนามครบหรือปิดแล้ว ยกเลิกไม่ได้');
    d.note = text_(reason, 'เหตุผล', 300, true);
    d.status = DOC.CANCELLED;
    docDropped_(d, me, data);
    return ['ยกเลิกเอกสาร', d.note];
  });
}

// ---------- ลงนามออนไลน์ ----------

/** หาเอกสารจากเลขที่ คืนชนิด ลำดับลงนาม และสายงาน ไม่ตรวจสิทธิ์ */
function anyDoc_(no) {
  const key = String(no);
  const r = read_('repairs').find((x) => x.no === key || x.reportNo === key);
  if (r && r.no === key) return { type: 'repair', online: 'repair.' + r.kind, area: KIND[r.kind].area, row: r, steps: json_(r.steps, []), open: isOpen_(r), full: [REPAIR.APPROVED, REPAIR.WORKING, REPAIR.DONE].indexOf(r.status) >= 0, printedAt: r.printedAt, title: 'แจ้งซ่อม' + KIND[r.kind].label, detail: r.detail, since: r.updatedAt };
  if (r) { const steps = json_(r.reportSteps, []); const left = steps.some((s) => !s.result); return { type: 'report', online: 'report.' + r.kind, area: KIND[r.kind].area, row: r, steps: steps, open: r.status === REPAIR.DONE && left, full: !left, printedAt: '', title: 'รายงานผลการซ่อม' + KIND[r.kind].label, detail: r.detail, since: r.updatedAt }; }
  const c = read_('credits').find((x) => x.no === key);
  if (c) return { type: 'credit', online: 'credit.' + c.kind, area: KIND[c.kind].area, row: c, steps: json_(c.steps, []), open: creditOpen_(c), full: !creditOpen_(c) && !creditDead_(c), printedAt: c.printedAt, title: 'ขอเครดิตสินค้า', detail: c.supplier, since: c.updatedAt };
  const d = read_('docs').find((x) => x.no === key);
  if (d) return { type: 'doc', online: DOC_KINDS[d.kind].online, area: DOC_KINDS[d.kind].area, row: d, steps: json_(d.steps, []), open: docOpen_(d), full: [DOC.APPROVED, DOC.WORKING, DOC.DONE].indexOf(d.status) >= 0, printedAt: d.printedAt, title: DOC_KINDS[d.kind].label, detail: d.subject, since: d.updatedAt };
  throw userError_('ไม่พบเอกสาร');
}
const docArea_ = (no) => anyDoc_(no).area;

/** ผู้ลงนามกดเองในระบบ result = yes, no หรือ back (ส่งกลับให้เจ้าหน้าที่แก้) */
function approveStep_(token, no, index, input) {
  const me = requireStaff_(token);
  const found = anyDoc_(no);
  if (!onlineSet_()[found.online]) throw userError_('เอกสารชนิดนี้ใช้การลงนามบนกระดาษ');
  const mine = (steps) => { const s = steps.find((x) => !x.result); return !!s && !!s.email && s.email === me.email; };
  const check = (steps) => { if (!mine(steps)) throw userError_('ยังไม่ถึงลำดับลงนามของท่าน'); };
  check(found.steps);
  const back = input && input.result === 'back';
  const why = back ? text_(input.note, 'เหตุผลที่ส่งกลับ', 300, true) : '';
  const change = (row, field, first, sign, status) => {
    const steps = json_(row[field], []);
    check(steps);
    if (!back) return sign();
    // กลับไปเริ่มเสนอใหม่ ผลที่ลงไว้ก่อนหน้าต้องลงใหม่เพราะเนื้อหาอาจเปลี่ยน
    steps.slice(first).forEach(clearStep_);
    row[field] = JSON.stringify(steps);
    if (status) row.status = status;
    return ['ส่งกลับให้แก้', why];
  };
  if (found.type === 'repair') updateRepair_(token, no, () => true, (r) => change(r, 'steps', 1, () => repairSign_(r, me, index, input, true), REPAIR.NEW));
  if (found.type === 'report') updateRepair_(token, found.row.no, () => true, (r) => change(r, 'reportSteps', 0, () => reportSign_(r, me, index, input, true), ''));
  if (found.type === 'credit') updateCredit_(token, no, (c) => change(c, 'steps', 0, () => creditSign_(c, me, index, input, true), CREDIT.NEW), () => true);
  if (found.type === 'doc') updateDoc_(token, no, (d, m, data) => change(d, 'steps', 0, () => docSign_(d, me, index, input, true, data), d.kind === 'reno' ? DOC.DRAFT : DOC.NEW), () => true);
  if (back) mailOwner_(no, 'ส่งกลับให้แก้', why); else mailNext_(no);
  return staffLoad_(token);
}

/** ลายเซ็นของผู้ที่กดในระบบเท่านั้น ขั้นที่เจ้าหน้าที่คีย์จากกระดาษไม่มีลายเซ็น */
function getSignatures_(token, no) {
  const me = requireStaff_(token);
  const found = anyDoc_(no);
  if (found.type === 'doc') findDoc_(me, no); else if (found.type !== 'credit') findRepair_(me, found.row.no); else if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูเอกสารนี้');
  const out = {};
  found.steps.filter((s) => s.online).forEach((s) => { const id = pref_('sign:' + s.by); if (id) out[s.by] = readPhoto_(id); });
  return out;
}

function saveSignature_(token, photo) {
  const me = requireStaff_(token);
  const id = photo ? savePhotos_('ลายเซ็น-' + me.email.split('@')[0], [photo], 1)[0] : '';
  withLock_(() => {
    const old = pref_('sign:' + me.email);
    setPref_('sign:' + me.email, id);
    if (old) DriveApp.getFileById(old).setTrashed(true);
    log_(me.email, me.email, id ? 'อัปโหลดลายเซ็น' : 'ลบลายเซ็น', '');
  });
  return id ? readPhoto_(id) : '';
}

function saveOnline_(token, kind, on) {
  const me = requireStaff_(token);
  if (!Object.prototype.hasOwnProperty.call(ONLINE_KINDS, kind)) throw userError_('ไม่รู้จักชนิดเอกสาร');
  if (!canManage_(me, ONLINE_KINDS[kind][1])) throw userError_('เฉพาะหัวหน้างาน' + ONLINE_KINDS[kind][1]);
  withLock_(() => {
    const set = onlineSet_();
    set[kind] = on === true;
    setPref_('online', JSON.stringify(set));
    log_(ONLINE_KINDS[kind][0], me.email, on === true ? 'เปิดลงนามออนไลน์' : 'ใช้กระดาษเป็นหลัก', '');
  });
  return staffLoad_(token);
}

/** เอกสารที่ถึงคิวลงนามของผู้ใช้คนนี้ */
function myQueue_(me) {
  const nos = [];
  read_('repairs').forEach((r) => { nos.push(isOpen_(r) && [r.no, r.steps], r.status === REPAIR.DONE && r.reportNo && [r.reportNo, r.reportSteps]); });
  read_('credits').filter(creditOpen_).forEach((c) => nos.push([c.no, c.steps]));
  read_('docs').filter(docOpen_).forEach((d) => nos.push([d.no, d.steps]));
  return nos.filter(Boolean).filter((x) => { const s = json_(x[1], []).find((v) => !v.result); return s && s.email === me.email; }).map((x) => {
    const f = anyDoc_(x[0]);
    return { no: x[0], type: f.type, title: f.title, detail: f.detail, since: f.since, online: !!onlineSet_()[f.online], index: f.steps.findIndex((s) => !s.result), steps: f.steps };
  });
}

// ---------- อีเมลและการแจ้งเตือน ----------

function mail_(to, subject, body) {
  try { MailApp.sendEmail({ to: to, name: SENDER, subject: subject, body: body + '\n\nเข้าส่วนเจ้าหน้าที่ของ School Care เพื่อดำเนินการ' }); } catch (e) { console.error(e.stack || e); } // ส่งไม่ได้ก็ไม่ให้งานล้มเหลว
}

/** แจ้งผู้ลงนามขั้นถัดไป เฉพาะเอกสารที่เปิดลงนามออนไลน์ หรือแจ้งผู้จัดทำเมื่อจบ */
function mailNext_(no) {
  const f = anyDoc_(no);
  if (!f.open) {
    const what = f.row.status === DOC.REJECTED || f.row.status === CREDIT.REJECTED ? 'ไม่อนุมัติ' : 'ลงนามครบแล้ว';
    if (f.type === 'doc' || f.type === 'credit') mailRequester_(requestOf_(no), what, '');
    return mailOwner_(no, what, '');
  }
  const s = f.steps.find((x) => !x.result);
  if (onlineSet_()[f.online] && s && s.email && wantsMail_(s.email, 'queue')) mail_(s.email, 'รอท่านลงนาม ' + no, f.title + '\n' + f.detail);
}

function mailOwner_(no, what, note) {
  const f = anyDoc_(no);
  if (f.type === 'doc' && wantsMail_(f.row.by, 'result')) mail_(f.row.by, no + ' ' + what, f.title + '\n' + f.detail + (note ? '\nเหตุผล: ' + note : ''));
}

function saveMailPrefs_(token, input) {
  const me = requireStaff_(token);
  const next = {};
  Object.keys(MAIL_DEFAULTS).forEach((k) => { next[k] = !!input && input[k] === true; });
  withLock_(() => setPref_('mail:' + me.email, JSON.stringify(next)));
  return staffLoad_(token);
}

/** ให้เจ้าของระบบตั้ง Trigger รายวันเรียกฟังก์ชันนี้ ส่งเฉพาะผู้ที่เปิดรับและมีงานค้าง */
function dailyDigest() {
  rows_ = {};
  read_('staff').filter((s) => wantsMail_(s.email, 'digest')).forEach((s) => {
    const me = { email: s.email.toLowerCase(), role: s.role, area: s.area };
    const queue = myQueue_(me);
    const jobs = read_('repairs').filter((r) => PENDING_REPAIR.indexOf(r.status) >= 0 && inArea_(me, KIND[r.kind].area));
    if (!queue.length && !jobs.length) return;
    mail_(me.email, 'งานค้างวันนี้', 'รอท่านลงนาม ' + queue.length + ' ฉบับ\n' + queue.map((q) => q.no + ' ' + q.title).join('\n') + '\n\nงานซ่อมค้างในสายงาน ' + jobs.length + ' งาน');
  });
}
const PENDING_REPAIR = ['รอเสนอ', 'รอลงนาม', 'อนุมัติแล้ว', 'กำลังซ่อม'];
const NOTICE_ACTIONS = ['แจ้งซ่อม', 'ส่งกลับให้แก้', 'ไม่อนุญาต', 'ไม่อนุมัติ', 'พบจุดอันตราย', 'ออกเอกสาร', 'ส่งผลตรวจห้อง'];

function getNotices_(token) {
  const me = requireStaff_(token);
  const read = pref_('read:' + me.email);
  const seesAll = me.role === ROLE.EXEC || me.area === AREA.ALL;
  const areaOf = (ref) => (/^(อค\.0(4\.2|5\.2|2)|BD-)/.test(ref) ? AREA.BUILDING : AREA.ASSET);
  const list = me.role === ROLE.TECH || me.role === ROLE.KEEPER ? [] : read_('history').slice(-1500)
    .filter((h) => NOTICE_ACTIONS.indexOf(h.action) >= 0 && /^(อค\.|ย้าย-|BD-)/.test(h.ref) && (seesAll || areaOf(h.ref) === me.area)).slice(-60).reverse()
    .map((h) => ({ at: h.at, no: h.ref, action: h.action, detail: h.detail, unread: h.at > read }));
  return { queue: myQueue_(me), list: list, mail: mailPrefs_(me.email) };
}

function readNotices_(token) {
  const me = requireStaff_(token);
  withLock_(() => setPref_('read:' + me.email, now_()));
  return getNotices_(token);
}

// ---------- แฟ้มเอกสารฉบับกระดาษ ----------

function paperRow_(no) { return read_('papers').find((p) => p.no === String(no)); }

function markPaperPrinted_(token, no) {
  const me = requireStaff_(token);
  if (!canEdit_(me, docArea_(no))) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
  withLock_(() => {
    const old = paperRow_(no);
    const next = Object.assign({ no: String(no) }, old, { printedAt: now_(), by: me.email });
    if (old) update_('papers', next); else append_('papers', next);
  });
  return staffLoad_(token);
}

function savePaper_(token, input) {
  const me = requireStaff_(token);
  const found = anyDoc_(input.no);
  if (!canEdit_(me, found.area)) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
  if (!found.full) throw userError_('เอกสารยังลงนามไม่ครบ ยังเก็บแฟ้มไม่ได้');
  const next = { sign: oneOf_(input.sign, ['ลงนามสด', 'ลงนามในระบบ'], 'ลายเซ็นบนฉบับกระดาษ'), cabinet: text_(input.cabinet, 'แฟ้มหรือตู้เก็บ', 100, true), date: dateBetween_(input.date, '2000-01-01', 'วันที่เก็บ') };
  const scan = savePhotos_(input.no + '-สแกน', input.photo ? [input.photo] : [], 1)[0];
  withLock_(() => {
    const old = paperRow_(input.no);
    const row = Object.assign({ no: String(input.no) }, old, next, { by: me.email }, scan ? { file: scan } : {});
    if (old) update_('papers', row); else append_('papers', row);
    log_(row.no, me.email, 'เก็บแฟ้ม', next.cabinet);
  });
  return staffLoad_(token);
}
