// จำหน่ายครุภัณฑ์
// เสื่อมจากการใช้งานตามปกติ: อค.07 → อค.07.3 และคำสั่ง → จำหน่าย → แจ้ง สตง.
// ไม่ชัดเจน: อค.07.1 และคำสั่ง → อค.07.2 ผลสอบ → แล้วจึงเข้า อค.07
// ของที่จำหน่ายแล้วยังอยู่ในทะเบียน เปลี่ยนเฉพาะสภาพ

const WAITING = 'รอจำหน่าย';
const SOLD = 'จำหน่ายแล้ว';
const DISPOSE_WAYS = ['ขาย', 'แลกเปลี่ยน', 'โอน', 'แปรสภาพหรือทำลาย'];
const FACT_OPINIONS = ['ควรจำหน่าย', 'ควรซ่อมใช้ต่อ', 'อื่น ๆ'];
const DISPOSAL = ['committee', 'fact', 'dispose', 'sale'];
const REPORT_DAYS = 30;

const disposalDocs_ = () => read_('docs').filter((d) => DISPOSAL.indexOf(d.kind) >= 0);
const docAlive_ = (d) => d.status !== DOC.CANCELLED && d.status !== DOC.REJECTED;
/** ครุภัณฑ์ที่อยู่ระหว่างเอกสารจำหน่าย */
function busyAssets_() {
  const out = {};
  disposalDocs_().filter(docAlive_).forEach((d) => { const data = json_(d.data, {}); if (!data.closed) (data.items || []).forEach((x) => { out[x.id] = d.no; }); });
  return out;
}

/** รายการที่ควรพิจารณา และทะเบียนจำหน่าย */
function getDisposal_(token) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูรายการจำหน่าย');
  const busy = busyAssets_();
  const since = addDays_(now_().slice(0, 10), -365);
  const sum = {};
  read_('repairs').filter((r) => r.kind === 'asset' && [REPAIR.REJECTED, REPAIR.CANCELLED].indexOf(r.status) < 0).forEach((r) => json_(r.items, []).filter((x) => x.id).forEach((x) => {
    const s = sum[x.id] || (sum[x.id] = { cost: 0, year: 0, propose: '' });
    s.cost += Number(x.cost) || 0;
    if (r.createdAt.slice(0, 10) >= since) s.year += 1;
    if (r.method === METHODS[3] || json_(r.finding, {}).proposal === PROPOSALS[3]) s.propose = r.no;
  }));
  const candidates = [];
  read_('assets').forEach((a) => {
    if (a.status === SOLD || busy[a.id]) return;
    const s = sum[a.id] || { cost: 0, year: 0, propose: '' };
    const net = netValue_(a);
    const why = [a.status !== GOOD && 'สภาพ' + a.status, s.propose && 'ช่างเสนอจำหน่าย ' + s.propose, net && s.cost > Number(net) && 'ค่าซ่อมเกินมูลค่าสุทธิ', s.year >= 3 && 'ซ่อม ' + s.year + ' ครั้งใน 1 ปี'].filter(Boolean);
    if (why.length) candidates.push({ id: a.id, code: a.code, name: a.name, buildingId: a.buildingId, room: a.room, status: a.status, why: why.join(' · '), strong: !!s.propose || a.status === WAITING });
  });
  candidates.sort((x, y) => y.strong - x.strong);
  return { total: candidates.length, candidates: candidates.slice(0, 300), docs: disposalDocs_().reverse().map(docView_), ways: DISPOSE_WAYS };
}

function people_(list) {
  const out = (Array.isArray(list) ? list : []).map((p) => ({ name: text_(p.name, 'ชื่อกรรมการ', 100), title: text_(p.title, 'ตำแหน่ง', 100) })).filter((p) => p.name);
  if (out.length < 3 || out.length > 7) throw userError_('คณะกรรมการต้องมี 3 ถึง 7 คน');
  return out;
}

/** รายการในเอกสารเก็บสภาพเดิมไว้ เผื่อเอกสารถูกยกเลิก ต้องเรียกภายใน withLock_ */
function takeItems_(me, list) {
  const sent = Array.isArray(list) ? list : [];
  if (!sent.length || sent.length > 50) throw userError_('เลือกครุภัณฑ์ 1 ถึง 50 รายการ');
  const busy = busyAssets_();
  const assets = read_('assets');
  return sent.map((x) => {
    const a = assets.find((v) => v.id === String(x.id));
    if (!a || a.status === SOLD) throw userError_('ไม่พบครุภัณฑ์ หรือจำหน่ายแล้ว');
    if (busy[a.id]) throw userError_(a.code + ' อยู่ในเอกสาร ' + busy[a.id] + ' แล้ว');
    return { id: a.id, code: a.code, name: a.name, fy: a.fy, price: a.price, was: a.status, reason: text_(x.reason, 'สภาพหรือเหตุผล', 200, true), newCode: text_(x.newCode, 'ครุภัณฑ์ทดแทน', 60) };
  });
}

function setStatus_(items, who, status, action) {
  read_('assets').filter((a) => items.some((x) => x.id === a.id)).forEach((a) => {
    const next = typeof status === 'function' ? status(items.find((x) => x.id === a.id)) : status;
    if (a.status === next) return;
    update_('assets', Object.assign(a, { status: next }));
    log_(a.id, who, action, 'สภาพ ' + next);
  });
}

/** normal = เสื่อมจากการใช้งานตามปกติชัดเจน ออก อค.07 ได้เลย ไม่เช่นนั้นตั้งกรรมการก่อน */
function createDisposal_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const normal = input.normal === true;
  const data = normal ? {} : { people: people_(input.people), days: number_(input.days, 'กำหนดรายงานผล') || '15' };
  data.requester = text_(input.requester, 'ผู้ขออนุญาต', 100) || me.name;
  let request = null;
  const no = withLock_(() => {
    if (input.requestId) request = takeRequest_(me, input.requestId, 'dispose');
    data.items = takeItems_(me, input.items);
    const files = savePhotos_('อค.07', input.photos, MAX_DOC_PHOTOS);
    const d = addDoc_(me, normal ? 'dispose' : 'committee', { subject: normal ? 'ขออนุญาตจำหน่ายครุภัณฑ์ตามรายการ' : 'ขอแต่งตั้งคณะกรรมการสอบหาข้อเท็จจริง', data: data, files: files.length || !request ? files : json_(request.files, []) });
    setStatus_(data.items, me.email, WAITING, 'เสนอจำหน่าย ' + d.no);
    linkRequest_(me, request, d.no);
    return d.no;
  });
  mailRequester_(request, 'รับเรื่องแล้ว', '');
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

/** เอกสารฉบับถัดไปของชุดเดียวกัน จากฉบับที่ลงนามครบแล้ว */
function nextDisposal_(token, no, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const created = withLock_(() => {
    const d = findDoc_(me, no);
    const data = json_(d.data, {});
    if (DISPOSAL.indexOf(d.kind) < 0 || d.status !== DOC.APPROVED) throw userError_('ฉบับก่อนหน้ายังลงนามไม่ครบ หรือดำเนินการไปแล้ว');
    const base = { from: d.no, items: data.items, requester: data.requester };
    let next;
    if (d.kind === 'committee') {
      if (!data.orderNo) throw userError_('บันทึกเลขคำสั่งแต่งตั้งกรรมการก่อน');
      const liable = input.liable === 'yes';
      Object.assign(base, { people: data.people, orderNo: '', refOrder: data.orderNo, cause: text_(input.cause, 'สาเหตุ', 600, true), liable: liable ? text_(input.liableName, 'ผู้ที่ต้องรับผิด', 200, true) : '',
        opinion: oneOf_(input.opinion, FACT_OPINIONS, 'ความเห็น'), opinionNote: text_(input.opinionNote, 'ความเห็นอื่น', 200) });
      base.way = base.opinion === FACT_OPINIONS[0] ? oneOf_(input.way, DISPOSE_WAYS, 'วิธีจำหน่าย') : '';
      next = ['fact', 'รายงานผลการสอบหาข้อเท็จจริง'];
    } else if (d.kind === 'fact') {
      if (data.opinion !== FACT_OPINIONS[0]) throw userError_('คณะกรรมการไม่ได้เสนอให้จำหน่าย');
      base.way = data.way;
      next = ['dispose', 'ขออนุญาตจำหน่ายครุภัณฑ์ตามรายการ'];
    } else if (d.kind === 'dispose') {
      Object.assign(base, { people: people_(input.people), way: oneOf_(input.way, DISPOSE_WAYS, 'วิธีจำหน่าย') });
      next = ['sale', 'ขอแต่งตั้งคณะกรรมการจำหน่ายพัสดุ'];
    } else throw userError_('ไม่มีเอกสารถัดไป');
    data.closed = true; // ฉบับใหม่ถือรายการต่อ
    update_('docs', Object.assign(d, { data: JSON.stringify(data), status: DOC.DONE, doneAt: now_().slice(0, 10), updatedAt: now_() }));
    const files = savePhotos_('อค.07', input.photos, MAX_DOC_PHOTOS);
    return addDoc_(me, next[0], { subject: next[1], data: base, files: files.length ? files : json_(d.files, []) }).no;
  });
  mailNext_(created);
  return Object.assign(staffLoad_(token), { created: created });
}

/** เลขและวันที่ของคำสั่งโรงเรียนที่ลงนามแล้ว */
function saveOrder_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if ((d.kind !== 'committee' && d.kind !== 'sale') || d.status !== DOC.APPROVED) throw userError_('บันทึกคำสั่งได้หลังลงนามครบแล้ว');
    data.orderNo = text_(input.orderNo, 'เลขที่คำสั่ง', 30, true);
    data.orderDate = dateBetween_(input.date, d.createdAt.slice(0, 10), 'วันที่คำสั่ง');
    return ['บันทึกคำสั่ง', data.orderNo];
  });
}

/** จำหน่ายเสร็จ หรือจบเรื่องเมื่อกรรมการเห็นควรซ่อมใช้ต่อ */
function finishDisposal_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.status !== DOC.APPROVED) throw userError_('ลงนามยังไม่ครบ หรือดำเนินการไปแล้ว');
    if (d.kind === 'fact' && data.opinion !== FACT_OPINIONS[0]) {
      setStatus_(data.items, me.email, 'ชำรุด', 'ไม่จำหน่าย ' + d.no);
      Object.assign(d, { status: DOC.DONE, doneAt: now_().slice(0, 10) });
      data.closed = true;
      return ['จบเรื่อง ไม่จำหน่าย', data.opinion];
    }
    if (d.kind !== 'sale' || !data.orderNo) throw userError_('บันทึกเลขคำสั่งแต่งตั้งกรรมการจำหน่ายก่อน');
    const date = dateBetween_(input.date, data.orderDate, 'วันที่จำหน่าย');
    data.sold = { date: date, way: oneOf_(input.way, DISPOSE_WAYS, 'วิธีจำหน่าย'), amount: number_(input.amount, 'เงินที่ได้รับ'), to: text_(input.to, 'ผู้ซื้อหรือผู้รับ', 150), due: addDays_(date, REPORT_DAYS) };
    setStatus_(data.items, me.email, SOLD, 'จำหน่าย ' + d.no);
    Object.assign(d, { status: DOC.DONE, doneAt: date });
    return ['จำหน่ายแล้ว', data.sold.way + ' ' + date];
  });
}

/** ลงจ่ายจากทะเบียนและแจ้ง สตง. */
function reportDisposal_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.kind !== 'sale' || !data.sold) throw userError_('ยังไม่ได้บันทึกการจำหน่าย');
    data.sold.reported = dateBetween_(input.date, data.sold.date, 'วันที่แจ้ง');
    data.sold.reportNo = text_(input.reportNo, 'เลขที่หนังสือแจ้ง', 60);
    data.closed = true;
    return ['ลงจ่ายและแจ้ง สตง.', data.sold.reported];
  });
}

/** เอกสารตกไป คืนสภาพเดิม ถ้ามีฉบับก่อนหน้าให้ฉบับนั้นกลับมารอดำเนินการ */
function dropDisposal_(d, me, data) {
  if (data.from) {
    const before = read_('docs').find((x) => x.no === data.from);
    const old = json_(before.data, {});
    delete old.closed;
    update_('docs', Object.assign(before, { data: JSON.stringify(old), status: DOC.APPROVED, doneAt: '' }));
    return;
  }
  setStatus_(data.items || [], me.email, (x) => (x.was === WAITING ? 'ชำรุด' : x.was), 'ยกเลิกเสนอจำหน่าย ' + d.no);
}

/** เปลี่ยนตัวใหม่: ลงทะเบียนตัวใหม่ ตัวเก่าเป็นรอจำหน่าย และออก อค.07 พร้อมกัน */
function replaceAsset_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const reason = text_(input.reason, 'เหตุที่ขอจำหน่าย', 200, true);
  if (!Array.isArray(input.photos) || !input.photos.length) throw userError_('ต้องแนบรูปสภาพตัวเก่าอย่างน้อย 1 รูป');
  const no = withLock_(() => {
    const old = findAsset_(input.id);
    takeItems_(me, [{ id: old.id, reason: reason }]); // ตรวจก่อนลงทะเบียนตัวใหม่
    const added = addAssets_(me, { typeCode: old.typeCode, buildingId: old.buildingId, room: old.room, fy: String(fiscalYear_()), count: '1', name: input.name || old.name, unit: old.unit, price: input.price, acquired: input.acquired, life: input.life || old.life,
      department: old.department, keeper: old.keeper, brand: input.brand, docNo: input.docNo, budget: input.budget })[0];
    const items = takeItems_(me, [{ id: old.id, reason: reason, newCode: added.code }]);
    const d = addDoc_(me, 'dispose', { subject: 'ขออนุญาตจำหน่ายครุภัณฑ์ตามรายการ', data: { items: items, requester: me.name, repairNo: text_(input.repairNo, 'งานซ่อม', 40), replaced: true }, files: savePhotos_('อค.07', input.photos, MAX_DOC_PHOTOS) });
    setStatus_(items, me.email, WAITING, 'เปลี่ยนตัวใหม่ ' + added.code);
    return d.no;
  });
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

// ---------- แบบขอเคลื่อนย้าย ----------

/** ลงนามครบแล้วระบบย้ายให้ เลขครุภัณฑ์คงเดิม */
function createMove_(token, input) {
  const me = requireStaff_(token);
  const can = scope_(me);
  if (!canEdit_(me, AREA.ASSET) && me.role !== ROLE.KEEPER) throw userError_('เฉพาะเจ้าหน้าที่พัสดุหรือผู้รับผิดชอบห้อง');
  const building = findBuilding_(input.buildingId);
  const room = findRoom_(building.id, input.room).number;
  const ids = (Array.isArray(input.ids) ? input.ids : []).map(String);
  if (!ids.length || ids.length > 30) throw userError_('เลือกครุภัณฑ์ 1 ถึง 30 รายการ');
  const data = { requester: text_(input.requester, 'ชื่อผู้ขอ', 100, true), title: text_(input.title, 'ตำแหน่ง', 100), department: text_(input.department, 'กลุ่มสาระ/ฝ่ายงาน', 100), purpose: text_(input.purpose, 'เพื่อใช้ในงาน', 200, true), to: { buildingId: building.id, building: building.name, room: room } };
  let request = null;
  const no = withLock_(() => {
    if (input.requestId) request = takeRequest_(me, input.requestId, 'move');
    const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
    data.items = ids.map((id) => {
      const a = findAsset_(id);
      if (!can(a.buildingId, a.room)) throw userError_('ครุภัณฑ์นี้อยู่นอกห้องที่ท่านรับผิดชอบ');
      if (a.status === SOLD || (a.buildingId === building.id && a.room === room)) throw userError_(a.code + ' ย้ายไปห้องนี้ไม่ได้');
      return { id: a.id, code: a.code, name: a.name, from: (names[a.buildingId] || '-') + ' / ' + (a.room || '-') };
    });
    const made = addDoc_(me, 'move', { subject: 'ขอเคลื่อนย้ายครุภัณฑ์ ' + ids.length + ' รายการไป ' + building.name + ' ห้อง ' + room, buildingId: building.id, data: data }).no;
    linkRequest_(me, request, made);
    return made;
  });
  mailRequester_(request, 'รับเรื่องแล้ว', '');
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

function moveAll_(d, me, data) {
  read_('assets').filter((a) => data.items.some((x) => x.id === a.id) && a.status !== SOLD).forEach((a) => {
    const from = data.items.find((x) => x.id === a.id).from;
    update_('assets', Object.assign(a, { buildingId: data.to.buildingId, room: data.to.room }));
    log_(a.id, me.email, 'ย้าย', from.replace(' / ', ' ห้อง ') + ' → ' + data.to.building + ' ห้อง ' + data.to.room + ' (' + d.no + ' ' + data.purpose + ')');
  });
}
