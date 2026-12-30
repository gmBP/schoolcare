// ฐานข้อมูลใน Google Sheets: หนึ่งตารางต่อหนึ่งแท็บ ลำดับคอลัมน์ตามรายการด้านล่าง

const DOMAIN_NAME = 'bp-school.ac.th';
const TZ = 'Asia/Bangkok';

const TABLES = {
  staff: ['เจ้าหน้าที่', [['email', 'อีเมล'], ['name', 'ชื่อ-สกุล'], ['position', 'ตำแหน่ง'], ['role', 'ระดับ'], ['area', 'สายงาน']]],
  duties: ['ผู้รับผิดชอบ', [['id', 'รหัส'], ['fy', 'ปีงบประมาณ'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'], ['basis', 'รับผิดชอบตาม'], ['unit', 'กลุ่ม'], ['email', 'อีเมล']]],
  buildings: ['อาคาร', [['id', 'รหัสอาคาร'], ['name', 'ชื่ออาคาร'], ['type', 'ประเภท'], ['plan', 'แบบรูปรายการ'], ['floors', 'จำนวนชั้น'],
    ['area', 'พื้นที่ใช้สอย (ตร.ม.)'], ['width', 'กว้าง (ม.)'], ['length', 'ยาว (ม.)'], ['fy', 'ปีงบที่ได้รับ'], ['built', 'ปีที่สร้างเสร็จ'],
    ['budget', 'งบก่อสร้าง'], ['source', 'แหล่งเงิน'], ['use', 'การใช้ประโยชน์'], ['treasuryNo', 'ทะเบียนราชพัสดุ'],
    ['structure', 'โครงสร้างและวัสดุ'], ['systems', 'ระบบประกอบอาคาร'], ['note', 'หมายเหตุ'], ['files', 'รูปอาคาร']]],
  rooms: ['ห้อง', [['id', 'รหัส'], ['buildingId', 'รหัสอาคาร'], ['floor', 'ชั้น'], ['number', 'เลขห้อง'], ['name', 'ชื่อห้อง'], ['unit', 'หน่วยงานที่ใช้'], ['kind', 'ประเภทห้อง']]],
  types: ['ชนิดครุภัณฑ์', [['code', 'รหัส'], ['group', 'หมวด'], ['name', 'ชื่อชนิด'], ['unit', 'หน่วย'], ['minLife', 'อายุต่ำสุด'], ['maxLife', 'อายุสูงสุด']]],
  assets: ['ครุภัณฑ์', [['id', 'รหัสระบบ'], ['code', 'เลขครุภัณฑ์'], ['oldCode', 'เลขเดิม'], ['typeCode', 'รหัสชนิด'], ['name', 'ชื่อครุภัณฑ์'],
    ['fy', 'ปีงบประมาณ'], ['seq', 'ลำดับ'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'], ['unit', 'หน่วยนับ'], ['status', 'สภาพ'],
    ['price', 'ราคา'], ['acquired', 'วันที่ได้มา'], ['life', 'อายุใช้งาน (ปี)'], ['department', 'หน่วยงาน'], ['keeper', 'ผู้ใช้'], ['note', 'หมายเหตุ'],
    ['brand', 'ยี่ห้อ/รุ่น'], ['spec', 'ลักษณะ/คุณสมบัติ'], ['machineNo', 'รหัสเครื่อง'], ['seller', 'ผู้ขาย'], ['sellerAddress', 'ที่อยู่ผู้ขาย'], ['sellerPhone', 'โทรผู้ขาย'],
    ['budget', 'ประเภทงบประมาณ'], ['method', 'วิธีการที่ได้มา'], ['docNo', 'เลขที่เอกสาร']]],
  repairs: ['แจ้งซ่อม', [['no', 'เลขที่'], ['createdAt', 'วันที่แจ้ง'], ['updatedAt', 'แก้ไขล่าสุด'], ['kind', 'ชนิด'], ['status', 'สถานะ'],
    ['email', 'อีเมล'], ['name', 'ชื่อ-สกุล'], ['position', 'ตำแหน่ง'], ['department', 'สังกัด'], ['phone', 'เบอร์ติดต่อ'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'],
    ['category', 'หมวดหรือชื่อของ'], ['items', 'รายการที่แจ้ง'], ['detail', 'อาการ'], ['urgency', 'ความเร่งด่วน'], ['files', 'รูปถ่าย'], ['method', 'วิธีดำเนินการ'],
    ['estimate', 'ประมาณการ'], ['opinion', 'รายละเอียดที่เสนอ'], ['steps', 'ลำดับลงนาม'], ['printedAt', 'พิมพ์บันทึกเมื่อ'], ['workNote', 'บันทึกการซ่อม'], ['cost', 'ค่าใช้จ่ายจริง'], ['doneAt', 'ซ่อมเสร็จเมื่อ'],
    ['doneBy', 'ผู้ดำเนินการ'], ['afterFiles', 'รูปหลังซ่อม'], ['reportNo', 'เลขที่รายงานผล'], ['reportAt', 'วันที่รายงานผล'], ['reportSteps', 'ลำดับลงนามรายงาน'], ['assignee', 'ช่างที่มอบหมาย'], ['finding', 'ผลตรวจช่าง']]],
  credits: ['ขอเครดิต', [['no', 'เลขที่'], ['createdAt', 'วันที่ออก'], ['updatedAt', 'แก้ไขล่าสุด'], ['kind', 'ชนิด'], ['status', 'สถานะ'], ['supplier', 'ผู้ให้เครดิต'], ['requester', 'ผู้ขอ'],
    ['repairs', 'งานแจ้งซ่อม'], ['items', 'รายการสินค้า'], ['total', 'รวมเงิน'], ['steps', 'ลำดับลงนาม'], ['printedAt', 'พิมพ์เมื่อ'], ['receivedAt', 'รับของเมื่อ'], ['paidAt', 'ชำระเมื่อ'], ['note', 'เหตุผลยกเลิก']]],
  techs: ['ช่าง', [['name', 'ชื่อช่าง']]],
  signers: ['ผู้ลงนาม', [['kind', 'ชนิด'], ['order', 'ลำดับ'], ['role', 'ขั้น'], ['name', 'ชื่อ-สกุล'], ['title', 'ตำแหน่ง'], ['email', 'อีเมล']]],
  docs: ['เอกสาร', [['no', 'เลขที่'], ['createdAt', 'วันที่ออก'], ['updatedAt', 'แก้ไขล่าสุด'], ['kind', 'ชนิด'], ['status', 'สถานะ'], ['subject', 'เรื่อง'], ['buildingId', 'รหัสอาคาร'],
    ['by', 'ผู้จัดทำ'], ['data', 'รายละเอียด'], ['files', 'รูปถ่าย'], ['afterFiles', 'รูปหลังดำเนินการ'], ['steps', 'ลำดับลงนาม'], ['printedAt', 'พิมพ์เมื่อ'], ['doneAt', 'เสร็จสิ้นเมื่อ'], ['note', 'เหตุผลยกเลิก']]],
  papers: ['แฟ้มเอกสาร', [['no', 'เลขที่'], ['printedAt', 'พิมพ์เมื่อ'], ['sign', 'ลายเซ็นบนกระดาษ'], ['cabinet', 'แฟ้ม/ตู้เก็บ'], ['date', 'วันที่เก็บ'], ['file', 'ไฟล์สแกน'], ['by', 'ผู้บันทึก']]],
  templates: ['รายการตรวจ', [['key', 'ชนิดหรือครุภัณฑ์'], ['months', 'รอบ (เดือน)'], ['form', 'แบบ'], ['items', 'รายการ']]],
  checks: ['บำรุงรักษา', [['id', 'รหัส'], ['createdAt', 'บันทึกเมื่อ'], ['date', 'วันที่ดำเนินการ'], ['assetId', 'รหัสครุภัณฑ์'], ['typeCode', 'รหัสชนิด'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'], ['form', 'แบบ'],
    ['items', 'ผลตรวจ'], ['extra', 'ค่าที่วัด'], ['summary', 'สรุปผล'], ['result', 'ผลการทำงาน'], ['note', 'หมายเหตุ'], ['doneBy', 'ผู้ดำเนินการ'], ['cost', 'ค่าใช้จ่าย'], ['files', 'รูปถ่าย'], ['docNo', 'เลขที่รายงาน'], ['by', 'ผู้บันทึก']]],
  rounds: ['มอบหมายบำรุงรักษา', [['assetId', 'รหัสครุภัณฑ์'], ['assignee', 'ช่าง'], ['due', 'วันที่นัด'], ['by', 'ผู้มอบหมาย']]],
  surveys: ['ตรวจพัสดุประจำปี', [['id', 'รหัส'], ['fy', 'ปีงบประมาณ'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'], ['results', 'ผลตรวจ'], ['extra', 'พบนอกรายการ'], ['updatedAt', 'แก้ไขล่าสุด'], ['submittedAt', 'ส่งเมื่อ'], ['by', 'ผู้ตรวจ']]],
  inspections: ['ตรวจอาคาร', [['id', 'รหัส'], ['buildingId', 'รหัสอาคาร'], ['term', 'ภาคเรียน'], ['year', 'ปีการศึกษา'], ['date', 'วันที่ตรวจ'], ['results', 'ผลตรวจ'], ['detail', 'สรุป'], ['files', 'รูปถ่าย'], ['by', 'ผู้ตรวจ'], ['repairNo', 'เลขที่แจ้งซ่อม']]],
  needs: ['คำขอปรับปรุงอาคาร', [['id', 'รหัส'], ['createdAt', 'บันทึกเมื่อ'], ['buildingId', 'รหัสอาคาร'], ['place', 'รายการ'], ['use', 'ใช้สำหรับ'], ['budget', 'ประมาณการ'], ['detail', 'รายละเอียดงาน'], ['source', 'ที่มา'], ['files', 'รูปก่อนปรับปรุง'],
    ['improved', 'ผลการปรับปรุง'], ['stars', 'ประเมินตนเอง'], ['afterFiles', 'รูปหลังปรับปรุง'], ['by', 'ผู้บันทึก']]],
  oldRepairs: ['ประวัติซ่อมเดิม', [['id', 'รหัส'], ['assetId', 'รหัสครุภัณฑ์'], ['buildingId', 'รหัสอาคาร'], ['date', 'วันที่'], ['detail', 'รายการ'], ['doneBy', 'ผู้ดำเนินการ'], ['cost', 'จำนวนเงิน'], ['docNo', 'เลขที่เอกสาร'], ['by', 'ผู้นำเข้า']]],
  grants: ['สิทธิ์ยื่นเรื่อง', [['id', 'รหัส'], ['email', 'อีเมล'], ['name', 'ชื่อ-สกุล'], ['unit', 'กลุ่ม'], ['kinds', 'เรื่องที่ยื่นได้']]],
  requests: ['เรื่องที่ยื่น', [['id', 'รหัส'], ['createdAt', 'วันที่ยื่น'], ['updatedAt', 'แก้ไขล่าสุด'], ['kind', 'ชนิด'], ['status', 'สถานะ'], ['email', 'อีเมล'], ['name', 'ชื่อ-สกุล'], ['position', 'ตำแหน่ง'], ['unit', 'กลุ่ม'], ['phone', 'เบอร์ติดต่อ'],
    ['subject', 'เรื่อง'], ['buildingId', 'รหัสอาคาร'], ['room', 'ห้อง'], ['data', 'รายละเอียด'], ['files', 'รูปถ่าย'], ['docNo', 'เลขที่เอกสาร'], ['note', 'เหตุผล'], ['by', 'ผู้รับเรื่อง']]],
  prefs: ['ตั้งค่า', [['key', 'รายการ'], ['value', 'ค่า']]],
  history: ['ประวัติ', [['at', 'เวลา'], ['ref', 'อ้างอิง'], ['who', 'ผู้ทำรายการ'], ['action', 'รายการ'], ['detail', 'รายละเอียด']]],
};

/** รันครั้งเดียวจากหน้าแก้ไข Apps Script: สร้างชีต แท็บ โฟลเดอร์ และรหัสลับ รันซ้ำได้ ข้อมูลเดิมไม่หาย */
function setup() {
  rows_ = {};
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
    fitColumns_(sheet, columns.length);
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
  fitColumns_(sheet, columns.length);
  sheet.getRange(1, 1, 1, columns.length).setNumberFormat('@').setValues([columns.map((c) => c[1])]).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

/** แท็บใหม่มี 26 คอลัมน์ ตารางที่กว้างกว่านั้นต้องเพิ่มก่อนเขียน */
function fitColumns_(sheet, count) {
  const max = sheet.getMaxColumns();
  if (max < count) sheet.insertColumnsAfter(max, count - max);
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

// จำผลอ่านไว้ใช้ซ้ำในคำขอเดียวกัน ล้างเมื่อเริ่มคำขอ เมื่อได้ล็อก และเมื่อมีการเขียน
let rows_ = {};

/** อ่านเป็น object ตามชื่อคอลัมน์ row = เลขแถวในชีต */
function read_(key) {
  if (!rows_[key]) rows_[key] = readSheet_(key);
  return rows_[key].map((o) => Object.assign({}, o));
}

function readSheet_(key) {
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
  delete rows_[key];
  const sheet = sheet_(key);
  const last = rowNumber + list.length - 1;
  if (last > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), last - sheet.getMaxRows());
  sheet.getRange(rowNumber, 1, list.length, TABLES[key][1].length).setNumberFormat('@').setValues(list.map((o) => cells_(key, o)));
}

const append_ = (key, o) => writeRows_(key, sheet_(key).getLastRow() + 1, [o]);
const appendAll_ = (key, list) => writeRows_(key, sheet_(key).getLastRow() + 1, list);
const update_ = (key, o) => writeRows_(key, o.row, [o]);
const deleteRow_ = (key, row) => { delete rows_[key]; sheet_(key).deleteRow(row); };

function log_(ref, who, action, detail) { append_('history', { at: now_(), ref: ref, who: who, action: action, detail: detail || '' }); }

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw userError_('มีผู้ใช้งานพร้อมกันหลายคน กรุณาลองอีกครั้ง');
  rows_ = {};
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
