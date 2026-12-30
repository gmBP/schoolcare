// ข้อมูลเริ่มต้นของหน้าเจ้าหน้าที่ รายชื่อผู้ใช้ และผู้รับผิดชอบอาคารหรือห้อง

const BASIS = ['กลุ่มสาระ', 'กลุ่มงาน', 'ได้รับมอบหมาย'];

const clean_ = (o) => { const c = Object.assign({}, o); delete c.row; return c; };

function staffLoad_(token) {
  const me = requireStaff_(token);
  const mine = password_(me.email);
  const manager = me.owner || me.role === ROLE.HEAD;
  const can = scope_(me);
  const keeper = me.role === ROLE.KEEPER;
  const duties = read_('duties').filter((d) => !keeper || d.email === me.email);
  const counts = {};
  read_('assets').filter((a) => can(a.buildingId, a.room)).forEach((a) => {
    const c = counts[a.buildingId] || (counts[a.buildingId] = { total: 0, bad: 0 });
    c.total += 1;
    if (a.status !== GOOD) c.bad += 1;
  });
  return {
    me: Object.assign({ password: mine ? (mine.given ? 'given' : 'own') : 'none', editBuildings: canEdit_(me, AREA.BUILDING), editAssets: canEdit_(me, AREA.ASSET), manageDuties: canManage_(me, AREA.BUILDING), manageStaff: manager, manageSigners: { asset: canManage_(me, AREA.ASSET), building: canManage_(me, AREA.BUILDING) } }, me),
    fy: fiscalYear_(),
    buildings: read_('buildings').filter((b) => !keeper || duties.some((d) => d.buildingId === b.id && d.fy === String(fiscalYear_()))).map(clean_),
    rooms: read_('rooms').filter((r) => can(r.buildingId, r.number)).map(clean_),
    types: read_('types').map(clean_),
    counts: counts,
    staff: manager ? read_('staff').map((x) => Object.assign(clean_(x), me.owner ? { hasPassword: !!password_(x.email.toLowerCase()) } : {})) : null,
    duties: duties.map(clean_),
    people: read_('staff').map((x) => ({ email: x.email.toLowerCase(), name: x.name })),
    repairs: visibleRepairs_(me).reverse().slice(0, 300).map((r) => ({ no: r.no, kind: r.kind, status: r.status, createdAt: r.createdAt, urgency: r.urgency, buildingId: r.buildingId, room: r.room, detail: r.detail, name: r.name,
      waiting: (json_(r.steps, []).find((s) => !s.result) || { role: '' }).role,
      assignee: r.assignee, checked: !!r.finding, phone: r.phone, reportNo: r.reportNo, reportAt: r.reportAt, printedAt: r.printedAt, email: r.email === me.email ? r.email : '', reportWaiting: r.status === REPAIR.DONE ? (json_(r.reportSteps, []).find((s) => !s.result) || { role: '' }).role : '' })),
    techs: techNames_(),
    addedTechs: read_('techs').map((x) => x.name),
    credits: me.role === ROLE.TECH || me.role === ROLE.KEEPER ? [] : read_('credits').reverse().slice(0, 200).map(creditView_),
    buyable: canEdit_(me, AREA.BUILDING) || canEdit_(me, AREA.ASSET) ? buyableList_(me) : [],
    signers: { asset: signers_('asset'), building: signers_('building') },
    version: 3,
    requests: waitingRequests_(me),
    requestKinds: Object.keys(REQUEST_KINDS).map((k) => ({ key: k, label: REQUEST_KINDS[k].label, edit: manageKind_(me, k) })),
    grants: manageKinds_(me).length ? read_('grants').map(grantView_) : null,
    docs: visibleDocs_(me).reverse().slice(0, 300).map(docView_),
    queue: myQueue_(me),
    online: onlineSet_(),
    onlineKinds: Object.keys(ONLINE_KINDS).map((k) => ({ key: k, label: ONLINE_KINDS[k][0], edit: canManage_(me, ONLINE_KINDS[k][1]) })),
    hasSignature: !!pref_('sign:' + me.email),
    templates: templates_(),
    rounds: myRounds_(me),
    papers: me.role === ROLE.TECH || me.role === ROLE.KEEPER ? [] : read_('papers').map(clean_),
    lists: { roles: ROLES, areas: AREAS, basis: BASIS, statuses: ASSET_STATUS, methods: METHODS, causes: CAUSES, proposals: PROPOSALS, inspect: INSPECT_ITEMS, surveyResults: SURVEY_RESULTS, disposeWays: DISPOSE_WAYS, factOpinions: FACT_OPINIONS },
  };
}

// หัวหน้างานจัดการได้เฉพาะคนในสายของตน และให้สิทธิ์ผู้บริหารหรือทุกสายไม่ได้ (กันการเพิ่มสิทธิ์ตัวเอง)
function checkManage_(me, target) {
  if (me.owner) return;
  if (me.role !== ROLE.HEAD || target.role === ROLE.EXEC || target.area === AREA.ALL || !inArea_(me, target.area)) {
    throw userError_('หัวหน้างานจัดการได้เฉพาะผู้ใช้ในสายงานของตน');
  }
}

function saveStaff_(token, input) {
  const me = requireStaff_(token);
  const next = {
    email: checkEmail_(input.email), name: text_(input.name, 'ชื่อ-สกุล', 100, true), position: text_(input.position, 'ตำแหน่ง', 100),
    role: oneOf_(input.role, ROLES, 'ระดับ'), area: oneOf_(input.area, AREAS, 'สายงาน'),
  };
  withLock_(() => {
    const old = staffRow_(next.email);
    checkManage_(me, next);
    if (old) checkManage_(me, old);
    if (isOwner_(next.email) && !me.owner) throw userError_('แก้ข้อมูลผู้ดูแลระบบไม่ได้');
    if (old) update_('staff', Object.assign(next, { row: old.row })); else append_('staff', next);
    log_(next.email, me.email, old ? 'แก้สิทธิ์ผู้ใช้' : 'เพิ่มผู้ใช้', next.role + ' ' + next.area);
  });
  return staffLoad_(token);
}

function removeStaff_(token, value) {
  const me = requireStaff_(token);
  const email = String(value || '').toLowerCase();
  withLock_(() => {
    const old = staffRow_(email);
    if (!old) throw userError_('ไม่พบผู้ใช้');
    if (isOwner_(email)) throw userError_('ลบผู้ดูแลระบบไม่ได้');
    checkManage_(me, old);
    deleteRow_('staff', old.row);
    PropertiesService.getScriptProperties().deleteProperty('PASSWORD ' + email);
    log_(email, me.email, 'ลบผู้ใช้', old.role + ' ' + old.area);
  });
  return staffLoad_(token);
}

function saveDuty_(token, input) {
  const me = requireStaff_(token);
  if (!canManage_(me, AREA.BUILDING)) throw userError_('เฉพาะหัวหน้างานอาคารสถานที่ที่กำหนดผู้รับผิดชอบได้');
  withLock_(() => {
    const building = findBuilding_(input.buildingId);
    const room = text_(input.room, 'ห้อง', 30);
    if (room) findRoom_(building.id, room);
    const fy = number_(input.fy, 'ปีงบประมาณ');
    if (!/^25\d\d$/.test(fy)) throw userError_('ปีงบประมาณต้องเป็น พ.ศ. 4 หลัก');
    const email = checkStaffEmail_(input.email);
    const same = read_('duties').some((d) => d.fy === fy && d.buildingId === building.id && d.room === room && d.email === email);
    if (same) throw userError_('มอบหมายรายการนี้แล้ว');
    append_('duties', { id: Utilities.getUuid().slice(0, 8), fy: fy, buildingId: building.id, room: room, basis: oneOf_(input.basis, BASIS, 'รับผิดชอบตาม'), unit: text_(input.unit, 'กลุ่ม', 100), email: email });
    log_(building.id + (room ? '/' + room : ''), me.email, 'มอบหมายผู้รับผิดชอบ', email + ' ปีงบ ' + fy);
  });
  return staffLoad_(token);
}

function removeDuty_(token, id) {
  const me = requireStaff_(token);
  if (!canManage_(me, AREA.BUILDING)) throw userError_('เฉพาะหัวหน้างานอาคารสถานที่ที่กำหนดผู้รับผิดชอบได้');
  withLock_(() => {
    const d = read_('duties').find((x) => x.id === String(id));
    if (!d) throw userError_('ไม่พบรายการ');
    deleteRow_('duties', d.row);
    log_(d.buildingId + (d.room ? '/' + d.room : ''), me.email, 'ยกเลิกผู้รับผิดชอบ', d.email);
  });
  return staffLoad_(token);
}
