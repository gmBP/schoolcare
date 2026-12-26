// นำเข้าจากทะเบียนเดิม (DA_FILE) อ่านอย่างเดียว ไม่แก้ชีตเดิม
// ตั้ง Script Property OLD_SHEET_ID แล้วรัน checkImport เพื่อดูสรุปก่อน จากนั้นรัน runImport หนึ่งครั้ง
// ไม่นำเข้าเบอร์โทรและรหัสผ่านจากระบบเดิม

const OLD_TABS = { assets: 'nonPERMANANT-DA_FILE', types: 'DA_GROUP_CODE', rooms: 'ROOM_DEPART' };

function checkImport() { console.log(JSON.stringify(plan_().summary, null, 2)); }

function runImport() {
  withLock_(() => {
    if (read_('assets').length || read_('buildings').length) throw new Error('มีข้อมูลแล้ว นำเข้าซ้ำไม่ได้');
    const p = plan_();
    appendAll_('buildings', p.buildings);
    appendAll_('rooms', p.rooms);
    appendAll_('types', p.types);
    appendAll_('assets', p.assets);
    log_('-', Session.getEffectiveUser().getEmail(), 'นำเข้าทะเบียนเดิม', JSON.stringify(p.summary));
    console.log(JSON.stringify(p.summary, null, 2));
  });
}

/** แถวของแท็บเดิมเป็น object ตามชื่อหัวคอลัมน์ */
function oldRows_(book, name) {
  const sheet = book.getSheetByName(name);
  if (!sheet) throw new Error('ไม่พบแท็บ ' + name);
  const values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getDisplayValues();
  const head = values.shift().map((h) => h.trim());
  return values.map((r) => head.reduce((o, h, i) => { o[h] = String(r[i]).trim(); return o; }, {}));
}

function plan_() {
  const id = PropertiesService.getScriptProperties().getProperty('OLD_SHEET_ID');
  if (!id) throw new Error('ตั้ง Script Property OLD_SHEET_ID ก่อน');
  const book = SpreadsheetApp.openById(id);
  const buildings = [];
  const rooms = [];
  const buildingId = (name) => {
    if (!name) return '';
    let b = buildings.find((x) => x.name === name);
    if (!b) { b = { id: nextBuildingId_(buildings), name: name, structure: '{}', systems: '{}' }; buildings.push(b); }
    return b.id;
  };
  const addRoom = (r, unit, kind) => {
    const bid = buildingId(r.BUILDING);
    if (!bid || !r.ROOM_NUM || rooms.some((x) => x.buildingId === bid && x.number === r.ROOM_NUM)) return;
    rooms.push({ id: Utilities.getUuid().slice(0, 8), buildingId: bid, floor: r.FLOOR, number: r.ROOM_NUM, name: r.ROOM_NAME, unit: unit, kind: kind });
  };
  oldRows_(book, OLD_TABS.rooms).forEach((r) => addRoom(r, r.USER, r[Object.keys(r).find((k) => k.indexOf('ประเภท') === 0)] || ''));

  const types = [];
  oldRows_(book, OLD_TABS.types).forEach((t) => {
    if (!/^\d{2}-\d{3}$/.test(t.DA_CODE) || types.some((x) => x.code === t.DA_CODE)) return;
    types.push({ code: t.DA_CODE, group: t.DA_GROUP, name: t.DA_NAME, unit: t.UNIT, minLife: t.MIN_SERVICE_LIFE, maxLife: t.MAX_SERVICE_LIFE });
  });

  const summary = { assets: 0, noCode: 0, duplicateCode: 0, unknownYear: 0, unknownType: 0, noSeq: 0 };
  const seen = {};
  const assets = oldRows_(book, OLD_TABS.assets).filter((r) => r.DA_NAME).map((r) => {
    addRoom(r, r.DA_DEPART_69 || r.DA_DEPART, '');
    // ปีงบเดิมเป็น 2 หลัก 00 = ไม่ทราบ
    const yy = Number(r.FISCAL_YEAR);
    const fy = yy > 0 && yy < 100 ? String(2500 + yy) : yy > 2500 ? String(yy) : '';
    const code = r.DA_GEN_CODE;
    if (!fy) summary.unknownYear += 1;
    if (!code) summary.noCode += 1; else if (seen[code]) summary.duplicateCode += 1;
    seen[code] = true;
    if (!r.DA_No) summary.noSeq += 1;
    if (!types.some((t) => t.code === r.DA_CODE)) summary.unknownType += 1;
    summary.assets += 1;
    return {
      id: Utilities.getUuid().slice(0, 12), code: code, oldCode: r.DA_OLD_CODE, typeCode: r.DA_CODE, name: r.DA_NAME, fy: fy, seq: r.DA_No,
      buildingId: buildingId(r.BUILDING), room: r.ROOM_NUM, unit: r.UNIT, status: ASSET_STATUS.indexOf(r.STATUS_69) < 0 ? GOOD : r.STATUS_69,
      department: r.DA_DEPART_69 || r.DA_DEPART, keeper: r.USER_NAME,
      note: [r.NOTE, r['69_NOTE'], r.STATUS_69 && ASSET_STATUS.indexOf(r.STATUS_69) < 0 ? 'สถานะเดิม: ' + r.STATUS_69 : ''].filter(String).join(' · '),
    };
  });
  summary.buildings = buildings.length;
  summary.rooms = rooms.length;
  summary.types = types.length;
  return { summary: summary, buildings: buildings, rooms: rooms, types: types, assets: assets };
}
