// รายงานสถิติ แบบ พ.8-1 พ.9 ทะเบียนย้าย ค่าเสื่อม และการนำเข้าประวัติซ่อมเดิม

const MAX_IMPORT = 1000;

/** งานซ่อมที่แจ้งในช่วงวันที่ พร้อมค่าใช้จ่ายแยกประเภท */
function getStats_(token, from, to) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูรายงาน');
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!day.test(from) || !day.test(to) || from > to) throw userError_('ช่วงวันที่ไม่ถูกต้อง');
  const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
  const types = read_('types').reduce((o, t) => { o[t.code] = t.name; return o; }, {});
  const assets = read_('assets').reduce((o, a) => { o[a.id] = types[a.typeCode] || a.name; return o; }, {});
  const list = read_('repairs').filter((r) => { const d = r.createdAt.slice(0, 10); return d >= from && d <= to && r.status !== REPAIR.CANCELLED; });
  const done = list.filter((r) => r.status === REPAIR.DONE);
  const days = done.map((r) => (Date.parse(r.doneAt) - Date.parse(r.createdAt.slice(0, 10))) / 86400000);
  const groups = {};
  done.forEach((r) => json_(r.items, []).forEach((x) => { const k = r.kind === 'asset' ? assets[x.id] || x.name : r.category; groups[k] = (groups[k] || 0) + (Number(x.cost) || 0); }));
  const checks = read_('checks').filter((c) => c.date >= from && c.date <= to);
  return {
    from: from, to: to, total: list.length, done: done.length, days: days.length ? Math.round(days.reduce((s, d) => s + d, 0) / days.length * 10) / 10 : '', cost: done.reduce((s, r) => s + (Number(r.cost) || 0), 0),
    checks: checks.length, checkCost: checks.reduce((s, c) => s + (Number(c.cost) || 0), 0),
    groups: Object.keys(groups).map((k) => ({ name: k, cost: groups[k] })).filter((g) => g.cost).sort((a, b) => b.cost - a.cost).slice(0, 12),
    rows: list.map((r) => ({ no: r.no, date: r.createdAt.slice(0, 10), kind: KIND[r.kind].label, place: (names[r.buildingId] || '') + (r.room ? ' ห้อง ' + r.room : ''), detail: r.detail, urgency: r.urgency, status: r.status, doneAt: r.doneAt, doneBy: r.doneBy, cost: r.cost, reportNo: r.reportNo })),
  };
}

/** ค่าเสื่อมเส้นตรงตามปีงบประมาณ คงเหลือ 1 บาท (วิธีคิดรอเจ้าหน้าที่พัสดุยืนยัน) */
function depreciation_(a) {
  const price = Number(a.price);
  const life = Number(a.life);
  if (!price || !life || !/^\d{4}-\d{2}-\d{2}$/.test(a.acquired)) return [];
  const [y, m] = a.acquired.split('-').map(Number);
  const left = (total) => Math.max(price - price * Math.min(total, life * 12) / (life * 12), 1);
  const out = [];
  const thisFy = fiscalYear_();
  // ปีงบแรกนับจากเดือนที่ได้มาถึงกันยายน
  let months = 0;
  for (let fy = fiscalYear_(a.acquired); fy < thisFy && out.length < 60; fy++) {
    const before = left(months);
    months += months === 0 ? (m >= 10 ? 21 - m + 1 : 9 - m + 1) : 12;
    const after = left(months);
    if (before === after) break;
    out.push({ fy: fy, year: before - after, total: price - after, net: after });
  }
  return out.map((x) => ({ fy: String(x.fy), year: x.year.toFixed(2), total: x.total.toFixed(2), net: x.net.toFixed(2) }));
}

/** ข้อมูลแบบ พ.8-1 พ.9 และทะเบียนย้าย ของครุภัณฑ์หนึ่งตัว หรือ พ.8-1 ทั้งชนิด */
function getAssetForms_(token, input) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH) throw userError_('ไม่มีสิทธิ์ดูทะเบียนคุม');
  const can = scope_(me);
  const types = read_('types').reduce((o, t) => { o[t.code] = t; return o; }, {});
  const list = read_('assets').filter((a) => can(a.buildingId, a.room) && (input.id ? a.id === String(input.id) : a.typeCode === String(input.typeCode) && (!input.fy || a.fy === String(input.fy)))).slice(0, 100);
  if (!list.length) throw userError_('ไม่พบครุภัณฑ์');
  const one = input.id ? list[0] : null;
  return {
    assets: list.map((a) => Object.assign(clean_(a), { group: (types[a.typeCode] || {}).group || '', rows: depreciation_(a) })),
    repairs: one ? repairLog_(one.id) : [],
    moves: one ? read_('history').filter((h) => h.ref === one.id && (h.action === 'ย้าย' || h.action === 'รับครุภัณฑ์')).map(clean_) : [],
  };
}

/** ประวัติซ่อมและบำรุงของครุภัณฑ์ รวมประวัติเดิมที่นำเข้า */
function repairLog_(id) {
  const out = read_('oldRepairs').filter((o) => o.assetId === id).map((o) => ({ date: o.date, detail: o.detail, by: o.doneBy, cost: o.cost, no: o.docNo }));
  read_('repairs').filter((r) => r.status === REPAIR.DONE).forEach((r) => json_(r.items, []).filter((x) => x.id === id).forEach((x) => out.push({ date: r.doneAt, detail: x.action, by: r.doneBy, cost: x.cost, no: r.no })));
  read_('checks').filter((c) => c.assetId === id).forEach((c) => out.push({ date: c.date, detail: 'บำรุงรักษาตามรอบ' + (c.note ? ' ' + c.note : ''), by: c.doneBy, cost: c.cost, no: c.docNo }));
  return out.sort((a, b) => a.date.localeCompare(b.date)).map((x) => Object.assign(x, { fy: x.date ? String(fiscalYear_(x.date)) : '' }));
}

function getDepreciation_(token, year) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูรายงาน');
  const fy = String(year);
  const missing = { count: 0 };
  const rows = read_('assets').filter(inUse_).map((a) => {
    const all = depreciation_(a);
    if (!all.length) { if (!a.price || !a.life || !a.acquired) missing.count += 1; return null; }
    const row = all.find((x) => x.fy === fy);
    return row ? { code: a.code, name: a.name, acquired: a.acquired, price: a.price, life: a.life, year: row.year, total: row.total, net: row.net } : null;
  }).filter(Boolean);
  return { fy: fy, rows: rows, missing: missing.count };
}

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

/** รับ 2025-02-03, 3/2/2568, 3/2/68 และ 3 ก.พ. 68 คืนแบบ ค.ศ. หรือค่าว่าง */
function oldDate_(value) {
  const s = String(value || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let parts = m ? [m[3], m[2], m[1]] : null;
  m = !parts && s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) parts = [m[1], m[2], m[3]];
  m = !parts && s.match(/^(\d{1,2})\s*([ก-๙.]+)\s*(\d{2,4})/);
  if (m) { const i = THAI_MONTHS.findIndex((x) => m[2].replace(/\./g, '').indexOf(x.replace(/\./g, '')) === 0); if (i >= 0) parts = [m[1], i + 1, m[3]]; }
  if (!parts) return '';
  let y = Number(parts[2]);
  if (y < 100) y += 2500;
  if (y > 2400) y -= 543;
  const d = new Date(Date.UTC(y, Number(parts[1]) - 1, Number(parts[0])));
  return d.getUTCDate() === Number(parts[0]) && y > 1950 && y < 2200 ? iso_(d) : '';
}

/** rows = [เลขครุภัณฑ์หรือชื่ออาคาร, วันที่, รายการ, ผู้ดำเนินการ, จำนวนเงิน, เลขที่เอกสาร] check = ดูผลก่อน ยังไม่บันทึก */
function importOldRepairs_(token, rows, check) {
  const me = requireStaff_(token);
  if (!canEdit_(me, AREA.ASSET) && !canEdit_(me, AREA.BUILDING)) throw userError_('เฉพาะหัวหน้างานหรือเจ้าหน้าที่');
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length || list.length > MAX_IMPORT) throw userError_('นำเข้าได้ครั้งละ 1 ถึง ' + MAX_IMPORT + ' แถว');
  return withLock_(() => {
    const byCode = {};
    read_('assets').forEach((a) => { if (a.oldCode) byCode[a.oldCode] = a; });
    read_('assets').forEach((a) => { if (a.code) byCode[a.code] = a; });
    const buildings = read_('buildings');
    const key = (o) => [o.assetId, o.buildingId, o.date, o.detail].join('|');
    const seen = read_('oldRepairs').reduce((o, x) => { o[key(x)] = true; return o; }, {});
    const out = [];
    const skipped = [];
    let same = 0;
    list.forEach((cells, i) => {
      const c = (Array.isArray(cells) ? cells : []).map((x) => String(x === null || x === undefined ? '' : x).trim());
      const asset = byCode[c[0]];
      const building = !asset && buildings.find((b) => b.name === c[0] || b.id === c[0]);
      const date = oldDate_(c[1]);
      const cost = String(c[4] || '').replace(/[,\s]|บาท/g, '');
      const why = !asset && !building ? 'ไม่พบเลขครุภัณฑ์หรืออาคาร' : !date ? 'อ่านวันที่ไม่ได้' : !c[2] ? 'ไม่มีรายการซ่อม' : cost && !/^\d+(\.\d+)?$/.test(cost) ? 'จำนวนเงินไม่ใช่ตัวเลข' : '';
      if (why) { skipped.push({ line: i + 1, text: c.slice(0, 3).join(' | ').slice(0, 120), why: why }); return; }
      const row = { id: Utilities.getUuid().slice(0, 8), assetId: asset ? asset.id : '', buildingId: asset ? asset.buildingId : building.id, date: date, detail: c[2].slice(0, 300), doneBy: String(c[3] || '').slice(0, 150), cost: cost, docNo: String(c[5] || '').slice(0, 60), by: me.email };
      if (seen[key(row)]) { same += 1; return; }
      seen[key(row)] = true;
      out.push(row);
    });
    if (!check) {
      appendAll_('oldRepairs', out);
      if (out.length) log_('ประวัติซ่อมเดิม', me.email, 'นำเข้าประวัติซ่อมเดิม', out.length + ' รายการ');
    }
    return { saved: !check, count: out.length, same: same, skipped: skipped.length, problems: skipped.slice(0, 50) };
  });
}
