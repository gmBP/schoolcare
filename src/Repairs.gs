// แจ้งซ่อม บันทึกข้อความ อค.04.1 (ครุภัณฑ์) และ อค.04.2 (อาคารสถานที่) และการรายงานผลลงนามตามลำดับ
// กระดาษเป็นหลักฐานจริง ระบบพิมพ์บันทึกให้เสนอลงนาม แล้วเจ้าหน้าที่นำผลมากดตามลำดับ

const KIND = { asset: { code: 'อค.04.1', area: 'พัสดุ', label: 'ครุภัณฑ์' }, building: { code: 'อค.04.2', area: 'อาคารสถานที่', label: 'อาคารสถานที่' } };
const REPAIR = { NEW: 'รอเสนอ', SIGNING: 'รอลงนาม', APPROVED: 'อนุมัติแล้ว', WORKING: 'กำลังซ่อม', DONE: 'ซ่อมเสร็จ', REJECTED: 'ไม่อนุมัติ', CANCELLED: 'ยกเลิก' };
const CATEGORIES = ['ประตู หน้าต่าง', 'พื้น กระเบื้อง', 'ผนัง ฝ้าเพดาน', 'หลังคา', 'ไฟฟ้า', 'ประปา สุขาภิบาล', 'อื่น ๆ'];
const METHODS = ['ช่างของโรงเรียนซ่อม', 'จัดซื้อวัสดุมาซ่อม', 'จ้างเหมาซ่อม', 'เสนอจำหน่าย (ไม่คุ้มซ่อม)'];
const URGENCY = ['ปกติ', 'เร่งด่วน'];
const CAUSES = ['เสื่อมตามอายุ', 'ชำรุดจากการใช้งาน', 'อุบัติเหตุ/ภัยธรรมชาติ', 'ถูกทำให้เสียหาย', 'อื่น ๆ'];
const PROPOSALS = ['ซ่อมได้ ไม่มีค่าใช้จ่าย', 'ซื้อวัสดุ/อะไหล่', 'จ้างช่างภายนอก', 'ไม่คุ้มซ่อม เสนอจำหน่าย'];
const MAX_PHOTOS = 3;
const MAX_PHOTO_CHARS = 1500000;
const DAILY_PER_EMAIL = 10;
const DAILY_ALL = 100;

// ผู้แจ้งเป็นขั้นแรกเสมอ ชื่อในช่องนี้มาจากคำแจ้ง
const DEFAULT_STEPS = {
  asset: ['เจ้าหน้าที่พัสดุ', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'],
  building: ['เจ้าหน้าที่อาคารสถานที่', 'หัวหน้างานอาคารสถานที่', 'รองผู้อำนวยการกลุ่มบริหารทั่วไป', 'ผู้อำนวยการโรงเรียน'],
};

const json_ = (s, fallback) => { try { return JSON.parse(s) || fallback; } catch (e) { return fallback; } };

/** ลำดับลงนามที่ตั้งไว้ ถ้ายังไม่ตั้งใช้ค่าเริ่มต้น */
function signers_(kind) {
  const set = read_('signers').filter((s) => s.kind === kind).sort((a, b) => Number(a.order) - Number(b.order));
  return set.length ? set.map((s) => ({ role: s.role, name: s.name, title: s.title, email: s.email })) : DEFAULT_STEPS[kind].map((role) => ({ role: role, name: '', title: role }));
}

function saveSigners_(token, kind, list) {
  if (!KIND[kind]) throw userError_('ไม่รู้จักชนิดเอกสาร');
  const me = requireStaff_(token);
  if (!canManage_(me, KIND[kind].area)) throw userError_('เฉพาะหัวหน้างาน' + KIND[kind].area + 'ที่ตั้งลำดับลงนามได้');
  if (!Array.isArray(list) || !list.length || list.length > 10) throw userError_('ลำดับลงนามต้องมี 1 ถึง 10 ขั้น');
  const rows = list.map((s, i) => ({ kind: kind, order: String(i + 1), role: text_(s.role, 'ขั้นลงนาม', 100, true), name: text_(s.name, 'ชื่อ-สกุล', 100), title: text_(s.title, 'ตำแหน่ง', 150), email: s.email ? checkStaffEmail_(s.email) : '' }));
  withLock_(() => {
    read_('signers').filter((s) => s.kind === kind).map((s) => s.row).sort((a, b) => b - a).forEach((row) => deleteRow_('signers', row));
    appendAll_('signers', rows);
    log_(KIND[kind].code, me.email, 'ตั้งลำดับลงนาม', rows.map((r) => r.role).join(' → '));
  });
  return staffLoad_(token);
}

// ---------- ผู้แจ้งทั่วไป ----------

/** อาคาร ห้อง และหมวด สำหรับแบบแจ้งซ่อม ไม่มีข้อมูลอื่น */
function getPlaces_() {
  return {
    buildings: read_('buildings').map((b) => ({ id: b.id, name: b.name })),
    rooms: read_('rooms').map((r) => ({ buildingId: r.buildingId, number: r.number, name: r.name })),
    categories: CATEGORIES,
  };
}

/** ครุภัณฑ์ในห้อง เฉพาะเลขและชื่อ ไม่บอกราคาและผู้ใช้ */
function getRoomAssets_(buildingId, room) {
  return read_('assets').filter((a) => a.buildingId === String(buildingId) && a.room === String(room) && a.status !== 'จำหน่ายแล้ว')
    .map((a) => ({ id: a.id, code: a.code, name: a.name, status: a.status }));
}

// สแกน QR บนสติกเกอร์ ใครสแกนก็ได้ จึงไม่ส่งชื่อผู้แจ้ง เบอร์โทร ราคา หรือผู้ใช้ครุภัณฑ์
function scanAsset_(id) {
  const a = findAsset_(id);
  const building = read_('buildings').find((b) => b.id === a.buildingId);
  const history = read_('repairs').filter((r) => r.status !== REPAIR.CANCELLED).map((r) => ({
    date: r.createdAt.slice(0, 10), status: r.status, symptom: json_(r.items, []).filter((x) => x.id === a.id).map((x) => x.symptom).join(', '),
  })).filter((r) => r.symptom).reverse().slice(0, 10);
  return { id: a.id, code: a.code, name: a.name, status: a.status, buildingId: a.buildingId, building: building ? building.name : '', room: a.room, history: history };
}

function scanRoom_(buildingId, number) {
  const building = findBuilding_(buildingId);
  const room = findRoom_(building.id, number);
  return { buildingId: building.id, building: building.name, room: room.number, name: room.name, assets: getRoomAssets_(building.id, room.number) };
}

/** รูป JPEG ที่หน้าเว็บย่อแล้ว ส่งมาเป็น data URL */
function photoBytes_(url) {
  const m = String(url).match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/);
  if (!m || String(url).length > MAX_PHOTO_CHARS || m[1].indexOf('/9j/') !== 0) throw userError_('รูปถ่ายไม่ถูกต้องหรือใหญ่เกินไป');
  return Utilities.base64Decode(m[1]);
}

/** เลขที่ อค.04.1.ลำดับ/ปีงบ 2 ตัวท้าย เช่น อค.04.1.1/70 เริ่มใหม่ทุก 1 ต.ค. ต้องเรียกภายใน withLock_ */
function nextRepairNo_(kind, all) {
  return nextNo_(KIND[kind].code, all.map((r) => r.no));
}

/** เลขถัดไปของรหัสเอกสารในปีงบประมาณนี้ จากเลขที่ออกไปแล้ว */
function nextNo_(code, used) {
  const prefix = code + '.';
  const suffix = '/' + String(fiscalYear_()).slice(-2);
  const last = used.filter((no) => no && no.indexOf(prefix) === 0 && no.slice(-suffix.length) === suffix)
    .map((no) => no.slice(prefix.length, -suffix.length)).filter((n) => /^\d+$/.test(n)) // อค.07 กับ อค.07.1 นับแยกกัน
    .reduce((max, n) => Math.max(max, Number(n)), 0);
  return prefix + (last + 1) + suffix;
}

function submitRepair_(token, input) {
  const email = requireUser_(token); // อีเมลมาจากการยืนยัน ไม่ใช่จากที่หน้าเว็บส่งมา
  const kind = oneOf_(input.kind, Object.keys(KIND), 'ประเภทงาน');
  const r = {
    kind: kind, email: email, status: REPAIR.NEW,
    name: text_(input.name, 'ชื่อ-สกุล', 100, true), position: text_(input.position, 'ตำแหน่ง', 100, true),
    department: text_(input.department, 'สังกัด', 100, true), phone: text_(input.phone, 'เบอร์ติดต่อ', 20, true),
    urgency: oneOf_(input.urgency, URGENCY, 'ความเร่งด่วน'),
  };
  const building = findBuilding_(input.buildingId);
  r.buildingId = building.id;
  r.room = text_(input.room, 'ห้อง', 30, kind === 'asset');
  if (r.room) findRoom_(building.id, r.room);
  // รายการที่แจ้ง แยกอาการแต่ละรายการ ตรงกับตารางในบันทึกข้อความ
  const sent = Array.isArray(input.items) ? input.items : [];
  if (!sent.length || sent.length > 20) throw userError_('กรุณาระบุรายการที่เสีย 1 ถึง 20 รายการ');
  const inRoom = kind === 'asset' ? getRoomAssets_(building.id, r.room) : [];
  const items = sent.map((x) => {
    const symptom = text_(x.symptom, 'อาการ', 300, true);
    if (kind === 'building') return { name: text_(x.name, 'รายการ', 100, true), point: text_(x.point, 'จุดที่ชำรุด', 100, true), symptom: symptom };
    if (!x.id) return { id: '', code: '', name: text_(x.name, 'ชื่อครุภัณฑ์', 100, true), symptom: symptom }; // ของที่ยังไม่มีในทะเบียน
    const a = inRoom.find((v) => v.id === String(x.id));
    if (!a) throw userError_('ไม่พบครุภัณฑ์ในห้องนี้');
    return { id: a.id, code: a.code, name: a.name, symptom: symptom };
  });
  r.category = kind === 'building' ? oneOf_(input.category, CATEGORIES, 'หมวดงาน') : '';
  r.items = JSON.stringify(items);
  r.detail = items.map((x) => x.name + ' ' + x.symptom).join(', ');
  const photos = Array.isArray(input.photos) ? input.photos : [];
  if (photos.length > MAX_PHOTOS) throw userError_('แนบรูปได้ไม่เกิน ' + MAX_PHOTOS + ' รูป');
  const bytes = photos.map(photoBytes_);

  withLock_(() => {
    const all = read_('repairs');
    const today = now_().slice(0, 10);
    const todays = all.filter((x) => x.createdAt.slice(0, 10) === today);
    // ลิงก์เปิดสาธารณะ จำกัดจำนวนต่อวันกันการส่งรัว
    if (todays.filter((x) => x.email === email).length >= DAILY_PER_EMAIL || todays.length >= DAILY_ALL) throw userError_('วันนี้มีการแจ้งครบจำนวนแล้ว กรุณาติดต่อเจ้าหน้าที่');
    addRepair_(r, items, bytes, all);
  });
  notify_(r, building.name);
  return { no: r.no };
}

/** ออกเลขและบันทึกงานแจ้งซ่อม ต้องเรียกภายใน withLock_ */
function addRepair_(r, items, bytes, all) {
  const email = r.email;
  r.no = nextRepairNo_(r.kind, all);
  r.createdAt = r.updatedAt = now_();
  const folder = bytes.length && DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  r.files = JSON.stringify(bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', r.no.replace(/\//g, '-') + '-' + (i + 1) + '.jpg')).getId()));
  // ผู้แจ้งเป็นคนส่งเอง ขั้นแรกจึงเสร็จทันที
  r.steps = JSON.stringify([{ role: 'ผู้แจ้ง', name: r.name, title: r.position, result: 'yes', date: r.createdAt.slice(0, 10), by: email }].concat(signers_(r.kind)));
  append_('repairs', r);
  log_(r.no, email, 'แจ้งซ่อม', r.detail);
  items.filter((x) => x.id).forEach((x) => log_(x.id, email, 'แจ้งซ่อม', r.no + ' ' + x.symptom));
}

/** แจ้งเจ้าหน้าที่ของสายงานทางอีเมล ส่งไม่ได้ก็ไม่ให้การแจ้งล้มเหลว */
function notify_(r, buildingName) {
  try {
    const to = read_('staff').filter((s) => (s.role === ROLE.HEAD || s.role === ROLE.OFFICER) && s.area === KIND[r.kind].area && wantsMail_(s.email, 'job')).map((s) => s.email);
    if (!to.length) return;
    MailApp.sendEmail({ to: to.join(','), name: SENDER, subject: 'แจ้งซ่อม ' + r.no + (r.urgency === 'เร่งด่วน' ? ' (เร่งด่วน)' : ''),
      body: r.name + ' แจ้งซ่อม ' + buildingName + (r.room ? ' ห้อง ' + r.room : '') + '\n' + r.detail + '\n\nเข้าส่วนเจ้าหน้าที่เพื่อดำเนินการ' });
  } catch (e) {
    console.error(e.stack || e);
  }
}

/** ข้อมูลงานที่ผู้แจ้งทั่วไปเห็นได้ ไม่มีเบอร์โทร อีเมล และรูป */
function openRepairs_(list) {
  const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
  return list.map((r) => {
    const waiting = json_(r.steps, []).find((s) => !s.result);
    return { no: r.no, createdAt: r.createdAt, status: r.status, place: (names[r.buildingId] || '') + (r.room ? ' ห้อง ' + r.room : ''), detail: r.detail, waiting: r.status === REPAIR.SIGNING && waiting ? waiting.role : '',
      name: r.name, department: r.department, urgency: r.urgency };
  });
}

/** เฉพาะงานของผู้ที่ยืนยันอีเมลแล้ว */
function getMyRepairs_(token) {
  const email = requireUser_(token);
  return openRepairs_(read_('repairs').filter((r) => r.email === email).reverse().slice(0, 50));
}

/** อค.04 เป็นข้อมูลเปิดเผยในโรงเรียน ทุกคนที่ยืนยันอีเมลแล้วดูได้ทุกงาน แยกตามปีงบประมาณ */
function getAllRepairs_(token, fy) {
  requireUser_(token);
  const all = read_('repairs');
  const now = String(fiscalYear_());
  const year = /^25\d\d$/.test(String(fy)) ? String(fy) : now;
  const list = all.filter((r) => String(fiscalYear_(r.createdAt)) === year);
  return { fy: year, years: Array.from(new Set([now].concat(all.map((r) => String(fiscalYear_(r.createdAt)))))).sort().reverse(), total: list.length, list: openRepairs_(list.reverse().slice(0, 1000)) };
}

// ---------- เจ้าหน้าที่ ----------

function repairView_(r) {
  return Object.assign(clean_(r), { finding: json_(r.finding, null), items: json_(r.items, []), files: json_(r.files, []), steps: json_(r.steps, []),
    afterFiles: json_(r.afterFiles, []), reportSteps: json_(r.reportSteps, []) });
}

/** ผู้รับผิดชอบเห็นเฉพาะอาคารหรือห้องที่ได้รับมอบหมายและที่ตนแจ้ง คนอื่นในรายชื่อเห็นทั้งหมด */
function visibleRepairs_(me) {
  const all = read_('repairs');
  if (me.role === ROLE.TECH) return all.filter((r) => canWork_(me, r.kind, r));
  if (me.role !== ROLE.KEEPER) return all;
  const can = scope_(me);
  return all.filter((r) => r.email === me.email || can(r.buildingId, r.room));
}

function findRepair_(me, no) {
  const r = visibleRepairs_(me).find((x) => x.no === String(no));
  if (!r) throw userError_('ไม่พบรายการแจ้งซ่อม');
  return r;
}

// ช่างทำงานที่มอบหมายให้ตนได้ทุกสาย (รวมแอร์และครุภัณฑ์) งานที่ยังไม่ระบุช่างเห็นเฉพาะสายของตน
const canWork_ = (me, kind, r) => canEdit_(me, KIND[kind].area) || (me.role === ROLE.TECH && (r && r.assignee ? r.assignee === me.name : inArea_(me, KIND[kind].area)));

function getRepair_(token, no) {
  const me = requireStaff_(token);
  const r = findRepair_(me, no);
  return { repair: repairView_(r), stats: repairStats_(r), canEdit: canEdit_(me, KIND[r.kind].area), canWork: canWork_(me, r.kind, r), history: read_('history').filter((h) => h.ref === r.no).map(clean_).reverse() };
}

/** ตัวเลขประกอบความเห็นเจ้าหน้าที่ในบันทึก: ครั้งที่ซ่อม (รวมครั้งนี้) ค่าซ่อมสะสม และมูลค่าสุทธิ */
function repairStats_(r) {
  const ids = json_(r.items, []).map((x) => x.id).filter(Boolean);
  const fy = r.no.split('/')[1];
  const related = (x) => (r.kind === 'asset' ? json_(x.items, []).some((i) => ids.indexOf(i.id) >= 0) : x.buildingId === r.buildingId && x.no.split('/')[1] === fy);
  const before = read_('repairs').filter((x) => x.row < r.row && x.kind === r.kind && x.status !== REPAIR.REJECTED && x.status !== REPAIR.CANCELLED && related(x));
  const net = read_('assets').filter((a) => ids.indexOf(a.id) >= 0).map(netValue_).filter(Boolean);
  return { times: before.length + 1, cost: before.reduce((sum, x) => sum + (Number(x.cost) || 0), 0), net: net.length ? net.reduce((sum, v) => sum + Number(v), 0).toFixed(2) : '' };
}

function getRepairPhoto_(token, no, id) {
  const r = findRepair_(requireStaff_(token), no);
  if (json_(r.files, []).concat(json_(r.afterFiles, [])).indexOf(String(id)) < 0) throw userError_('ไม่พบรูป');
  return 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(String(id)).getBlob().getBytes());
}

/** แก้รายการใต้ล็อก change(r, me) คืนข้อความลงประวัติ [รายการ, รายละเอียด] */
function updateRepair_(token, no, allowed, change) {
  const me = requireStaff_(token);
  withLock_(() => {
    const r = findRepair_(me, no);
    if (!allowed(me, r.kind, r)) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    const entry = change(r, me);
    r.updatedAt = now_();
    update_('repairs', r);
    log_(r.no, me.email, entry[0], entry[1]);
  });
  return getRepair_(token, no);
}

const editRight_ = (me, kind) => canEdit_(me, KIND[kind].area);
const isOpen_ = (r) => r.status === REPAIR.NEW || r.status === REPAIR.SIGNING;

/** การมอบหมายหรือวิธีซ่อมที่เจ้าหน้าที่เสนอต่อหัวหน้า พิมพ์ในบันทึกแจ้งซ่อม */
function planRepair_(token, no, input) {
  return updateRepair_(token, no, editRight_, (r) => {
    if (!isOpen_(r)) throw userError_('รายการนี้ลงนามครบหรือปิดแล้ว แก้ไม่ได้');
    r.assignee = text_(input.assignee, 'ช่างที่มอบหมาย', 100);
    r.method = input.method || !r.assignee ? oneOf_(input.method, METHODS, 'วิธีดำเนินการ') : ''; // ส่งช่างไปตรวจก่อนได้ ยังไม่ต้องรู้วิธีซ่อม
    if (r.kind !== 'asset' && r.method === METHODS[3]) throw userError_('เสนอจำหน่ายใช้กับครุภัณฑ์เท่านั้น');
    if (r.assignee && techNames_().indexOf(r.assignee) < 0) append_('techs', { name: r.assignee });
    r.estimate = number_(input.estimate, 'ประมาณการค่าใช้จ่าย');
    r.opinion = text_(input.opinion, 'รายละเอียดเพิ่มเติม', 300);
    return ['มอบหมาย / วิธีซ่อม', [r.method, r.assignee, r.estimate && 'ประมาณ ' + r.estimate + ' บาท'].filter(Boolean).join(' · ')];
  });
}

/** ผลตรวจหน้างานจากใบงาน ช่างกรอกเอง หรือเจ้าหน้าที่คีย์จากกระดาษ บันทึกได้ตั้งแต่รับแจ้ง ไม่ต้องรอผู้อำนวยการอนุญาต */
function saveFinding_(token, no, input) {
  return updateRepair_(token, no, canWork_, (r, me) => {
    if (!isOpen_(r) && r.status !== REPAIR.APPROVED && r.status !== REPAIR.WORKING) throw userError_('งานนี้ปิดแล้ว แก้ผลตรวจไม่ได้');
    const materials = (Array.isArray(input.materials) ? input.materials : []).filter((m) => String(m.name || '').trim()).map((m) => ({
      name: text_(m.name, 'รายการวัสดุ', 150), qty: number_(m.qty, 'จำนวน'), unit: text_(m.unit, 'หน่วย', 30),
    }));
    if (materials.length > 10) throw userError_('รายการวัสดุได้ไม่เกิน 10 รายการ');
    const finding = {
      cause: input.cause ? oneOf_(input.cause, CAUSES, 'สาเหตุ') : '',
      detail: text_(input.detail, 'ผลตรวจ', 500, true),
      proposal: oneOf_(input.proposal, PROPOSALS, 'วิธีซ่อมที่เสนอ'),
      materials: materials,
      date: dateBetween_(input.date, r.createdAt.slice(0, 10), 'วันที่ตรวจ'),
    };
    if (r.kind !== 'asset' && finding.proposal === PROPOSALS[3]) throw userError_('เสนอจำหน่ายใช้กับครุภัณฑ์เท่านั้น');
    r.finding = JSON.stringify(finding);
    return ['ผลตรวจหน้างาน', finding.proposal];
  });
}

function markPrinted_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    r.printedAt = now_();
    if (r.status === REPAIR.NEW) r.status = REPAIR.SIGNING;
    return ['พิมพ์บันทึก', ''];
  });
}

/** บันทึกผลขั้นถัดไปเท่านั้น index ต้องตรงกับขั้นที่รออยู่ กันกดซ้ำหรือข้ามขั้น */
function signStep_(token, no, index, input) {
  const out = updateRepair_(token, no, editRight_, (r, me) => repairSign_(r, me, index, input));
  mailNext_(no);
  return out;
}

/** ลงผลขั้นถัดไปของเอกสารทุกชนิด online = ผู้ลงนามกดเอง ใช้เวลาปัจจุบัน คืน { step, yes, last } */
function takeStep_(steps, me, index, input, dated, online) {
  const next = steps.findIndex((s) => !s.result);
  if (next < 0 || next !== Number(index)) throw userError_('ลำดับเปลี่ยนไปแล้ว กรุณาเปิดรายการใหม่');
  const yes = input.result === 'yes';
  if (!yes && input.result !== 'no') throw userError_('กรุณาเลือกผลการลงนาม');
  const date = online ? now_().slice(0, 10) : dated(input.date);
  Object.assign(steps[next], { result: input.result, date: date, note: text_(input.note, 'หมายเหตุ', 300, !yes), by: me.email }, online ? { online: true, at: now_() } : {});
  return { step: steps[next], yes: yes, last: next === steps.length - 1 };
}

const signDate_ = (from) => (value) => {
  const date = text_(value, 'วันที่ลงนาม', 10, true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > now_().slice(0, 10) || date < from.slice(0, 10)) throw userError_('วันที่ลงนามต้องอยู่ระหว่างวันที่แจ้งถึงวันนี้');
  return date;
};
const stepText_ = (s) => s.role + ' ' + s.date + (s.online ? ' (กดในระบบ)' : '') + (s.note ? ' · ' + s.note : '');
const clearStep_ = (s) => { ['result', 'date', 'note', 'by', 'online', 'at'].forEach((k) => delete s[k]); };

function repairSign_(r, me, index, input, online) {
  if (!isOpen_(r)) throw userError_('รายการนี้ลงนามครบหรือปิดแล้ว');
  const steps = json_(r.steps, []);
  const done = takeStep_(steps, me, index, input, signDate_(r.createdAt), online);
  r.steps = JSON.stringify(steps);
  r.status = !done.yes ? REPAIR.REJECTED : done.last ? REPAIR.APPROVED : REPAIR.SIGNING;
  if (r.status === REPAIR.APPROVED) setAssetStatus_(r, me.email, () => 'ชำรุด', 'อนุญาตให้ซ่อม');
  return [done.yes ? 'ลงนามแล้ว' : 'ไม่อนุญาต', stepText_(done.step)];
}

/** ยกเลิกผลขั้นล่าสุดเมื่อกดผิด ทำได้ก่อนเริ่มซ่อม */
function undoStep_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    const steps = json_(r.steps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 1 || [REPAIR.SIGNING, REPAIR.APPROVED, REPAIR.REJECTED].indexOf(r.status) < 0) throw userError_('ไม่มีขั้นให้ยกเลิก');
    const role = steps[last].role;
    clearStep_(steps[last]);
    r.steps = JSON.stringify(steps);
    r.status = REPAIR.SIGNING;
    return ['ยกเลิกผลลงนาม', role];
  });
}

function cancelRepair_(token, no, reason) {
  return updateRepair_(token, no, editRight_, (r) => {
    if (!isOpen_(r)) throw userError_('ยกเลิกได้เฉพาะรายการที่ยังลงนามไม่ครบ');
    r.status = REPAIR.CANCELLED;
    return ['ยกเลิก', text_(reason, 'เหตุผล', 300, true)];
  });
}

function setAssetStatus_(r, who, statusOf, action) {
  const items = json_(r.items, []);
  read_('assets').forEach((a) => {
    const item = items.find((x) => x.id === a.id);
    const status = item && statusOf(item);
    if (!item || a.status === status || a.status === 'จำหน่ายแล้ว') return;
    update_('assets', Object.assign(a, { status: status }));
    log_(a.id, who, action, r.no + ' สภาพ ' + status);
  });
}
