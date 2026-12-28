// อค.03 ขอเครดิตสินค้า: รวมงานซ่อมที่อนุญาตแล้วและต้องซื้อวัสดุ เสนอลงนามบนกระดาษตามลำดับ แล้วติดตามจนชำระเงิน

const CREDIT = { NEW: 'รอเสนอ', SIGNING: 'รอลงนาม', APPROVED: 'อนุญาตแล้ว', RECEIVED: 'ได้รับของแล้ว', PAID: 'ชำระแล้ว', REJECTED: 'ไม่อนุญาต', CANCELLED: 'ยกเลิก' };
const CREDIT_STEPS = {
  building: ['หัวหน้างานอาคารสถานที่', 'รองผู้อำนวยการกลุ่มบริหารทั่วไป', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'],
  asset: ['หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'],
};

const creditDead_ = (c) => c.status === CREDIT.REJECTED || c.status === CREDIT.CANCELLED;
const creditOpen_ = (c) => c.status === CREDIT.NEW || c.status === CREDIT.SIGNING;
const creditView_ = (c) => Object.assign(clean_(c), { repairs: json_(c.repairs, []), items: json_(c.items, []), steps: json_(c.steps, []) });

const repairAllowed_ = (r) => [REPAIR.APPROVED, REPAIR.WORKING, REPAIR.DONE].indexOf(r.status) >= 0;

/** ลงรายการอะไหล่หรือเสนอซื้อแล้วออกใบได้เลย ไม่ต้องรอ อค.04 (ผอ. จะอนุญาต อค.03 ได้หลัง อค.04 เท่านั้น) */
function buyable_(r, credits) {
  const finding = json_(r.finding, {});
  const buys = r.method === METHODS[1] || finding.proposal === PROPOSALS[1] || ((finding.materials || []).length && finding.proposal !== PROPOSALS[3]);
  const gone = r.status === REPAIR.REJECTED || r.status === REPAIR.CANCELLED;
  return Boolean(buys) && !gone && !credits.some((c) => !creditDead_(c) && json_(c.repairs, []).indexOf(r.no) >= 0);
}

/** งานที่ผู้ใช้คนนี้นำไปออกใบขอเครดิตได้ พร้อมวัสดุจากผลตรวจ */
function buyableList_(me) {
  const credits = read_('credits');
  return read_('repairs').filter((r) => canEdit_(me, KIND[r.kind].area) && buyable_(r, credits)).map((r) => ({
    no: r.no, kind: r.kind, buildingId: r.buildingId, room: r.room, detail: r.detail, materials: json_(r.finding, {}).materials || [],
  }));
}

/** ชื่อและตำแหน่งใต้ลายเซ็น ใช้ชุดเดียวกับที่ตั้งไว้ในลำดับลงนามบันทึกแจ้งซ่อม */
function creditSteps_(kind) {
  const known = signers_('building').concat(signers_('asset'));
  return CREDIT_STEPS[kind].map((role) => {
    const s = known.find((x) => x.role === role) || {};
    return { role: role, name: s.name || '', title: s.title || role };
  });
}

/** ยอดรวม ว่างไว้ถ้าร้านยังไม่ได้ระบุราคาครบทุกรายการ */
function creditTotal_(items) {
  if (items.some((m) => m.price === '')) return '';
  return String(Math.round(items.reduce((sum, m) => sum + Number(m.qty) * Number(m.price), 0) * 100) / 100);
}

/** ราคาที่ร้านระบุ กรอกหรือแก้ได้จนกว่าจะชำระเงิน */
function priceCredit_(token, no, input) {
  return updateCredit_(token, no, (c) => {
    if (creditDead_(c) || c.status === CREDIT.PAID) throw userError_('ใบนี้ชำระแล้วหรือปิดแล้ว แก้ราคาไม่ได้');
    const items = json_(c.items, []);
    items.forEach((m, i) => { m.price = number_(input['price' + i], 'ราคาต่อหน่วย'); });
    c.items = JSON.stringify(items);
    c.total = creditTotal_(items);
    return ['ราคาจากร้าน', c.total ? c.total + ' บาท' : 'ยังไม่ครบทุกรายการ'];
  });
}

function saveCredit_(token, input) {
  const kind = oneOf_(input.kind, Object.keys(KIND), 'สายงาน');
  const me = requireEdit_(token, KIND[kind].area);
  const supplier = text_(input.supplier, 'ชื่อร้านหรือผู้ให้เครดิต', 150, true);
  const requester = text_(input.requester, 'ชื่อผู้ขอ', 100);
  const nos = Array.from(new Set((Array.isArray(input.repairs) ? input.repairs : []).map(String)));
  if (!nos.length || nos.length > 9) throw userError_('เลือกงานแจ้งซ่อม 1 ถึง 9 งาน');
  const items = (Array.isArray(input.items) ? input.items : []).filter((m) => String(m.name || '').trim()).map((m) => ({
    name: text_(m.name, 'รายการ', 150), qty: number_(m.qty, 'จำนวน'), unit: text_(m.unit, 'หน่วย', 30), price: number_(m.price, 'ราคาต่อหน่วย'),
  }));
  if (!items.length || items.length > 30) throw userError_('ระบุรายการสินค้า 1 ถึง 30 รายการ');
  if (items.some((m) => !(Number(m.qty) > 0))) throw userError_('ทุกรายการต้องมีจำนวน');
  const total = creditTotal_(items);

  let no;
  withLock_(() => {
    const credits = read_('credits');
    const repairs = read_('repairs');
    nos.forEach((n) => {
      const r = repairs.find((x) => x.no === n);
      if (!r || r.kind !== kind || !buyable_(r, credits)) throw userError_(n + ' ยังขอเครดิตไม่ได้ (ต้องมีรายการอะไหล่หรือเสนอซื้อ และยังไม่อยู่ในใบอื่น)');
    });
    no = nextNo_('อค.03', credits.map((c) => c.no));
    append_('credits', { no: no, createdAt: now_(), updatedAt: now_(), kind: kind, status: CREDIT.NEW, supplier: supplier, requester: requester,
      repairs: JSON.stringify(nos), items: JSON.stringify(items), total: total, steps: JSON.stringify(creditSteps_(kind)) });
    log_(no, me.email, 'ออกใบขอเครดิต', supplier + (total && ' ' + total + ' บาท'));
  });
  return Object.assign(staffLoad_(token), { created: no });
}

/** แก้ใบขอเครดิตใต้ล็อก change(c) คืนข้อความลงประวัติ */
function updateCredit_(token, no, change) {
  const me = requireStaff_(token);
  withLock_(() => {
    const c = read_('credits').find((x) => x.no === String(no));
    if (!c) throw userError_('ไม่พบใบขอเครดิต');
    if (!canEdit_(me, KIND[c.kind].area)) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    const entry = change(c, me);
    c.updatedAt = now_();
    update_('credits', c);
    log_(c.no, me.email, entry[0], entry[1]);
  });
  return staffLoad_(token);
}

function markCreditPrinted_(token, no) {
  return updateCredit_(token, no, (c) => {
    c.printedAt = now_();
    if (c.status === CREDIT.NEW) c.status = CREDIT.SIGNING;
    return ['พิมพ์ใบขอเครดิต', ''];
  });
}

function signCredit_(token, no, index, input) {
  return updateCredit_(token, no, (c, me) => {
    if (!creditOpen_(c)) throw userError_('ใบนี้ลงนามครบหรือปิดแล้ว');
    const steps = json_(c.steps, []);
    const next = steps.findIndex((s) => !s.result);
    if (next < 0 || next !== Number(index)) throw userError_('ลำดับเปลี่ยนไปแล้ว กรุณาเปิดรายการใหม่');
    const approve = input.result === 'yes';
    if (!approve && input.result !== 'no') throw userError_('กรุณาเลือกผลการลงนาม');
    const note = text_(input.note, 'ความเห็น', 300, !approve);
    if (approve && next === steps.length - 1) {
      const repairs = read_('repairs');
      const waiting = json_(c.repairs, []).filter((n) => !repairs.some((r) => r.no === n && repairAllowed_(r)));
      if (waiting.length) throw userError_('ผู้อำนวยการยังอนุญาตไม่ได้ เพราะ ' + waiting.join(', ') + ' ยังไม่ได้รับอนุญาตซ่อม (อค.04)');
    }
    Object.assign(steps[next], { result: input.result, note: note, date: dateBetween_(input.date, c.createdAt.slice(0, 10), 'วันที่ลงนาม'), by: me.email });
    c.steps = JSON.stringify(steps);
    c.status = !approve ? CREDIT.REJECTED : next === steps.length - 1 ? CREDIT.APPROVED : CREDIT.SIGNING;
    return [approve ? 'ลงนามแล้ว' : 'ไม่อนุญาต', steps[next].role];
  });
}

/** ยกเลิกผลขั้นล่าสุด (กดผิด) ได้จนกว่าจะบันทึกรับของ */
function undoCredit_(token, no) {
  return updateCredit_(token, no, (c) => {
    const steps = json_(c.steps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 0 || !(creditOpen_(c) || c.status === CREDIT.APPROVED || c.status === CREDIT.REJECTED)) throw userError_('ไม่มีขั้นให้ยกเลิก');
    // ถ้าเคยไม่อนุญาต งานอาจถูกใส่ในใบใหม่ไปแล้ว
    if (c.status === CREDIT.REJECTED && read_('credits').some((x) => x.no !== c.no && !creditDead_(x) && json_(x.repairs, []).some((n) => json_(c.repairs, []).indexOf(n) >= 0))) throw userError_('งานในใบนี้ถูกนำไปออกใบใหม่แล้ว');
    const role = steps[last].role;
    ['result', 'note', 'date', 'by'].forEach((k) => delete steps[last][k]);
    c.steps = JSON.stringify(steps);
    c.status = c.printedAt || last > 0 ? CREDIT.SIGNING : CREDIT.NEW;
    return ['ยกเลิกผลลงนาม', role];
  });
}

/** รับของ แล้วชำระเงิน ตามลำดับ */
function advanceCredit_(token, no, input) {
  return updateCredit_(token, no, (c) => {
    const date = dateBetween_(input.date, c.createdAt.slice(0, 10), 'วันที่');
    if (c.status === CREDIT.APPROVED && input.to === 'received') { c.status = CREDIT.RECEIVED; c.receivedAt = date; return ['รับของแล้ว', date]; }
    if (c.status === CREDIT.RECEIVED && input.to === 'paid' && creditTotal_(json_(c.items, [])) === '') throw userError_('กรอกราคาจากร้านให้ครบก่อนบันทึกชำระเงิน');
    if (c.status === CREDIT.RECEIVED && input.to === 'paid') { c.status = CREDIT.PAID; c.paidAt = date; return ['ชำระเงินแล้ว', date]; }
    throw userError_('สถานะเปลี่ยนไปแล้ว กรุณาเปิดรายการใหม่');
  });
}

function cancelCredit_(token, no, reason) {
  return updateCredit_(token, no, (c) => {
    if (!creditOpen_(c) && c.status !== CREDIT.APPROVED) throw userError_('รับของหรือปิดแล้ว ยกเลิกไม่ได้');
    const note = text_(reason, 'เหตุผล', 300, true);
    c.status = CREDIT.CANCELLED;
    c.note = note;
    return ['ยกเลิกใบขอเครดิต', note];
  });
}

/** ชื่อช่างที่เลือกได้: ผู้ใช้ระดับช่าง และช่างที่เพิ่มจากหน้างาน (ไม่ต้องมีอีเมล) */
function techNames_() {
  return Array.from(new Set(read_('staff').filter((x) => x.role === ROLE.TECH).map((x) => x.name).concat(read_('techs').map((x) => x.name))));
}

function removeTech_(token, name) {
  const me = requireStaff_(token);
  if (!canEdit_(me, AREA.BUILDING) && !canEdit_(me, AREA.ASSET)) throw userError_('เฉพาะหัวหน้างานหรือเจ้าหน้าที่');
  withLock_(() => {
    read_('techs').filter((x) => x.name === String(name)).map((x) => x.row).sort((a, b) => b - a).forEach((row) => deleteRow_('techs', row));
    log_('ช่าง', me.email, 'ลบชื่อช่าง', String(name));
  });
  return staffLoad_(token);
}
