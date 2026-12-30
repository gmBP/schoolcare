// ทะเบียนครุภัณฑ์
// เลขครุภัณฑ์ บ.พ.<รหัสชนิด>_<ลำดับ>/<ปีงบ 2 หลัก>/<ห้อง>
// ของชนิดเดียวกันนับลำดับต่อกันในปีงบประมาณเดียวกัน ย้ายห้องแล้วเลขไม่เปลี่ยน

const GOOD = 'ปกติ';
const ASSET_STATUS = [GOOD, 'ชำรุด', 'เสื่อมสภาพ', 'ไม่พบ', 'รอจำหน่าย', 'จำหน่ายแล้ว'];
const PAGE_SIZE = 50;
const MAX_RECEIVE = 200;

const assetCode_ = (typeCode, seq, fy, room) => 'บ.พ.' + typeCode + '_' + seq + '/' + (fy ? String(fy).slice(-2) : '00') + '/' + room;

function findAsset_(id) {
  const a = read_('assets').find((x) => x.id === String(id || ''));
  if (!a) throw userError_('ไม่พบครุภัณฑ์');
  return a;
}

/** มูลค่าสุทธิโดยประมาณ: เส้นตรง คิดรายเดือน คงเหลือ 1 บาท (วิธีคิดรอเจ้าหน้าที่พัสดุยืนยัน) */
function netValue_(a) {
  const price = Number(a.price);
  const life = Number(a.life);
  if (!price || !life || !/^\d{4}-\d{2}-\d{2}$/.test(a.acquired)) return '';
  const [y, m] = a.acquired.split('-').map(Number);
  const [ny, nm] = now_().split('-').map(Number);
  const months = Math.min(Math.max((ny - y) * 12 + nm - m, 0), life * 12);
  return Math.max(price - price * months / (life * 12), 1).toFixed(2); // ตรงกับค่าเสื่อมในแบบ พ.8-1
}

/** ผู้รับผิดชอบเห็นเฉพาะอาคารหรือห้องที่ได้รับมอบหมายในปีงบนี้ ตำแหน่งอื่นเห็นทั้งหมด */
function scope_(me) {
  if (me.role !== ROLE.KEEPER) return () => true;
  const fy = String(fiscalYear_());
  const mine = read_('duties').filter((d) => d.email === me.email && d.fy === fy);
  return (buildingId, room) => mine.some((d) => d.buildingId === buildingId && (!d.room || d.room === room));
}

/** input = { q, buildingId, room, typeCode, status, page } */
function findAssets_(token, input) {
  const can = scope_(requireStaff_(token));
  const f = input || {};
  const q = String(f.q || '').trim().toLowerCase();
  const names = q ? read_('rooms').reduce((o, r) => { o[r.buildingId + '/' + r.number] = r.name; return o; }, {}) : {};
  const list = read_('assets').filter((a) => can(a.buildingId, a.room) && (!f.buildingId || a.buildingId === f.buildingId) && (!f.room || a.room === f.room)
    && (!f.typeCode || a.typeCode === f.typeCode) && (!f.status || a.status === f.status)
    && (!q || [a.code, a.oldCode, a.name, a.machineNo, a.room, names[a.buildingId + '/' + a.room]].join(' ').toLowerCase().indexOf(q) >= 0));
  // เลขครุภัณฑ์อาจลงท้ายด้วยห้องเดิม ค้นด้วยเลขห้องจึงให้ของที่อยู่ในห้องนั้นจริงขึ้นก่อน
  if (q) list.sort((a, b) => (b.room.toLowerCase() === q) - (a.room.toLowerCase() === q));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(Number(f.page) || 1, 1), pages);
  return { total: list.length, page: page, pages: pages, items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(clean_) };
}

function getAsset_(token, id) {
  const can = scope_(requireStaff_(token));
  const a = findAsset_(id);
  if (!can(a.buildingId, a.room)) throw userError_('ครุภัณฑ์นี้อยู่นอกห้องที่ท่านรับผิดชอบ');
  return {
    asset: Object.assign(clean_(a), { net: netValue_(a) }),
    history: read_('history').filter((h) => h.ref === a.id).map(clean_).reverse(),
  };
}

function details_(input) {
  return {
    name: text_(input.name, 'ชื่อครุภัณฑ์', 200, true), unit: text_(input.unit, 'หน่วยนับ', 30), price: number_(input.price, 'ราคา'),
    acquired: text_(input.acquired, 'วันที่ได้มา', 10), life: number_(input.life, 'อายุใช้งาน'), department: text_(input.department, 'หน่วยงาน', 100),
    keeper: text_(input.keeper, 'ผู้ใช้', 100), note: text_(input.note, 'หมายเหตุ', 1000),
    brand: text_(input.brand, 'ยี่ห้อ/รุ่น', 100), spec: text_(input.spec, 'ลักษณะ', 200), machineNo: text_(input.machineNo, 'รหัสเครื่อง', 30), seller: text_(input.seller, 'ผู้ขาย', 150),
    sellerAddress: text_(input.sellerAddress, 'ที่อยู่ผู้ขาย', 200), sellerPhone: text_(input.sellerPhone, 'โทรผู้ขาย', 30), budget: text_(input.budget, 'ประเภทงบประมาณ', 100),
    method: text_(input.method, 'วิธีการที่ได้มา', 100), docNo: text_(input.docNo, 'เลขที่เอกสาร', 100),
  };
}

/** รับครุภัณฑ์ใหม่หลายชิ้นในครั้งเดียว ออกเลขต่อจากเลขล่าสุดของชนิดและปีงบเดียวกัน */
function receiveAssets_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  return withLock_(() => addAssets_(me, input));
}

/** ออกเลขและลงทะเบียน ต้องเรียกภายใน withLock_ */
function addAssets_(me, input) {
  const type = read_('types').find((t) => t.code === input.typeCode);
  if (!type) throw userError_('กรุณาเลือกชนิดครุภัณฑ์');
  const building = findBuilding_(input.buildingId);
  const room = findRoom_(building.id, input.room).number;
  const fy = number_(input.fy, 'ปีงบประมาณ');
  if (!/^25\d\d$/.test(fy)) throw userError_('ปีงบประมาณต้องเป็น พ.ศ. 4 หลัก');
  const count = Number(number_(input.count, 'จำนวน'));
  if (!(count >= 1 && count <= MAX_RECEIVE) || count % 1) throw userError_('จำนวนต้องเป็น 1 ถึง ' + MAX_RECEIVE);
  const base = details_(Object.assign({}, input, { name: input.name || type.name, unit: input.unit || type.unit }));
  const all = read_('assets');
  let seq = all.filter((a) => a.typeCode === type.code && a.fy === fy).reduce((m, a) => Math.max(m, Number(a.seq) || 0), 0);
  const added = [];
  for (let i = 0; i < count; i++) {
    seq += 1;
    added.push(Object.assign({ id: Utilities.getUuid().slice(0, 12), code: assetCode_(type.code, seq, fy, room), typeCode: type.code, fy: fy, seq: String(seq), buildingId: building.id, room: room, status: GOOD }, base));
  }
  appendAll_('assets', added);
  const at = now_();
  appendAll_('history', added.map((a) => ({ at: at, ref: a.id, who: me.email, action: 'รับครุภัณฑ์', detail: a.code })));
  return added.map((a) => ({ id: a.id, code: a.code }));
}

function saveAsset_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  withLock_(() => {
    const old = findAsset_(input.id);
    const next = Object.assign({}, old, details_(input), { status: oneOf_(input.status, ASSET_STATUS, 'สภาพ') });
    const changed = Object.keys(details_({ name: '-' })).concat('status').filter((k) => next[k] !== old[k]);
    if (!changed.length) return;
    update_('assets', next);
    const labels = TABLES.assets[1].reduce((o, c) => { o[c[0]] = c[1]; return o; }, {});
    log_(old.id, me.email, 'แก้ข้อมูล', changed.map((k) => labels[k] + (k === 'status' ? ' ' + old[k] + ' → ' + next[k] : '')).join(', '));
  });
  return getAsset_(token, input.id);
}

/** ย้ายห้อง เลขครุภัณฑ์คงเดิม และลงประวัติการย้าย */
function moveAsset_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  withLock_(() => {
    const a = findAsset_(input.id);
    const building = findBuilding_(input.buildingId);
    const room = findRoom_(building.id, input.room).number;
    if (a.buildingId === building.id && a.room === room) throw userError_('ครุภัณฑ์อยู่ห้องนี้อยู่แล้ว');
    const reason = text_(input.reason, 'เหตุผลการย้าย', 300, true);
    const from = (a.buildingId ? findBuilding_(a.buildingId).name : '-') + ' ห้อง ' + (a.room || '-');
    update_('assets', Object.assign(a, { buildingId: building.id, room: room }));
    log_(a.id, me.email, 'ย้าย', from + ' → ' + building.name + ' ห้อง ' + room + ' (' + reason + ')');
  });
  return getAsset_(token, input.id);
}
