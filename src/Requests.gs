// ยื่นเรื่อง อค. โดยผู้ได้รับสิทธิ์ของแต่ละกลุ่มสาระหรือกลุ่มงาน
// อค.04 ทุกคนแจ้งและเห็นได้ จึงไม่อยู่ในรายการนี้ เรื่องอื่นเห็นเฉพาะผู้ที่ตั้งไว้ และเห็นเฉพาะของกลุ่มตัวเอง
// คำขอยังไม่มีเลข อค. เจ้าหน้าที่ของสายงานตรวจและออกเอกสารจากคำขอ ผู้ยื่นติดตามต่อได้

const REQUEST = { NEW: 'รอรับเรื่อง', TAKEN: 'รับเรื่องแล้ว', RETURNED: 'ไม่รับเรื่อง', CANCELLED: 'ยกเลิก' };
// areas = สายงานที่รับเรื่อง และหัวหน้างานที่ตั้งสิทธิ์ได้
const REQUEST_KINDS = {
  reno: { label: 'อค.02 ขอปรับปรุงอาคาร', areas: ['อาคารสถานที่'] },
  credit: { label: 'อค.03 ขอเครดิตสินค้า', areas: ['อาคารสถานที่', 'พัสดุ'] },
  dispose: { label: 'อค.07 ขอจำหน่ายครุภัณฑ์', areas: ['พัสดุ'] },
  move: { label: 'ขอเคลื่อนย้ายครุภัณฑ์', areas: ['พัสดุ'] },
};
const MAX_GRANTS = 300;

const manageKind_ = (me, kind) => REQUEST_KINDS[kind].areas.some((a) => canManage_(me, a));
const manageKinds_ = (me) => Object.keys(REQUEST_KINDS).filter((k) => manageKind_(me, k));
const grantKinds_ = (g) => json_(g.kinds, []).filter((k) => Object.prototype.hasOwnProperty.call(REQUEST_KINDS, k));
const grantView_ = (g) => Object.assign(clean_(g), { kinds: grantKinds_(g) });
const grantsOf_ = (email) => read_('grants').filter((g) => g.email.toLowerCase() === email).map(grantView_).filter((g) => g.kinds.length);
const requestArea_ = (r) => (r.kind === 'credit' ? KIND[json_(r.data, {}).kind].area : REQUEST_KINDS[r.kind].areas[0]);

// ---------- ตั้งสิทธิ์ ----------

/** หนึ่งแถวต่อคนต่อกลุ่ม หัวหน้างานแก้ได้เฉพาะเรื่องในสายของตน เรื่องของสายอื่นคงเดิม */
function saveGrant_(token, input) {
  const me = requireStaff_(token);
  const mine = manageKinds_(me);
  if (!mine.length) throw userError_('เฉพาะหัวหน้างานที่ตั้งสิทธิ์ยื่นเรื่องได้');
  const email = checkEmail_(input.email);
  const name = text_(input.name, 'ชื่อ-สกุล', 100, true);
  const unit = text_(input.unit, 'กลุ่มสาระหรือกลุ่มงาน', 100, true);
  const wanted = (Array.isArray(input.kinds) ? input.kinds : []).map(String);
  withLock_(() => {
    const all = read_('grants');
    const old = all.find((g) => g.email.toLowerCase() === email && g.unit === unit);
    const had = old ? grantKinds_(old) : [];
    if (wanted.some((k) => mine.indexOf(k) < 0 && had.indexOf(k) < 0)) throw userError_('ให้สิทธิ์ได้เฉพาะเรื่องในสายงานของตน');
    const kinds = Object.keys(REQUEST_KINDS).filter((k) => (mine.indexOf(k) < 0 ? had : wanted).indexOf(k) >= 0);
    if (!kinds.length) throw userError_('กรุณาเลือกเรื่องที่ให้ยื่นได้อย่างน้อย 1 เรื่อง');
    if (!old && all.length >= MAX_GRANTS) throw userError_('ตั้งสิทธิ์ครบจำนวนแล้ว');
    const next = { email: email, unit: unit, name: name, kinds: JSON.stringify(kinds) };
    if (old) update_('grants', Object.assign(next, { id: old.id, row: old.row })); else append_('grants', Object.assign(next, { id: Utilities.getUuid().slice(0, 8) }));
    log_(email, me.email, old ? 'แก้สิทธิ์ยื่นเรื่อง' : 'ให้สิทธิ์ยื่นเรื่อง', unit + ' ' + kinds.map((k) => REQUEST_KINDS[k].label).join(', '));
  });
  return staffLoad_(token);
}

function removeGrant_(token, id) {
  const me = requireStaff_(token);
  const mine = manageKinds_(me);
  withLock_(() => {
    const g = read_('grants').find((x) => x.id === String(id));
    if (!g) throw userError_('ไม่พบรายการ');
    const left = grantKinds_(g).filter((k) => mine.indexOf(k) < 0);
    if (left.length === grantKinds_(g).length) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    if (left.length) update_('grants', Object.assign(g, { kinds: JSON.stringify(left) })); else deleteRow_('grants', g.row);
    log_(g.email, me.email, 'ยกเลิกสิทธิ์ยื่นเรื่อง', g.unit);
  });
  return staffLoad_(token);
}

// ---------- ผู้ยื่นเรื่อง ----------

/** สิทธิ์ของผู้ใช้ และเรื่องของกลุ่มตัวเองเฉพาะชนิดที่ได้รับสิทธิ์ ไม่ส่งเบอร์โทรและอีเมลของผู้อื่น */
function getRequests_(token) {
  const email = requireUser_(token);
  const grants = grantsOf_(email);
  if (!grants.length) return { grants: [], list: [] };
  const can = (unit, kind) => grants.some((g) => g.unit === unit && g.kinds.indexOf(kind) >= 0);
  const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
  const place = (id, room) => (names[id] || '') + (room ? ' ห้อง ' + room : '');
  const docs = read_('docs');
  const credits = read_('credits');
  const state = (no) => {
    const d = docs.find((x) => x.no === no) || credits.find((x) => x.no === no);
    const waiting = d && (docOpen_(d) ? json_(d.steps, []).find((s) => !s.result) : null);
    return d ? { status: d.status, waiting: waiting ? waiting.role : '', note: d.note } : {};
  };
  const requests = read_('requests');
  const list = requests.filter((r) => can(r.unit, r.kind)).map((r) => Object.assign({ id: r.id, createdAt: r.createdAt, kind: r.kind, unit: r.unit, status: r.status, name: r.name, subject: r.subject, place: place(r.buildingId, r.room), docNo: r.docNo, waiting: '', note: r.note, mine: r.email === email },
    r.docNo ? state(r.docNo) : {}));
  // อค.02 ที่เจ้าหน้าที่ออกให้กลุ่มนี้โดยตรง
  const linked = requests.map((r) => r.docNo);
  docs.filter((d) => d.kind === 'reno' && d.status !== DOC.DRAFT && linked.indexOf(d.no) < 0).forEach((d) => {
    const data = json_(d.data, {});
    if (can(data.group, 'reno')) list.push(Object.assign({ id: d.no, createdAt: d.createdAt, kind: 'reno', unit: data.group, name: data.requester, subject: d.subject, place: place(d.buildingId, ''), docNo: d.no, mine: false }, state(d.no)));
  });
  return { grants: grants.map((g) => ({ unit: g.unit, kinds: g.kinds })), labels: Object.keys(REQUEST_KINDS).reduce((o, k) => { o[k] = REQUEST_KINDS[k].label; return o; }, {}), list: list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 200) };
}

/** ครุภัณฑ์จากห้องเดียวกันที่ผู้ยื่นเลือก */
function requestAssets_(input, building, room, reason) {
  const sent = Array.isArray(input.items) ? input.items : [];
  if (!sent.length || sent.length > 30) throw userError_('เลือกครุภัณฑ์ 1 ถึง 30 รายการ');
  const inRoom = getRoomAssets_(building.id, room);
  const busy = busyAssets_();
  return sent.map((x) => {
    const a = inRoom.find((v) => v.id === String(x.id));
    if (!a) throw userError_('ไม่พบครุภัณฑ์ในห้องนี้');
    if (busy[a.id]) throw userError_(a.name + ' อยู่ระหว่างเอกสารจำหน่ายแล้ว');
    return { id: a.id, code: a.code, name: a.name, reason: text_(x.reason, 'สภาพหรือเหตุผล', 200, reason) };
  });
}

const REQUEST_SHAPES = {
  reno(input, r) {
    const add = lines_(input.add, 'รายการปรับปรุง');
    if (!add.length) throw userError_('กรุณาระบุรายการปรับปรุงอย่างน้อย 1 ข้อ');
    r.subject = text_(input.subject, 'เรื่องที่ขอปรับปรุง', 200, true);
    return { place: text_(input.place, 'สถานที่', 150, true), problem: text_(input.problem, 'พบว่า', 600, true), add: add, estimate: number_(input.estimate, 'ประมาณการ') };
  },
  credit(input, r) {
    const job = read_('repairs').find((x) => x.no === String(input.repairNo));
    if (!job || [REPAIR.REJECTED, REPAIR.CANCELLED].indexOf(job.status) >= 0) throw userError_('กรุณาเลือกงานแจ้งซ่อมที่ใช้วัสดุ');
    const items = (Array.isArray(input.items) ? input.items : []).filter((m) => String(m.name || '').trim()).map((m) => ({ name: text_(m.name, 'รายการ', 150), qty: number_(m.qty, 'จำนวน'), unit: text_(m.unit, 'หน่วย', 30) }));
    if (!items.length || items.length > 30 || items.some((m) => !(Number(m.qty) > 0))) throw userError_('ระบุรายการสินค้า 1 ถึง 30 รายการ พร้อมจำนวน');
    r.buildingId = job.buildingId;
    r.room = job.room;
    r.subject = 'ขอเครดิตสินค้า ' + items.length + ' รายการ สำหรับ ' + job.no;
    return { kind: job.kind, repairNo: job.no, supplier: text_(input.supplier, 'ร้าน', 150), items: items };
  },
  dispose(input, r, building) {
    const items = requestAssets_(input, building, r.room, true);
    r.subject = 'ขอจำหน่ายครุภัณฑ์ ' + items.length + ' รายการ';
    return { items: items };
  },
  move(input, r, building) {
    const to = findBuilding_(input.toBuildingId);
    const room = findRoom_(to.id, input.toRoom).number;
    if (to.id === building.id && room === r.room) throw userError_('ห้องใหม่ต้องต่างจากห้องเดิม');
    const items = requestAssets_(input, building, r.room, false);
    r.subject = 'ขอเคลื่อนย้ายครุภัณฑ์ ' + items.length + ' รายการไป ' + to.name + ' ห้อง ' + room;
    return { items: items, purpose: text_(input.purpose, 'เพื่อไปใช้ในงาน', 200, true), to: { buildingId: to.id, room: room } };
  },
};

function submitRequest_(token, input) {
  const email = requireUser_(token);
  const kind = oneOf_(input.kind, Object.keys(REQUEST_KINDS), 'เรื่องที่ยื่น');
  const unit = String(input.unit || '');
  const allowed = () => { if (!grantsOf_(email).some((g) => g.unit === unit && g.kinds.indexOf(kind) >= 0)) throw userError_('ท่านยังไม่ได้รับสิทธิ์ยื่นเรื่องนี้ ติดต่อหัวหน้างานของสายงาน'); };
  allowed();
  const r = { id: Utilities.getUuid().slice(0, 8), kind: kind, status: REQUEST.NEW, email: email, unit: unit,
    name: text_(input.name, 'ชื่อ-สกุล', 100, true), position: text_(input.position, 'ตำแหน่ง', 100, true), phone: text_(input.phone, 'เบอร์ติดต่อ', 20, true) };
  const building = kind === 'credit' ? null : findBuilding_(input.buildingId);
  if (building) {
    r.buildingId = building.id;
    r.room = kind === 'reno' ? '' : findRoom_(building.id, input.room).number;
  }
  r.data = JSON.stringify(REQUEST_SHAPES[kind](input, r, building));
  if (r.data.length > 40000) throw userError_('รายละเอียดยาวเกินไป'); // ช่องในชีตเก็บได้ 50,000 ตัวอักษร
  withLock_(() => {
    allowed();
    const today = now_().slice(0, 10);
    const todays = read_('requests').filter((x) => x.createdAt.slice(0, 10) === today);
    if (todays.filter((x) => x.email === email).length >= DAILY_PER_EMAIL || todays.length >= DAILY_ALL) throw userError_('วันนี้มีการยื่นเรื่องครบจำนวนแล้ว กรุณาติดต่อเจ้าหน้าที่');
    r.createdAt = r.updatedAt = now_();
    r.files = JSON.stringify(savePhotos_('คำขอ-' + r.id, input.photos, MAX_DOC_PHOTOS));
    append_('requests', r);
    log_(r.id, email, 'ยื่นเรื่อง', REQUEST_KINDS[kind].label + ' ' + r.subject);
  });
  const area = requestArea_(r);
  read_('staff').filter((s) => (s.role === ROLE.HEAD || s.role === ROLE.OFFICER) && s.area === area && wantsMail_(s.email, 'job'))
    .forEach((s) => mail_(s.email, 'มีเรื่องยื่นใหม่ ' + REQUEST_KINDS[kind].label, unit + ' โดย ' + r.name + '\n' + r.subject));
  return getRequests_(token);
}

/** ผู้ยื่นถอนเรื่องของตนได้จนกว่าเจ้าหน้าที่รับเรื่อง */
function cancelRequest_(token, id) {
  const email = requireUser_(token);
  withLock_(() => {
    const r = read_('requests').find((x) => x.id === String(id) && x.email === email);
    if (!r) throw userError_('ไม่พบเรื่องที่ยื่น');
    if (r.status !== REQUEST.NEW) throw userError_('เจ้าหน้าที่ดำเนินการแล้ว ยกเลิกไม่ได้');
    update_('requests', Object.assign(r, { status: REQUEST.CANCELLED, updatedAt: now_() }));
    log_(r.id, email, 'ถอนเรื่องที่ยื่น', '');
  });
  return getRequests_(token);
}

// ---------- เจ้าหน้าที่รับเรื่อง ----------

/** เรื่องที่รอรับ เฉพาะสายที่ผู้ใช้คนนี้ออกเอกสารได้ */
function waitingRequests_(me) {
  return read_('requests').filter((r) => r.status === REQUEST.NEW && canEdit_(me, requestArea_(r))).map((r) => Object.assign(clean_(r), { data: json_(r.data, {}), files: json_(r.files, []) }));
}

function returnRequest_(token, id, reason) {
  const me = requireStaff_(token);
  let r;
  withLock_(() => {
    r = takeRequest_(me, id);
    update_('requests', Object.assign(r, { status: REQUEST.RETURNED, note: text_(reason, 'เหตุผล', 300, true), by: me.email, updatedAt: now_() }));
    log_(r.id, me.email, 'ไม่รับเรื่อง', r.note);
  });
  mailRequester_(r, 'เจ้าหน้าที่ไม่รับเรื่อง', 'เหตุผล: ' + r.note);
  return staffLoad_(token);
}

/** คำขอที่จะนำไปออกเอกสาร ต้องเรียกภายใน withLock_ */
function takeRequest_(me, id, kind) {
  const r = read_('requests').find((x) => x.id === String(id));
  if (!r || (kind && r.kind !== kind) || !canEdit_(me, requestArea_(r))) throw userError_('ไม่พบเรื่องที่ยื่น');
  if (r.status !== REQUEST.NEW) throw userError_('เรื่องนี้ดำเนินการไปแล้ว กรุณาเปิดรายการใหม่');
  return r;
}

/** ผูกเลขเอกสารกับคำขอ ต้องเรียกภายใน withLock_ */
function linkRequest_(me, r, no) {
  if (!r) return;
  update_('requests', Object.assign(r, { status: REQUEST.TAKEN, docNo: no, by: me.email, updatedAt: now_() }));
  log_(no, me.email, 'รับเรื่องจาก' + r.unit, r.name);
}

function mailRequester_(r, what, note) {
  if (!r) return;
  try {
    MailApp.sendEmail({ to: r.email, name: SENDER, subject: what + ' ' + (r.docNo || REQUEST_KINDS[r.kind].label), body: r.subject + (note ? '\n' + note : '') + '\n\nติดตามได้ที่เมนูยื่นเรื่องของ School Care' });
  } catch (e) { console.error(e.stack || e); }
}
const requestOf_ = (no) => read_('requests').find((r) => r.docNo === String(no));
