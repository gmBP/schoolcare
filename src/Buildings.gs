// ทะเบียนอาคารและห้อง

const STRUCTURE = ['ฐานราก', 'เสาและคาน', 'พื้น', 'ผนัง', 'โครงหลังคา', 'วัสดุมุง', 'ฝ้าเพดาน', 'บันได'];
const SYSTEMS = ['ไฟฟ้า', 'ประปาและสุขาภิบาล', 'ป้องกันอัคคีภัย', 'ปรับอากาศ', 'เครือข่ายและกล้อง', 'สายล่อฟ้า'];

function findBuilding_(id) {
  const b = read_('buildings').find((x) => x.id === String(id || ''));
  if (!b) throw userError_('ไม่พบอาคาร');
  return b;
}

function findRoom_(buildingId, number) {
  const r = read_('rooms').find((x) => x.buildingId === buildingId && x.number === String(number));
  if (!r) throw userError_('ไม่พบห้อง ' + number + ' ในอาคารนี้');
  return r;
}

const nextBuildingId_ = (list) => 'BD-' + String(list.reduce((m, b) => Math.max(m, Number(b.id.slice(3)) || 0), 0) + 1).padStart(2, '0');

/** เก็บเป็น JSON เฉพาะหัวข้อที่กำหนด */
function pick_(input, keys) {
  const out = {};
  keys.forEach((k) => { const v = text_(input && input[k], k, 200); if (v) out[k] = v; });
  return JSON.stringify(out);
}

function saveBuilding_(token, input) {
  const me = requireEdit_(token, AREA.BUILDING);
  withLock_(() => {
    const list = read_('buildings');
    const old = input.id ? findBuilding_(input.id) : null;
    const name = text_(input.name, 'ชื่ออาคาร', 100, true);
    if (list.some((b) => b.name === name && (!old || b.id !== old.id))) throw userError_('มีอาคารชื่อนี้แล้ว');
    const next = { id: old ? old.id : nextBuildingId_(list), name: name, files: old ? old.files : '' };
    ['type', 'plan', 'source', 'use', 'treasuryNo'].forEach((k) => { next[k] = text_(input[k], k, 200); });
    next.note = text_(input.note, 'หมายเหตุ', 1000);
    ['floors', 'area', 'width', 'length', 'fy', 'built', 'budget'].forEach((k) => { next[k] = number_(input[k], 'ช่องตัวเลข'); });
    next.structure = pick_(input.structure, STRUCTURE);
    next.systems = pick_(input.systems, SYSTEMS);
    if (old) update_('buildings', Object.assign(next, { row: old.row })); else append_('buildings', next);
    log_(next.id, me.email, old ? 'แก้ข้อมูลอาคาร' : 'เพิ่มอาคาร', name);
  });
  return staffLoad_(token);
}

function saveRoom_(token, input) {
  const me = requireEdit_(token, AREA.BUILDING);
  withLock_(() => {
    const building = findBuilding_(input.buildingId);
    const rooms = read_('rooms');
    const old = input.id ? rooms.find((r) => r.id === input.id) : null;
    if (input.id && !old) throw userError_('ไม่พบห้อง');
    const number = old ? old.number : text_(input.number, 'เลขห้อง', 30, true); // เลขห้องใช้อ้างอิงจากครุภัณฑ์ จึงไม่ให้เปลี่ยน
    if (!old && rooms.some((r) => r.buildingId === building.id && r.number === number)) throw userError_('มีเลขห้องนี้ในอาคารแล้ว');
    const next = { id: old ? old.id : Utilities.getUuid().slice(0, 8), buildingId: old ? old.buildingId : building.id, number: number };
    ['floor', 'name', 'unit', 'kind'].forEach((k) => { next[k] = text_(input[k], k, 100); });
    if (old) update_('rooms', Object.assign(next, { row: old.row })); else append_('rooms', next);
    log_(next.buildingId + '/' + number, me.email, old ? 'แก้ข้อมูลห้อง' : 'เพิ่มห้อง', next.name);
  });
  return staffLoad_(token);
}
