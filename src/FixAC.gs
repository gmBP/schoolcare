// แก้ข้อมูลเครื่องปรับอากาศที่นำเข้าแล้วให้ตรงกับ AC Care ตามแท็บ "แก้แอร์" ในไฟล์เดียวกับ OLD_SHEET_ID
// รัน checkAC เพื่อดูยอดก่อน (ไม่เขียนอะไร) แล้วรัน fixAC รันซ้ำได้ แถวที่แก้แล้วจะถูกข้าม
// จับคู่ด้วยเลขครุภัณฑ์ก่อน ถ้าเครื่องยังไม่มีเลขใช้รหัสเครื่องของ AC Care

const AC_TAB = 'แก้แอร์';
const AC_TYPE = '01-014';

function checkAC() { rows_ = {}; console.log(JSON.stringify(planAC_().summary, null, 2)); }

function fixAC() {
  withLock_(() => {
    const p = planAC_();
    if (p.summary.problems.length) throw new Error('ยังไม่ได้แก้อะไร พบปัญหา: ' + p.summary.problems.slice(0, 10).join(' | '));
    const who = Session.getEffectiveUser().getEmail();
    const at = now_();
    // เขียนเฉพาะแถวที่แก้ รวมแถวที่ติดกันเป็นชุดเดียว
    const sheet = sheet_('assets');
    const width = TABLES.assets[1].length;
    const list = p.updates.slice().sort((a, b) => a.row - b.row);
    for (let i = 0; i < list.length;) {
      let n = 1;
      while (i + n < list.length && list[i + n].row === list[i].row + n) n += 1;
      sheet.getRange(list[i].row, 1, n, width).setNumberFormat('@').setValues(list.slice(i, i + n).map((o) => cells_('assets', o)));
      i += n;
    }
    delete rows_.assets;
    appendAll_('rooms', p.rooms);
    appendAll_('assets', p.adds);
    appendAll_('history', p.logs.map((l) => ({ at: at, ref: l.ref, who: who, action: 'แก้ข้อมูลแอร์ตาม AC Care', detail: l.detail })));
    console.log('แก้เสร็จแล้ว\n' + JSON.stringify(p.summary, null, 2));
  });
}

function planAC_() {
  const id = PropertiesService.getScriptProperties().getProperty('OLD_SHEET_ID');
  if (!id) throw new Error('ตั้ง Script Property OLD_SHEET_ID ก่อน');
  const assets = read_('assets');
  const buildings = read_('buildings');
  const rooms = read_('rooms');
  const byCode = {};
  const byMachine = {};
  assets.forEach((a) => {
    if (a.code) byCode[a.code] = a;
    if (a.machineNo && a.typeCode === AC_TYPE) byMachine[a.machineNo] = a;
  });
  const newRooms = [];
  const updates = [];
  const adds = [];
  const logs = [];
  const summary = { assetsBefore: assets.length, renumber: 0, moved: 0, detailOnly: 0, retired: 0, added: 0, roomsAdded: 0, alreadyDone: 0, assetsAfter: 0, problems: [] };
  const problem = (text) => summary.problems.push(text);
  oldRows_(SpreadsheetApp.openById(id), AC_TAB).filter((r) => r['ทำอะไร']).forEach((r) => {
    const from = r['เลขในระบบ'];
    const to = r['เลขที่ถูกต้อง'];
    const machine = r['รหัสเครื่อง'];
    const b = buildings.find((x) => x.name === r['อาคาร']);
    if (!b) { problem('ไม่พบอาคาร ' + r['อาคาร'] + ' ของ ' + (to || machine)); return; }
    if (r['ทำอะไร'] === 'เพิ่มห้อง') {
      if (rooms.concat(newRooms).some((x) => x.buildingId === b.id && x.number === r['ห้อง'])) { summary.alreadyDone += 1; return; }
      const info = r['เหตุผล'].split('|');
      newRooms.push({ id: Utilities.getUuid().slice(0, 8), buildingId: b.id, floor: info[1] || '', number: r['ห้อง'], name: info[0], unit: r['หน่วยงาน'], kind: info[2] || '' });
      summary.roomsAdded += 1;
      return;
    }
    if (!rooms.concat(newRooms).some((x) => x.buildingId === b.id && x.number === r['ห้อง'])) { problem('ไม่พบห้อง ' + r['ห้อง'] + ' ของ ' + (to || machine)); return; }
    if (r['ทำอะไร'] === 'เพิ่ม') {
      if (byCode[to] || byMachine[machine]) { summary.alreadyDone += 1; return; }
      if (!to && !machine) { problem('แถวเพิ่มไม่มีทั้งเลขครุภัณฑ์และรหัสเครื่อง'); return; }
      const a = { id: Utilities.getUuid().slice(0, 12), code: to, typeCode: AC_TYPE, name: 'เครื่องปรับอากาศ', fy: r['ปีงบ'], seq: r['ลำดับ'], buildingId: b.id, room: r['ห้อง'], unit: 'เครื่อง',
        status: GOOD, price: r['ราคา'], department: r['หน่วยงาน'], keeper: r['ผู้ใช้'], note: r['เหตุผล'], brand: r['ยี่ห้อ'], spec: r['ขนาด'], machineNo: machine };
      if (to) byCode[to] = a;
      if (machine) byMachine[machine] = a;
      adds.push(a);
      logs.push({ ref: a.id, detail: 'เพิ่ม ' + (to || machine) + ' · ' + r['เหตุผล'] });
      summary.added += 1;
      return;
    }
    const a = byCode[from] || byCode[to] || byMachine[machine];
    if (!a) { problem('ไม่พบ ' + (from || machine)); return; }
    if (a.typeCode !== AC_TYPE) { problem(from + ' ไม่ใช่เครื่องปรับอากาศ'); return; }
    if (to && a.code !== to && byCode[to]) { problem(to + ' มีเครื่องอื่นใช้เลขนี้แล้ว'); return; }
    const next = Object.assign({}, a);
    if (r['ทำอะไร'] === 'ตัวเก่า') {
      if (a.note.indexOf(r['เหตุผล']) >= 0) { summary.alreadyDone += 1; return; }
      if (a.status !== 'จำหน่ายแล้ว') next.status = 'รอจำหน่าย';
      next.note = [a.note, r['เหตุผล']].filter(String).join(' · ');
      summary.retired += 1;
      logs.push({ ref: a.id, detail: a.status + ' → ' + next.status + ' · ' + r['เหตุผล'] });
    } else if (r['ทำอะไร'] === 'แก้') {
      Object.assign(next, { code: to, fy: r['ปีงบ'], seq: r['ลำดับ'], buildingId: b.id, room: r['ห้อง'] });
      // เติมเฉพาะช่องที่ยังว่าง ไม่ทับสิ่งที่เจ้าหน้าที่กรอกเอง
      [['brand', 'ยี่ห้อ'], ['spec', 'ขนาด'], ['machineNo', 'รหัสเครื่อง'], ['price', 'ราคา']].forEach((f) => { if (!next[f[0]]) next[f[0]] = r[f[1]]; });
      if (!Object.keys(next).some((k) => next[k] !== a[k])) { summary.alreadyDone += 1; return; }
      const renumber = a.code !== to;
      const moved = a.buildingId !== b.id || a.room !== r['ห้อง'];
      if (renumber) summary.renumber += 1;
      if (moved) summary.moved += 1;
      if (!renumber && !moved) summary.detailOnly += 1;
      logs.push({ ref: a.id, detail: [renumber ? 'เปลี่ยนเลข ' + (a.code || '-') + ' → ' + (to || '-') : '', moved ? 'ย้ายห้อง ' + a.room + ' → ' + r['ห้อง'] : ''].filter(String).join(' · ') || r['เหตุผล'] });
    } else { problem('ไม่รู้จักคำสั่ง ' + r['ทำอะไร']); return; }
    if (a.code) delete byCode[a.code];
    if (next.code) byCode[next.code] = next;
    if (next.machineNo) byMachine[next.machineNo] = next;
    updates.push(next);
  });
  summary.assetsAfter = assets.length + adds.length;
  return { summary: summary, updates: updates, adds: adds, rooms: newRooms, logs: logs };
}
