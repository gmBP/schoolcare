// ตรวจสอบพัสดุประจำปี (รายห้อง) ตรวจสภาพอาคารรายภาคเรียน คำของบ และแฟ้มอาคาร

const SURVEY_RESULTS = ['ปกติ', 'ชำรุด', 'เสื่อมสภาพ', 'ไม่พบ'];
const INSPECT_ITEMS = [
  ['โครงสร้างและส่วนประกอบ', 'ฐานราก / การทรุดตัว'], ['', 'เสา คาน พื้น (รอยร้าว)'], ['', 'หลังคาและรางน้ำ'], ['', 'ฝ้าเพดาน'], ['', 'ผนัง ประตู หน้าต่าง'], ['', 'บันได ราวกันตก'],
  ['ระบบประกอบอาคาร', 'ระบบไฟฟ้า'], ['', 'ประปาและสุขาภิบาล'], ['', 'ถังดับเพลิงและสัญญาณเตือนภัย'], ['', 'ทางหนีไฟและป้าย'], ['', 'สายล่อฟ้า'],
].map((x) => ({ group: x[0], name: x[1] }));
const INSPECT_RESULTS = ['ปกติ', 'ควรซ่อม', 'อันตราย'];
const NEED_USES = ['ปรับปรุง/ซ่อมแซม', 'สร้างใหม่'];
const BUILDING_SIDES = ['ด้านหน้า', 'ด้านหลัง', 'ด้านซ้าย', 'ด้านขวา'];

// ---------- ตรวจพัสดุประจำปี ----------

const inUse_ = (a) => a.status !== 'จำหน่ายแล้ว';
const canSurvey_ = (me, buildingId, room) => canEdit_(me, AREA.ASSET) || (me.role === ROLE.KEEPER && scope_(me)(buildingId, room));

/** ความคืบหน้ารายห้องของปีงบประมาณ */
function getSurvey_(token, year) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH) throw userError_('ไม่มีสิทธิ์ดูผลตรวจประจำปี');
  const can = scope_(me);
  const fy = /^25\d\d$/.test(String(year || '')) ? String(year) : String(fiscalYear_());
  const done = read_('surveys').filter((s) => s.fy === fy);
  const rooms = {};
  read_('assets').filter((a) => inUse_(a) && a.buildingId && a.room && can(a.buildingId, a.room)).forEach((a) => {
    const key = a.buildingId + '|' + a.room;
    (rooms[key] || (rooms[key] = { buildingId: a.buildingId, room: a.room, total: 0, ids: {} })).total += 1;
    rooms[key].ids[a.id] = true;
  });
  // ห้องที่ส่งแล้วแต่ของถูกจำหน่ายหรือย้ายออกจนหมด ยังต้องเห็น
  done.filter((s) => can(s.buildingId, s.room)).forEach((s) => { const key = s.buildingId + '|' + s.room; if (!rooms[key]) rooms[key] = { buildingId: s.buildingId, room: s.room, total: 0, ids: {} }; });
  const sums = SURVEY_RESULTS.map(() => 0);
  const list = Object.keys(rooms).map((key) => {
    const r = rooms[key];
    const s = done.find((x) => x.buildingId === r.buildingId && x.room === r.room);
    const results = s ? json_(s.results, {}) : {};
    Object.keys(results).forEach((id) => { sums[results[id]] += 1; });
    const checked = Object.keys(results).length;
    return { buildingId: r.buildingId, room: r.room, total: s && s.submittedAt ? checked : r.total, checked: checked, submittedAt: s ? s.submittedAt : '', by: s ? s.by : '', extra: s ? json_(s.extra, []).length : 0 };
  });
  return { fy: fy, rooms: list, sums: sums, canEdit: canEdit_(me, AREA.ASSET) };
}

function getSurveyRoom_(token, buildingId, room) {
  const me = requireStaff_(token);
  if (!canSurvey_(me, String(buildingId), String(room))) throw userError_('ห้องนี้อยู่นอกความรับผิดชอบของท่าน');
  const fy = String(fiscalYear_());
  const s = read_('surveys').find((x) => x.fy === fy && x.buildingId === String(buildingId) && x.room === String(room));
  return { fy: fy, buildingId: String(buildingId), room: String(room), results: s ? json_(s.results, {}) : {}, extra: s ? json_(s.extra, []) : [], submittedAt: s ? s.submittedAt : '',
    assets: read_('assets').filter((a) => inUse_(a) && a.buildingId === String(buildingId) && a.room === String(room)).map((a) => ({ id: a.id, code: a.code, name: a.name, status: a.status })) };
}

/** results = { รหัสครุภัณฑ์: ลำดับผล } submit = ส่งผล ต้องตรวจครบ แล้วทะเบียนเปลี่ยนสภาพตาม */
function saveSurvey_(token, input) {
  const me = requireStaff_(token);
  const building = findBuilding_(input.buildingId);
  const room = findRoom_(building.id, input.room).number;
  if (!canSurvey_(me, building.id, room)) throw userError_('ห้องนี้อยู่นอกความรับผิดชอบของท่าน');
  const extra = (Array.isArray(input.extra) ? input.extra : []).map((x) => ({ code: text_(x.code, 'เลขครุภัณฑ์', 60), name: text_(x.name, 'ชื่อของที่พบ', 100, true), note: text_(x.note, 'หมายเหตุ', 150) }));
  if (extra.length > 30) throw userError_('ของที่พบนอกรายการได้ไม่เกิน 30 รายการ');
  withLock_(() => {
    const fy = String(fiscalYear_());
    const old = read_('surveys').find((x) => x.fy === fy && x.buildingId === building.id && x.room === room);
    if (old && old.submittedAt) throw userError_('ห้องนี้ส่งผลแล้ว ให้เจ้าหน้าที่พัสดุเปิดให้แก้ก่อน');
    const assets = read_('assets').filter((a) => inUse_(a) && a.buildingId === building.id && a.room === room);
    const results = {};
    assets.forEach((a) => { const v = Number((input.results || {})[a.id]); if (input.results && input.results[a.id] !== undefined && SURVEY_RESULTS[v]) results[a.id] = v; });
    const submit = input.submit === true;
    if (submit && assets.some((a) => results[a.id] === undefined)) throw userError_('ยังตรวจไม่ครบ เหลือ ' + assets.filter((a) => results[a.id] === undefined).length + ' รายการ');
    const row = { id: old ? old.id : Utilities.getUuid().slice(0, 8), fy: fy, buildingId: building.id, room: room, results: JSON.stringify(results), extra: JSON.stringify(extra), updatedAt: now_(), submittedAt: submit ? now_() : '', by: me.email };
    if (old) update_('surveys', Object.assign(row, { row: old.row })); else append_('surveys', row);
    if (!submit) return;
    log_(building.id + '/' + room, me.email, 'ส่งผลตรวจห้อง', 'ปีงบ ' + fy + ' ' + assets.length + ' รายการ');
    // ของที่รอจำหน่ายอยู่ในขั้นตอนเอกสาร ไม่เปลี่ยนสภาพ
    assets.filter((a) => a.status !== 'รอจำหน่าย' && a.status !== SURVEY_RESULTS[results[a.id]]).forEach((a) => {
      const status = SURVEY_RESULTS[results[a.id]];
      log_(a.id, me.email, 'ตรวจประจำปี ' + fy, 'สภาพ ' + a.status + ' → ' + status);
      update_('assets', Object.assign(a, { status: status }));
    });
  });
  return getSurvey_(token);
}

function reopenSurvey_(token, buildingId, room) {
  const me = requireEdit_(token, AREA.ASSET);
  withLock_(() => {
    const s = read_('surveys').find((x) => x.fy === String(fiscalYear_()) && x.buildingId === String(buildingId) && x.room === String(room));
    if (!s || !s.submittedAt) throw userError_('ห้องนี้ยังไม่ได้ส่งผล');
    update_('surveys', Object.assign(s, { submittedAt: '' }));
    log_(s.buildingId + '/' + s.room, me.email, 'เปิดให้แก้ผลตรวจ', 'ปีงบ ' + s.fy);
  });
  return getSurvey_(token);
}

/** ข้อมูลแบบ พ.11 ของห้องที่ส่งผลแล้ว เลือกห้องเดียวหรือทั้งอาคาร */
function getSurveyForms_(token, input) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH) throw userError_('ไม่มีสิทธิ์ดูผลตรวจประจำปี');
  const can = scope_(me);
  const fy = /^25\d\d$/.test(String(input.fy)) ? String(input.fy) : String(fiscalYear_());
  const assets = read_('assets').reduce((o, a) => { o[a.id] = a; return o; }, {});
  const duties = read_('duties').filter((d) => d.fy === fy);
  const people = read_('staff');
  return read_('surveys').filter((s) => s.fy === fy && s.submittedAt && (!input.buildingId || s.buildingId === input.buildingId) && (!input.room || s.room === input.room) && can(s.buildingId, s.room)).slice(0, 60).map((s) => {
    const results = json_(s.results, {});
    const own = duties.find((d) => d.buildingId === s.buildingId && d.room === s.room) || duties.find((d) => d.buildingId === s.buildingId && !d.room) || { email: s.by, unit: '' };
    const keeper = people.find((p) => p.email.toLowerCase() === own.email);
    return { fy: fy, buildingId: s.buildingId, room: s.room, date: s.submittedAt.slice(0, 10), keeper: keeper ? keeper.name : '', unit: own.unit, extra: json_(s.extra, []),
      items: Object.keys(results).map((id) => { const a = assets[id] || {}; return { code: a.code || '', name: a.name || '', unit: a.unit || '', result: SURVEY_RESULTS[results[id]] }; }) };
  });
}

// ---------- ตรวจสภาพอาคาร ----------

const canInspect_ = (me, buildingId) => canEdit_(me, AREA.BUILDING) || (me.role === ROLE.KEEPER && read_('duties').some((d) => d.email === me.email && d.fy === String(fiscalYear_()) && d.buildingId === buildingId));
const inspectionView_ = (i) => Object.assign(clean_(i), { results: json_(i.results, []), files: json_(i.files, []) });

/** ภาคเรียนที่ 1 = พ.ค. ถึง ต.ค. ที่เหลือเป็นภาคเรียนที่ 2 */
function term_(day) {
  const [y, m] = String(day || now_()).split('-').map(Number);
  return { term: m >= 5 && m <= 10 ? '1' : '2', year: String(y + (m >= 5 ? 543 : 542)) };
}

function saveInspection_(token, input) {
  const me = requireStaff_(token);
  const building = findBuilding_(input.buildingId);
  if (!canInspect_(me, building.id)) throw userError_('ตรวจได้เฉพาะเจ้าหน้าที่อาคารสถานที่หรือผู้รับผิดชอบอาคารนี้');
  const sent = Array.isArray(input.results) ? input.results : [];
  const results = INSPECT_ITEMS.map((x, i) => {
    const v = sent[i] || {};
    const result = oneOf_(v.result, INSPECT_RESULTS, x.name);
    return { name: x.name, result: result, note: text_(v.note, 'รายละเอียด ' + x.name, 200, result !== INSPECT_RESULTS[0]) };
  });
  const row = { id: Utilities.getUuid().slice(0, 8), buildingId: building.id, term: oneOf_(input.term, ['1', '2'], 'ภาคเรียน'), year: number_(input.year, 'ปีการศึกษา'), date: dateBetween_(input.date, '2000-01-01', 'วันที่ตรวจ'), results: JSON.stringify(results), detail: text_(input.detail, 'สรุป', 600), by: me.email, repairNo: '' };
  if (!/^25\d\d$/.test(row.year)) throw userError_('ปีการศึกษาต้องเป็น พ.ศ. 4 หลัก');
  row.files = JSON.stringify(savePhotos_('ตรวจอาคาร-' + row.id, input.photos, MAX_DOC_PHOTOS));
  const danger = results.filter((x) => x.result === INSPECT_RESULTS[2]);
  withLock_(() => {
    append_('inspections', row);
    log_(building.id, me.email, 'ตรวจสภาพอาคาร', 'ภาคเรียนที่ ' + row.term + '/' + row.year + ' ' + results.filter((x) => x.result !== INSPECT_RESULTS[0]).length + ' จุดที่ต้องแก้');
    if (danger.length) log_(building.id, me.email, 'พบจุดอันตราย', building.name + ': ' + danger.map((x) => x.name + ' ' + x.note).join(', '));
  });
  if (danger.length) {
    const to = read_('staff').filter((s) => (s.role === ROLE.HEAD && inArea_(s, AREA.BUILDING)) || s.role === ROLE.EXEC).map((s) => s.email);
    if (to.length) mail_(to.join(','), 'พบจุดอันตราย ' + building.name, danger.map((x) => x.name + ': ' + x.note).join('\n') + '\n\nผู้ตรวจ ' + me.name);
  }
  return getBuildingFile_(token, building.id);
}

/** ออก อค.04.2 จากจุดที่ควรซ่อมหรืออันตราย ผู้ตรวจเป็นผู้แจ้ง */
function repairFromInspection_(token, id) {
  const me = requireStaff_(token);
  let r;
  let building;
  withLock_(() => {
    const i = read_('inspections').find((x) => x.id === String(id));
    if (!i) throw userError_('ไม่พบผลตรวจ');
    if (!canInspect_(me, i.buildingId)) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    if (i.repairNo) throw userError_('ออกบันทึกแจ้งซ่อม ' + i.repairNo + ' แล้ว');
    const bad = json_(i.results, []).filter((x) => x.result !== INSPECT_RESULTS[0]);
    if (!bad.length) throw userError_('ผลตรวจนี้ไม่มีจุดที่ต้องซ่อม');
    building = findBuilding_(i.buildingId);
    const items = bad.map((x) => ({ name: x.name, point: building.name, symptom: x.note }));
    const row = staffRow_(me.email);
    r = { kind: 'building', email: me.email, status: REPAIR.NEW, name: me.name, position: row.position || me.role, department: 'กลุ่มบริหารทั่วไป', phone: '', urgency: bad.some((x) => x.result === INSPECT_RESULTS[2]) ? URGENCY[1] : URGENCY[0],
      buildingId: building.id, room: '', category: CATEGORIES[CATEGORIES.length - 1], items: JSON.stringify(items), detail: items.map((x) => x.name + ' ' + x.symptom).join(', ') };
    addRepair_(r, items, [], read_('repairs'));
    update_('inspections', Object.assign(i, { repairNo: r.no }));
  });
  notify_(r, building.name);
  return Object.assign(staffLoad_(token), { created: r.no });
}

function saveBuildingPhoto_(token, id, side, photo) {
  const me = requireEdit_(token, AREA.BUILDING);
  oneOf_(side, BUILDING_SIDES, 'ด้านของอาคาร');
  const building = findBuilding_(id);
  const file = savePhotos_('อาคาร-' + building.id + '-' + side, [photo], 1)[0];
  withLock_(() => {
    const b = findBuilding_(id);
    const files = json_(b.files, {});
    if (files[side]) DriveApp.getFileById(files[side]).setTrashed(true);
    files[side] = file;
    update_('buildings', Object.assign(b, { files: JSON.stringify(files) }));
    log_(b.id, me.email, 'รูปอาคาร', side);
  });
  return getBuildingFile_(token, id);
}

// ---------- แฟ้มอาคารและสรุปทั้งโรงเรียน ----------

/** เหตุการณ์ของอาคารจากทุกโมดูล เรียงตามวันที่ */
function buildingEvents_(id) {
  const out = [];
  const add = (date, type, no, detail, by, cost) => out.push({ date: date, fy: date ? String(fiscalYear_(date)) : '', type: type, no: no, detail: detail, by: by, cost: cost });
  read_('repairs').filter((r) => r.buildingId === id && r.status === REPAIR.DONE).forEach((r) => add(r.doneAt, 'ซ่อม' + (r.kind === 'asset' ? 'ครุภัณฑ์' : 'อาคาร'), r.reportNo, json_(r.items, []).map((x) => x.action || x.name).join(', ') + (r.room ? ' ห้อง ' + r.room : ''), r.doneBy, r.cost));
  const docs = read_('docs');
  docs.filter((d) => d.kind === 'reno' && d.buildingId === id && (d.status === DOC.DONE || d.status === DOC.WORKING)).forEach((d) => { const w = json_(d.data, {}).work || {}; add(d.doneAt, 'ปรับปรุง', d.no, d.subject, w.contractor, w.amount); });
  const groups = {};
  read_('checks').filter((c) => c.buildingId === id).forEach((c) => {
    const key = c.docNo || c.date + c.typeCode + c.doneBy;
    const g = groups[key] || (groups[key] = { date: c.date, no: c.docNo, typeCode: c.typeCode, count: 0, by: c.doneBy, cost: 0 });
    g.count += 1; g.cost += Number(c.cost) || 0;
  });
  const types = read_('types').reduce((o, t) => { o[t.code] = t; return o; }, {});
  Object.keys(groups).forEach((k) => { const g = groups[k]; const t = types[g.typeCode] || { name: 'ครุภัณฑ์', unit: 'รายการ' }; add(g.date, 'บำรุงรักษา', g.no, 'บำรุงรักษา' + t.name + ' ' + g.count + ' ' + t.unit, g.by, g.cost ? String(g.cost) : ''); });
  read_('oldRepairs').filter((o) => o.buildingId === id && !o.assetId).forEach((o) => add(o.date, 'ประวัติเดิม', o.docNo, o.detail, o.doneBy, o.cost));
  const here = read_('assets').filter((a) => a.buildingId === id).reduce((o, a) => { o[a.id] = a; return o; }, {});
  docs.filter((d) => d.kind === 'dispose' && docAlive_(d)).forEach((d) => { const list = (json_(d.data, {}).items || []).filter((x) => here[x.id]); if (list.length) add(d.createdAt.slice(0, 10), 'ขอจำหน่าย', d.no, list.map((x) => x.name).join(', '), '', ''); });
  return out.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
}

function getBuildingFile_(token, id) {
  const me = requireStaff_(token);
  const b = findBuilding_(id);
  if (me.role === ROLE.TECH || (me.role === ROLE.KEEPER && !read_('duties').some((d) => d.email === me.email && d.buildingId === b.id && d.fy === String(fiscalYear_())))) throw userError_('อาคารนี้อยู่นอกความรับผิดชอบของท่าน');
  const can = scope_(me);
  return { id: b.id, photos: json_(b.files, {}), sides: BUILDING_SIDES, term: term_(), canInspect: canInspect_(me, b.id), inspections: read_('inspections').filter((i) => i.buildingId === b.id).sort((x, y) => y.date.localeCompare(x.date)).map(inspectionView_), events: buildingEvents_(b.id),
    assets: read_('assets').filter((a) => a.buildingId === b.id && inUse_(a) && can(a.buildingId, a.room)).map((a) => ({ code: a.code, name: a.name, room: a.room, fy: a.fy, status: a.status })) };
}

/** ผลตรวจล่าสุดของแต่ละอาคาร */
function latestInspections_() {
  return read_('inspections').reduce((o, i) => { if (!o[i.buildingId] || i.date >= o[i.buildingId].date) o[i.buildingId] = i; return o; }, {});
}

function getBuildingSummary_(token, year) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูสรุปทั้งโรงเรียน');
  const fy = /^25\d\d$/.test(String(year || '')) ? String(year) : String(fiscalYear_());
  const last = latestInspections_();
  return { fy: fy, rows: read_('buildings').map((b) => {
    const events = buildingEvents_(b.id).filter((e) => e.fy === fy);
    const bad = last[b.id] ? json_(last[b.id].results, []).filter((x) => x.result !== INSPECT_RESULTS[0]) : [];
    return { id: b.id, name: b.name, type: b.type, built: b.built || b.fy, inspected: !last[b.id] ? '' : bad.some((x) => x.result === INSPECT_RESULTS[2]) ? 'มีจุดอันตราย' : bad.length ? 'มีจุดควรซ่อม' : 'ปกติ',
      repairs: events.filter((e) => e.type.indexOf('ซ่อม') === 0).length, renos: events.filter((e) => e.type === 'ปรับปรุง').length, cost: events.reduce((s, e) => s + (Number(e.cost) || 0), 0) };
  }) };
}

// ---------- คำของบประมาณ ----------

const needView_ = (n) => Object.assign(clean_(n), { files: json_(n.files, []), afterFiles: json_(n.afterFiles, []) });

/** รายการทรุดโทรมที่ยังไม่มีคำขอ และคำขอที่บันทึกแล้ว */
function getNeeds_(token) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูคำของบประมาณ');
  const needs = read_('needs');
  const last = latestInspections_();
  const worn = [];
  Object.keys(last).forEach((id) => json_(last[id].results, []).filter((x) => x.result !== INSPECT_RESULTS[0]).forEach((x) => {
    const source = 'ผลตรวจ ภาคเรียน ' + last[id].term + '/' + last[id].year + ': ' + x.name;
    if (!needs.some((n) => n.buildingId === id && n.source === source)) worn.push({ buildingId: id, place: x.name, note: x.note, result: x.result, source: source });
  }));
  return { worn: worn, needs: needs.reverse().map(needView_), uses: NEED_USES, canEdit: canEdit_(me, AREA.BUILDING) };
}

function saveNeed_(token, input) {
  const me = requireEdit_(token, AREA.BUILDING);
  const building = findBuilding_(input.buildingId);
  const row = { id: Utilities.getUuid().slice(0, 8), createdAt: now_(), buildingId: building.id, place: text_(input.place, 'รายการ', 200, true), use: oneOf_(input.use, NEED_USES, 'ใช้สำหรับ'), budget: number_(input.budget, 'ประมาณการงบประมาณ'), detail: text_(input.detail, 'รายละเอียดงาน', 600), source: text_(input.source, 'ที่มา', 200), by: me.email };
  if (!row.budget) throw userError_('กรุณากรอกประมาณการงบประมาณ');
  row.files = JSON.stringify(savePhotos_('คำของบ-' + row.id, input.photos, 3));
  withLock_(() => { append_('needs', row); log_(building.id, me.email, 'บันทึกคำของบ', row.place + ' ' + row.budget + ' บาท'); });
  return getNeeds_(token);
}

function saveImprovement_(token, id, input) {
  const me = requireEdit_(token, AREA.BUILDING);
  const improved = text_(input.improved, 'รายละเอียดการปรับปรุง', 600, true);
  const stars = input.stars ? oneOf_(input.stars, ['1', '2', '3', '4', '5'], 'ดาว') : '';
  const files = savePhotos_('ผลปรับปรุง-' + id, input.photos, 3);
  withLock_(() => {
    const n = read_('needs').find((x) => x.id === String(id));
    if (!n) throw userError_('ไม่พบคำขอ');
    update_('needs', Object.assign(n, { improved: improved, stars: stars }, files.length ? { afterFiles: JSON.stringify(files) } : {}));
    log_(n.buildingId, me.email, 'ผลการปรับปรุง', n.place + ' ' + improved);
  });
  return getNeeds_(token);
}
