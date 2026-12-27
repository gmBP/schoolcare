// ฐานข้อมูลใน Google Sheets: หนึ่งตารางต่อหนึ่งแท็บ ลำดับคอลัมน์ตามรายการด้านล่าง

const DOMAIN_NAME = 'bp-school.ac.th';
const TZ = 'Asia/Bangkok';

const TABLES = {
  staff: ['เจ้าหน้าที่', [['email', 'อีเมล'], ['name', 'ชื่อ-สกุล'], ['position', 'ตำแหน่ง'], ['role', 'ระดับ'], ['area', 'สายงาน']]],
  duties: ['ผู้รับผิดชอบ', [['id', 'รหัส'], ['fy', 'ปีงบประมาณ'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'], ['basis', 'รับผิดชอบตาม'], ['unit', 'กลุ่ม'], ['email', 'อีเมล']]],
  buildings: ['อาคาร', [['id', 'รหัสอาคาร'], ['name', 'ชื่ออาคาร'], ['type', 'ประเภท'], ['plan', 'แบบรูปรายการ'], ['floors', 'จำนวนชั้น'],
    ['area', 'พื้นที่ใช้สอย (ตร.ม.)'], ['width', 'กว้าง (ม.)'], ['length', 'ยาว (ม.)'], ['fy', 'ปีงบที่ได้รับ'], ['built', 'ปีที่สร้างเสร็จ'],
    ['budget', 'งบก่อสร้าง'], ['source', 'แหล่งเงิน'], ['use', 'การใช้ประโยชน์'], ['treasuryNo', 'ทะเบียนราชพัสดุ'],
    ['structure', 'โครงสร้างและวัสดุ'], ['systems', 'ระบบประกอบอาคาร'], ['note', 'หมายเหตุ']]],
  rooms: ['ห้อง', [['id', 'รหัส'], ['buildingId', 'รหัสอาคาร'], ['floor', 'ชั้น'], ['number', 'เลขห้อง'], ['name', 'ชื่อห้อง'], ['unit', 'หน่วยงานที่ใช้'], ['kind', 'ประเภทห้อง']]],
  types: ['ชนิดครุภัณฑ์', [['code', 'รหัส'], ['group', 'หมวด'], ['name', 'ชื่อชนิด'], ['unit', 'หน่วย'], ['minLife', 'อายุต่ำสุด'], ['maxLife', 'อายุสูงสุด']]],
  assets: ['ครุภัณฑ์', [['id', 'รหัสระบบ'], ['code', 'เลขครุภัณฑ์'], ['oldCode', 'เลขเดิม'], ['typeCode', 'รหัสชนิด'], ['name', 'ชื่อครุภัณฑ์'],
    ['fy', 'ปีงบประมาณ'], ['seq', 'ลำดับ'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'], ['unit', 'หน่วยนับ'], ['status', 'สภาพ'],
    ['price', 'ราคา'], ['acquired', 'วันที่ได้มา'], ['life', 'อายุใช้งาน (ปี)'], ['department', 'หน่วยงาน'], ['keeper', 'ผู้ใช้'], ['note', 'หมายเหตุ']]],
  repairs: ['แจ้งซ่อม', [['no', 'เลขที่'], ['createdAt', 'วันที่แจ้ง'], ['updatedAt', 'แก้ไขล่าสุด'], ['kind', 'ชนิด'], ['status', 'สถานะ'],
    ['email', 'อีเมล'], ['name', 'ชื่อ-สกุล'], ['position', 'ตำแหน่ง'], ['department', 'สังกัด'], ['phone', 'เบอร์ติดต่อ'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'],
    ['category', 'หมวดหรือชื่อของ'], ['items', 'รายการที่แจ้ง'], ['detail', 'อาการ'], ['urgency', 'ความเร่งด่วน'], ['files', 'รูปถ่าย'], ['method', 'วิธีดำเนินการ'],
    ['estimate', 'ประมาณการ'], ['opinion', 'รายละเอียดที่เสนอ'], ['steps', 'ลำดับลงนาม'], ['printedAt', 'พิมพ์บันทึกเมื่อ'], ['workNote', 'บันทึกการซ่อม'], ['cost', 'ค่าใช้จ่ายจริง'], ['doneAt', 'ซ่อมเสร็จเมื่อ'],
    ['doneBy', 'ผู้ดำเนินการ'], ['afterFiles', 'รูปหลังซ่อม'], ['reportNo', 'เลขที่รายงานผล'], ['reportAt', 'วันที่รายงานผล'], ['reportSteps', 'ลำดับลงนามรายงาน'], ['assignee', 'ช่างที่มอบหมาย'], ['finding', 'ผลตรวจช่าง']]],
  credits: ['ขอเครดิต', [['no', 'เลขที่'], ['createdAt', 'วันที่ออก'], ['updatedAt', 'แก้ไขล่าสุด'], ['kind', 'ชนิด'], ['status', 'สถานะ'], ['supplier', 'ผู้ให้เครดิต'], ['requester', 'ผู้ขอ'],
    ['repairs', 'งานแจ้งซ่อม'], ['items', 'รายการสินค้า'], ['total', 'รวมเงิน'], ['steps', 'ลำดับลงนาม'], ['printedAt', 'พิมพ์เมื่อ'], ['receivedAt', 'รับของเมื่อ'], ['paidAt', 'ชำระเมื่อ'], ['note', 'เหตุผลยกเลิก']]],
  techs: ['ช่าง', [['name', 'ชื่อช่าง']]],
  signers: ['ผู้ลงนาม', [['kind', 'ชนิด'], ['order', 'ลำดับ'], ['role', 'ขั้น'], ['name', 'ชื่อ-สกุล'], ['title', 'ตำแหน่ง']]],
  history: ['ประวัติ', [['at', 'เวลา'], ['ref', 'อ้างอิง'], ['who', 'ผู้ทำรายการ'], ['action', 'รายการ'], ['detail', 'รายละเอียด']]],
};

/** รันครั้งเดียวจากหน้าแก้ไข Apps Script: สร้างชีต แท็บ โฟลเดอร์ และรหัสลับ รันซ้ำได้ ข้อมูลเดิมไม่หาย */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) props.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  let book;
  if (props.getProperty('SHEET_ID')) {
    book = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  } else {
    book = SpreadsheetApp.create('ฐานข้อมูล School Care');
    props.setProperty('SHEET_ID', book.getId());
  }
  Object.keys(TABLES).forEach((key) => addSheet_(book, key));
  if (!read_('staff').length) append_('staff', { email: Session.getEffectiveUser().getEmail().toLowerCase(), name: 'ผู้ดูแลระบบ', role: ROLE.HEAD, area: AREA.ALL });
  if (!props.getProperty('FOLDER_ID')) props.setProperty('FOLDER_ID', DriveApp.createFolder('ไฟล์ School Care').getId());
  console.log('ฐานข้อมูล: ' + book.getUrl());
}

function addSheet_(book, key) {
  const [name, columns] = TABLES[key];
  let sheet = book.getSheetByName(name);
  if (sheet) {
    // ระบบรุ่นใหม่มีคอลัมน์เพิ่มต่อท้าย เติมหัวคอลัมน์ให้เมื่อรัน setup ซ้ำ โดยไม่แตะข้อมูลเดิม
    const header = sheet.getRange(1, 1, 1, columns.length).getDisplayValues()[0];
    const have = header.filter(String).length;
    if (have < columns.length && header.slice(0, have).join('|') === columns.slice(0, have).map((c) => c[1]).join('|')) {
      const added = columns.slice(have).map((c) => c[1]);
      sheet.getRange(1, have + 1, 1, added.length).setNumberFormat('@').setValues([added]).setFontWeight('bold');
    }
    return;
  }
  sheet = book.insertSheet(name);
  sheet.getRange(1, 1, 1, columns.length).setNumberFormat('@').setValues([columns.map((c) => c[1])]).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

function sheet_(key) {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw userError_('ยังไม่ได้ตั้งค่าระบบ ให้เจ้าของระบบรันฟังก์ชัน setup ก่อน');
  const [name, columns] = TABLES[key];
  const sheet = SpreadsheetApp.openById(id).getSheetByName(name);
  if (!sheet) throw userError_('ไม่พบชีต "' + name + '"');
  const actual = sheet.getRange(1, 1, 1, columns.length).getDisplayValues()[0];
  // ถ้ามีคนสลับหรือลบคอลัมน์ ให้หยุดทันที ดีกว่าเขียนข้อมูลผิดช่อง
  if (actual.join('|') !== columns.map((c) => c[1]).join('|')) throw userError_('หัวคอลัมน์ในชีต "' + name + '" ถูกเปลี่ยน กรุณาแก้กลับ');
  return sheet;
}

/** อ่านเป็น object ตามชื่อคอลัมน์ row = เลขแถวในชีต */
function read_(key) {
  const sheet = sheet_(key);
  const columns = TABLES[key][1];
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  return sheet.getRange(2, 1, count, columns.length).getDisplayValues().map((cells, i) => {
    const o = { row: i + 2 };
    columns.forEach((c, j) => { o[c[0]] = cells[j].trim(); });
    return o;
  }).filter((o) => o[columns[0][0]]);
}

// '@' กัน Sheets แปลงวันที่และเลข ส่วนช่องว่างนำหน้ากันข้อความที่ขึ้นต้นด้วย = กลายเป็นสูตร (ตัดออกตอนอ่าน)
function cells_(key, o) {
  return TABLES[key][1].map((c) => {
    const v = o[c[0]] === undefined || o[c[0]] === null ? '' : String(o[c[0]]);
    return /^[=+\-@]/.test(v) ? ' ' + v : v;
  });
}

function writeRows_(key, rowNumber, list) {
  if (!list.length) return;
  const sheet = sheet_(key);
  const last = rowNumber + list.length - 1;
  if (last > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), last - sheet.getMaxRows());
  sheet.getRange(rowNumber, 1, list.length, TABLES[key][1].length).setNumberFormat('@').setValues(list.map((o) => cells_(key, o)));
}

const append_ = (key, o) => writeRows_(key, sheet_(key).getLastRow() + 1, [o]);
const appendAll_ = (key, list) => writeRows_(key, sheet_(key).getLastRow() + 1, list);
const update_ = (key, o) => writeRows_(key, o.row, [o]);
const deleteRow_ = (key, row) => sheet_(key).deleteRow(row);

function log_(ref, who, action, detail) { append_('history', { at: now_(), ref: ref, who: who, action: action, detail: detail || '' }); }

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw userError_('มีผู้ใช้งานพร้อมกันหลายคน กรุณาลองอีกครั้ง');
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

/** ปีงบประมาณ พ.ศ. เริ่ม 1 ต.ค. */
function fiscalYear_(date) {
  const [y, m] = String(date || now_()).split('-').map(Number);
  return y + 543 + (m >= 10 ? 1 : 0);
}
