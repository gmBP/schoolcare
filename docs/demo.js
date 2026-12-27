// ไฟล์นี้สร้างด้วย npm run demo ห้ามแก้ตรง ๆ ใช้เฉพาะเมื่อยังไม่ได้ใส่ API_URL
function createDemo() {
// จำลองบริการของ Apps Script ในเบราว์เซอร์ สำหรับโหมดทดลองเท่านั้น ข้อมูลอยู่ในเครื่องของผู้ลอง
const STORE_KEY = 'schoolcare-demo-9';
let random = Math.random;
const OWNER = 'demo@bp-school.ac.th';
const memory = typeof localStorage === 'undefined' ? null : localStorage;
let data = { sheets: {}, props: {} };
try { data = JSON.parse(memory.getItem(STORE_KEY)) || data; } catch (e) { /* เริ่มใหม่ */ }
const save = () => { try { memory.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* เก็บไม่ได้ ใช้ได้จนปิดหน้า */ } };

function sheet(name) {
  const rows = () => data.sheets[name];
  return {
    getLastRow: () => rows().length,
    getMaxRows: () => Infinity,
    insertRowsAfter() {},
    deleteRow: (r) => { rows().splice(r - 1, 1); },
    setFrozenRows() {},
    getRange(row, col, height, width) {
      const range = {
        setNumberFormat: () => range,
        setFontWeight: () => range,
        setValues: (values) => { values.forEach((v, i) => { rows()[row - 1 + i] = v.slice(); }); return range; },
        getDisplayValues: () => Array.from({ length: height }, (_, i) => Array.from({ length: width }, (__, j) => (rows()[row - 1 + i] || [])[j] || '')),
      };
      return range;
    },
  };
}
const book = {
  getId: () => 'demo',
  getUrl: () => 'demo',
  getSheetByName: (n) => (data.sheets[n] ? sheet(n) : null),
  insertSheet: (n) => { data.sheets[n] = []; return sheet(n); },
};
const SpreadsheetApp = { openById: () => book, create: () => book, flush() {} };
const PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => data.props[k] || null, setProperty: (k, v) => { data.props[k] = v; }, deleteProperty: (k) => { delete data.props[k]; } }) };
const cached = {};
const CacheService = { getScriptCache: () => ({ get: (k) => (k in cached ? cached[k] : null), put: (k, v) => { cached[k] = v; }, remove: (k) => { delete cached[k]; } }) };
const LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) };
const Session = { getEffectiveUser: () => ({ getEmail: () => OWNER }) };
const fileOf = (id) => ({ getId: () => id, getBlob: () => ({ getBytes: () => data.files[id] }) });
const DriveApp = {
  createFolder: () => ({ getId: () => 'demo' }),
  getFolderById: () => ({ createFile: (blob) => { const id = Utilities.getUuid(); data.files = data.files || {}; data.files[id] = blob.getBytes(); return fileOf(id); } }),
  getFileById: fileOf,
};
let lastCode = ''; // โหมดทดลองไม่ส่งอีเมล แสดงรหัสบนหน้าจอแทน
const MailApp = { sendEmail(m) { lastCode = (m.body.match(/\d{8}/) || [lastCode])[0]; } };
const ContentService = { MimeType: {}, createTextOutput: (text) => ({ text, setMimeType() { return this; } }) };
const Utilities = {
  // ในโหมดทดลองเก็บรูปเป็น base64 ไว้ตรง ๆ
  base64Decode: (s) => s,
  base64Encode: (s) => s,
  newBlob: (bytes) => ({ getBytes: () => bytes }),
  getUuid: () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (random() * 16) >> (c / 4)).toString(16)),
  // ไม่ใช่การเข้ารหัสจริง ใช้แค่ให้โหมดทดลองทำงาน
  computeHmacSha256Signature: (t, k) => { let h = 5381; for (const c of k + t) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; },
  base64EncodeWebSafe: (h) => 'demo' + h.toString(36),
  formatDate: (d) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' '),
};

// ระบบหลังบ้าน School Care: หน้าเว็บอยู่บน GitHub Pages (docs/) และเรียกเข้ามาทาง doPost
//
// ลิงก์นี้เปิดสาธารณะ ใครก็เรียกได้ ทุกคำสั่งจึงต้องตรวจสิทธิ์เอง
// ผู้แจ้งทั่วไปใช้ได้เฉพาะคำสั่งแจ้งซ่อม คำสั่งของเจ้าหน้าที่ต้องมี token

// เป็นฟังก์ชันเพราะ Apps Script โหลดไฟล์ทีละไฟล์ ค่าที่อ้างถึงไฟล์อื่นจึงต้องอ่านตอนใช้งาน
function actions_() {
  return {
    // ผู้แจ้งทั่วไป
    getPlaces: getPlaces_, getRoomAssets: getRoomAssets_, scanAsset: scanAsset_, scanRoom: scanRoom_,
    userRequestCode: userRequestCode_, userVerifyCode: userVerifyCode_, submitRepair: submitRepair_, getMyRepairs: getMyRepairs_,
    // เจ้าหน้าที่
    getRepair: getRepair_, getRepairPhoto: getRepairPhoto_, planRepair: planRepair_, saveFinding: saveFinding_, removeTech: removeTech_,
    saveCredit: saveCredit_, markCreditPrinted: markCreditPrinted_, signCredit: signCredit_, undoCredit: undoCredit_, advanceCredit: advanceCredit_, cancelCredit: cancelCredit_, markPrinted: markPrinted_,
    signStep: signStep_, undoStep: undoStep_, cancelRepair: cancelRepair_, workRepair: workRepair_, signReport: signReport_, undoReport: undoReport_, saveSigners: saveSigners_,
    staffSignIn: staffSignIn_, staffRequestCode: staffRequestCode_, staffVerifyCode: staffVerifyCode_,
    staffChangePassword: staffChangePassword_, staffSetPassword: staffSetPassword_,
    staffLoad: staffLoad_, saveStaff: saveStaff_, removeStaff: removeStaff_, saveDuty: saveDuty_, removeDuty: removeDuty_,
    saveBuilding: saveBuilding_, saveRoom: saveRoom_,
    findAssets: findAssets_, getAsset: getAsset_, receiveAssets: receiveAssets_, saveAsset: saveAsset_, moveAsset: moveAsset_,
  };
}

function doGet() { return ContentService.createTextOutput('School Care'); }

function doPost(e) {
  let out;
  try {
    const call = JSON.parse(e.postData.contents);
    const actions = actions_();
    if (!Object.prototype.hasOwnProperty.call(actions, call.action)) throw userError_('ไม่รู้จักคำสั่งนี้');
    out = { data: actions[call.action].apply(null, call.args) };
  } catch (err) {
    if (!err.forUser) console.error(err.stack || err);
    out = { error: err.forUser ? err.message : 'ระบบขัดข้อง กรุณาลองใหม่หรือติดต่อผู้ดูแลระบบ', signIn: !!err.signIn };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** ข้อผิดพลาดที่แสดงให้ผู้ใช้เห็นได้ ส่วนข้อผิดพลาดอื่นเก็บไว้ใน log เท่านั้น */
function userError_(message) { return Object.assign(new Error(message), { forUser: true }); }

/** ข้อความจากผู้ใช้: ตัดช่องว่าง จำกัดความยาว */
function text_(value, label, max, required) {
  const s = String(value === undefined || value === null ? '' : value).trim();
  if (required && !s) throw userError_('กรุณากรอก' + label);
  if (s.length > (max || 200)) throw userError_(label + 'ยาวเกินไป');
  return s;
}

/** ตัวเลขไม่ติดลบ หรือค่าว่าง */
function number_(value, label) {
  const s = String(value === undefined || value === null ? '' : value).replace(/,/g, '').trim();
  if (s && !/^\d+(\.\d+)?$/.test(s)) throw userError_(label + 'ต้องเป็นตัวเลข');
  return s;
}

function oneOf_(value, list, label) {
  const s = String(value || '').trim();
  if (list.indexOf(s) < 0) throw userError_('กรุณาเลือก' + label);
  return s;
}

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

// การเข้าใช้งานแบบเดียวกับระบบจองรถและจองห้อง: อีเมลในรายชื่อ + รหัสผ่าน ตั้งครั้งแรกด้วยรหัสทางอีเมล

const ROLE = { HEAD: 'หัวหน้างาน', OFFICER: 'เจ้าหน้าที่', KEEPER: 'ผู้รับผิดชอบ', TECH: 'ช่าง', EXEC: 'ผู้บริหาร' };
const ROLES = Object.keys(ROLE).map((k) => ROLE[k]);
// อาคารสถานที่ = กลุ่มบริหารทั่วไป, พัสดุ = กลุ่มบริหารงบประมาณ
const AREA = { BUILDING: 'อาคารสถานที่', ASSET: 'พัสดุ', ALL: 'ทุกสาย' };
const AREAS = Object.keys(AREA).map((k) => AREA[k]);

const SENDER = 'School Care';
const CODE_MINUTES = 10;
const CODE_TRIES = 5;
const CODES_PER_HOUR = 5;
const CODES_ALL_PER_HOUR = 60;
const USER_DAYS = 180;
const SESSION_HOURS = 12;
const REMEMBER_HOURS = 30 * 24;
const PASSWORD_TRIES = 5;
const LOCK_MINUTES = 15;

const staffRow_ = (email) => read_('staff').find((x) => x.email.toLowerCase() === email);

/** เจ้าของ Apps Script คนเดียวที่ตั้งรหัสผ่านให้ผู้อื่นได้ และจัดการได้ทุกสาย */
function isOwner_(email) { return email === Session.getEffectiveUser().getEmail().toLowerCase(); }

function checkEmail_(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!new RegExp('^[a-z0-9._%+-]+@' + DOMAIN_NAME.replace(/\./g, '\\.') + '$').test(email)) throw userError_('กรุณาใช้อีเมลโรงเรียน @' + DOMAIN_NAME);
  return email;
}

function checkStaffEmail_(value) {
  const email = checkEmail_(value);
  if (!staffRow_(email)) throw userError_('อีเมลนี้ไม่มีสิทธิ์เข้าส่วนเจ้าหน้าที่ หากต้องการใช้งาน กรุณาติดต่อผู้ดูแลระบบ');
  return email;
}

/** { salt, hash, given } given = ผู้ดูแลตั้งให้ เจ้าตัวยังไม่ได้เปลี่ยน ถ้ายังไม่มีรหัสผ่านคืน null */
function password_(email) { return JSON.parse(PropertiesService.getScriptProperties().getProperty('PASSWORD ' + email)); }
function passwordHash_(email, salt, key) { return sign_(['password', email, salt, key].join('|')); }

function savePassword_(email, key, given) {
  if (!/^[0-9a-f]{64}$/.test(key)) throw userError_('รหัสผ่านไม่ถูกต้อง กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง');
  const salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('PASSWORD ' + email, JSON.stringify({ salt: salt, hash: passwordHash_(email, salt, key), given: !!given }));
  CacheService.getScriptCache().remove('tries-' + email);
}

/** ตรวจรหัสผ่าน ผิดครบ 5 ครั้งต้องรอ 15 นาที */
function checkPassword_(email, key) {
  const cache = CacheService.getScriptCache();
  // ล็อกเพื่อให้นับจำนวนครั้งที่ลองได้ถูกต้องแม้ยิงเข้ามาพร้อมกัน
  withLock_(() => {
    const saved = password_(email);
    if (!saved) throw userError_('ยังไม่ได้ตั้งรหัสผ่านสำหรับอีเมลนี้ กรุณากด "ตั้งรหัสผ่านครั้งแรก หรือลืมรหัสผ่าน"');
    const tries = Number(cache.get('tries-' + email)) || 0;
    if (tries >= PASSWORD_TRIES) throw userError_('ใส่รหัสผ่านผิดหลายครั้ง กรุณารอ ' + LOCK_MINUTES + ' นาที หรือกด "ลืมรหัสผ่าน"');
    if (passwordHash_(email, saved.salt, String(key)) !== saved.hash) {
      cache.put('tries-' + email, String(tries + 1), LOCK_MINUTES * 60);
      throw userError_('รหัสผ่านไม่ถูกต้อง');
    }
    cache.remove('tries-' + email);
  });
}

// ผูกกับ salt ของรหัสผ่าน เมื่อรหัสผ่านเปลี่ยน เครื่องที่เคยเข้าไว้จะใช้ต่อไม่ได้
function sessionSign_(email, expires) { return sign_(['session', email, expires, (password_(email) || { salt: '' }).salt].join('|')); }
function newSession_(email, remember) {
  const expires = Date.now() + (remember ? REMEMBER_HOURS : SESSION_HOURS) * 3600000;
  return { email: email, token: [email, expires, sessionSign_(email, expires)].join('|') };
}

function staffSignIn_(value, key, remember) {
  const email = checkStaffEmail_(value);
  checkPassword_(email, key);
  return newSession_(email, remember === true);
}

function staffChangePassword_(token, key, newKey, remember) {
  const email = requireStaff_(token).email;
  checkPassword_(email, key);
  savePassword_(email, newKey);
  return newSession_(email, remember === true);
}

function staffSetPassword_(token, value, newKey) {
  const me = requireStaff_(token);
  if (!me.owner) throw userError_('เฉพาะผู้ดูแลระบบที่ตั้งรหัสผ่านให้ผู้อื่นได้');
  const email = checkStaffEmail_(value);
  if (email === me.email) throw userError_('กรุณาเปลี่ยนรหัสผ่านของตัวเองที่ปุ่ม "รหัสผ่าน"');
  savePassword_(email, newKey, true);
  withLock_(() => log_('-', me.email, 'ตั้งรหัสผ่านเจ้าหน้าที่', email));
}

function staffRequestCode_(value) {
  return sendCode_(checkStaffEmail_(value), 'code-', 'รหัสเข้าส่วนเจ้าหน้าที่ School Care');
}

/** ส่งรหัส 8 หลักทางอีเมล คืนเลขอ้างอิงที่ต้องส่งกลับมาพร้อมรหัส */
function sendCode_(email, prefix, subject) {
  const cache = CacheService.getScriptCache();
  // กันผู้อื่นพิมพ์อีเมลแล้วกดส่งรหัสรัวๆ และกันโควตาอีเมลของระบบหมด
  withLock_(() => {
    const recent = (key) => (JSON.parse(cache.get(key)) || []).filter((at) => at > Date.now() - 3600000);
    const sent = recent('sent-' + email);
    const all = recent('sent-all');
    if (sent.length && sent[sent.length - 1] > Date.now() - 60000) throw userError_('เพิ่งส่งรหัสไปที่อีเมลนี้ กรุณารอ 1 นาทีก่อนขอรหัสใหม่');
    if (sent.length >= CODES_PER_HOUR) throw userError_('อีเมลนี้ขอรหัสครบ ' + CODES_PER_HOUR + ' ครั้งใน 1 ชั่วโมงแล้ว กรุณารอ หรือติดต่อผู้ดูแลระบบ');
    if (all.length >= CODES_ALL_PER_HOUR) throw userError_('ขณะนี้มีการขอรหัสจำนวนมาก กรุณาลองใหม่ภายหลัง');
    cache.put('sent-' + email, JSON.stringify(sent.concat(Date.now())), 3600);
    cache.put('sent-all', JSON.stringify(all.concat(Date.now())), 3600);
  });
  const challenge = Utilities.getUuid();
  const code = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 100000000).padStart(8, '0');
  cache.put(prefix + challenge, JSON.stringify({ email: email, code: code, tries: CODE_TRIES }), CODE_MINUTES * 60);
  MailApp.sendEmail({
    to: email, name: SENDER, subject: subject,
    body: 'รหัสของท่านคือ ' + code + '\n\nกลับไปกรอกรหัสนี้ในหน้าเว็บ School Care ที่เปิดค้างไว้\nใช้ได้ ' + CODE_MINUTES + ' นาที ห้ามบอกรหัสนี้กับผู้อื่น\nหากท่านไม่ได้ขอรหัส ไม่ต้องทำอะไร',
  });
  return challenge;
}

/** รหัสถูกต้องคืนอีเมลและใช้ซ้ำไม่ได้ ผิดครบจำนวนครั้งต้องขอใหม่ */
function takeCode_(key, code) {
  const cache = CacheService.getScriptCache();
  // ล็อกเพื่อให้นับจำนวนครั้งที่ลองได้ถูกต้องแม้ยิงเข้ามาพร้อมกัน
  const email = withLock_(() => {
    const saved = JSON.parse(cache.get(key));
    if (!saved) return '';
    if (saved.code === String(code).trim()) { cache.remove(key); return saved.email; }
    saved.tries -= 1;
    if (saved.tries > 0) cache.put(key, JSON.stringify(saved), CODE_MINUTES * 60); else cache.remove(key);
    return '';
  });
  if (!email) throw userError_('รหัสไม่ถูกต้องหรือหมดอายุ ถ้าลองหลายครั้งแล้ว กรุณาขอรหัสใหม่');
  return email;
}

// ---------- ผู้แจ้งทั่วไป: ยืนยันอีเมลครั้งเดียว แล้วเครื่องจำไว้ ----------

// คำนำหน้า 'user' ทำให้ token ผู้แจ้งใช้เข้าส่วนเจ้าหน้าที่ไม่ได้
const userSign_ = (email, expires) => sign_(['user', email, expires].join('|'));

function newUserSession_(email) {
  const expires = Date.now() + USER_DAYS * 86400000;
  return { email: email, token: [email, expires, userSign_(email, expires)].join('|') };
}

function userRequestCode_(value) {
  return sendCode_(checkEmail_(value), 'ucode-', 'รหัสยืนยันอีเมล School Care');
}

function userVerifyCode_(challenge, code) {
  return newUserSession_(takeCode_('ucode-' + String(challenge), code));
}

/** คืนอีเมลของผู้แจ้งที่ยืนยันแล้ว */
function requireUser_(token) {
  const [email, expires, signature] = String(token).split('|');
  if (!signature || !(Number(expires) > Date.now()) || userSign_(email, expires) !== signature) {
    throw Object.assign(userError_('กรุณายืนยันอีเมลอีกครั้ง'), { signIn: true });
  }
  return email;
}

/** newKey คือรหัสผ่านใหม่ที่ตั้งพร้อมกับการยืนยันอีเมล */
function staffVerifyCode_(challenge, code, newKey, remember) {
  const email = takeCode_('code-' + String(challenge), code);
  checkStaffEmail_(email); // อาจถูกลบออกจากรายชื่อหลังขอรหัส
  if (newKey) savePassword_(email, newKey);
  return Object.assign(newSession_(email, remember === true), { passwordSaved: !!newKey });
}

function sign_(text) {
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret) throw userError_('ยังไม่ได้ตั้งค่าระบบ ให้เจ้าของระบบรันฟังก์ชัน setup ก่อน');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret));
}

/** คืนข้อมูลผู้ใช้ ตรวจรายชื่อทุกครั้ง ลบชื่อออกแล้วใช้ต่อไม่ได้ทันที */
function requireStaff_(token) {
  const [email, expires, signature] = String(token).split('|');
  const row = signature && Number(expires) > Date.now() && sessionSign_(email, expires) === signature && staffRow_(email);
  if (!row) throw Object.assign(userError_('กรุณาเข้าส่วนเจ้าหน้าที่อีกครั้ง'), { signIn: true });
  // ค่าที่พิมพ์ผิดในชีตให้ถือเป็นดูอย่างเดียว
  return { email: email, name: row.name || email.split('@')[0], role: ROLES.indexOf(row.role) < 0 ? ROLE.EXEC : row.role, area: row.area, owner: isOwner_(email) };
}

const inArea_ = (me, area) => me.area === area || me.area === AREA.ALL;
/** หัวหน้างานหรือเจ้าหน้าที่ของสายนั้นแก้ข้อมูลได้ */
const canEdit_ = (me, area) => me.owner || ((me.role === ROLE.HEAD || me.role === ROLE.OFFICER) && inArea_(me, area));
/** หัวหน้างานกำหนดสิทธิ์และผู้รับผิดชอบในสายของตน */
const canManage_ = (me, area) => me.owner || (me.role === ROLE.HEAD && inArea_(me, area));

function requireEdit_(token, area) {
  const me = requireStaff_(token);
  if (!canEdit_(me, area)) throw userError_('รายการนี้ทำได้เฉพาะหัวหน้างานหรือเจ้าหน้าที่' + area);
  return me;
}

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
      assignee: r.assignee, checked: !!r.finding, phone: r.phone, reportNo: r.reportNo, reportWaiting: r.status === REPAIR.DONE ? (json_(r.reportSteps, []).find((s) => !s.result) || { role: '' }).role : '' })),
    techs: techNames_(),
    addedTechs: read_('techs').map((x) => x.name),
    credits: me.role === ROLE.TECH || me.role === ROLE.KEEPER ? [] : read_('credits').reverse().slice(0, 200).map(creditView_),
    buyable: canEdit_(me, AREA.BUILDING) || canEdit_(me, AREA.ASSET) ? buyableList_(me) : [],
    creditWaiting: canEdit_(me, AREA.BUILDING) || canEdit_(me, AREA.ASSET) ? waitingList_(me) : [],
    signers: { asset: signers_('asset'), building: signers_('building') },
    lists: { roles: ROLES, areas: AREAS, basis: BASIS, statuses: ASSET_STATUS, methods: METHODS, causes: CAUSES, proposals: PROPOSALS },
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
    const next = { id: old ? old.id : nextBuildingId_(list), name: name };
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
  return (price - (price - 1) * months / (life * 12)).toFixed(2);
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
  const list = read_('assets').filter((a) => can(a.buildingId, a.room) && (!f.buildingId || a.buildingId === f.buildingId) && (!f.room || a.room === f.room)
    && (!f.typeCode || a.typeCode === f.typeCode) && (!f.status || a.status === f.status)
    && (!q || (a.code + ' ' + a.oldCode + ' ' + a.name).toLowerCase().indexOf(q) >= 0));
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
  };
}

/** รับครุภัณฑ์ใหม่หลายชิ้นในครั้งเดียว ออกเลขต่อจากเลขล่าสุดของชนิดและปีงบเดียวกัน */
function receiveAssets_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  return withLock_(() => {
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
  });
}

function saveAsset_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  withLock_(() => {
    const old = findAsset_(input.id);
    const next = Object.assign({}, old, details_(input), { status: oneOf_(input.status, ASSET_STATUS, 'สภาพ') });
    const changed = ['name', 'unit', 'price', 'acquired', 'life', 'department', 'keeper', 'note', 'status'].filter((k) => next[k] !== old[k]);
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

// แจ้งซ่อม บันทึกข้อความ อค.04.1 (ครุภัณฑ์) และ อค.04.2 (อาคารสถานที่) และการรายงานผลลงนามตามลำดับ
// กระดาษเป็นหลักฐานจริง ระบบพิมพ์บันทึกให้เสนอลงนาม แล้วเจ้าหน้าที่นำผลมากดตามลำดับ

const KIND = { asset: { code: 'อค.04.1', area: 'พัสดุ', label: 'ครุภัณฑ์' }, building: { code: 'อค.04.2', area: 'อาคารสถานที่', label: 'อาคารสถานที่' } };
const REPAIR = { NEW: 'รอเสนอ', SIGNING: 'รอลงนาม', APPROVED: 'อนุมัติแล้ว', WORKING: 'กำลังซ่อม', DONE: 'ซ่อมเสร็จ', REJECTED: 'ไม่อนุมัติ', CANCELLED: 'ยกเลิก' };
const CATEGORIES = ['ประตู หน้าต่าง', 'พื้น กระเบื้อง', 'ผนัง ฝ้าเพดาน', 'หลังคา', 'ไฟฟ้า', 'ประปา สุขาภิบาล', 'อื่น ๆ'];
const METHODS = ['ช่างของโรงเรียนซ่อม', 'จัดซื้อวัสดุมาซ่อม', 'จ้างเหมาซ่อม', 'เสนอจำหน่าย (ไม่คุ้มซ่อม)'];
const URGENCY = ['ปกติ', 'เร่งด่วน'];
const CAUSES = ['เสื่อมตามอายุ', 'ชำรุดจากการใช้งาน', 'อุบัติเหตุ/ภัยธรรมชาติ', 'ถูกทำให้เสียหาย', 'อื่น ๆ'];
const PROPOSALS = ['ซ่อมได้ ไม่มีค่าใช้จ่าย', 'ซื้อวัสดุ/อะไหล่', 'จ้างช่างภายนอก', 'ไม่คุ้มซ่อม เสนอจำหน่าย'];
const MAX_PHOTOS = 3;
const MAX_PHOTO_CHARS = 1500000;
const DAILY_PER_EMAIL = 10;
const DAILY_ALL = 100;

// ผู้แจ้งเป็นขั้นแรกเสมอ ชื่อในช่องนี้มาจากคำแจ้ง
const DEFAULT_STEPS = {
  asset: ['เจ้าหน้าที่พัสดุ', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'],
  building: ['เจ้าหน้าที่อาคารสถานที่', 'หัวหน้างานอาคารสถานที่', 'รองผู้อำนวยการกลุ่มบริหารทั่วไป', 'ผู้อำนวยการโรงเรียน'],
};

const json_ = (s, fallback) => { try { return JSON.parse(s) || fallback; } catch (e) { return fallback; } };

/** ลำดับลงนามที่ตั้งไว้ ถ้ายังไม่ตั้งใช้ค่าเริ่มต้น */
function signers_(kind) {
  const set = read_('signers').filter((s) => s.kind === kind).sort((a, b) => Number(a.order) - Number(b.order));
  return set.length ? set.map((s) => ({ role: s.role, name: s.name, title: s.title })) : DEFAULT_STEPS[kind].map((role) => ({ role: role, name: '', title: role }));
}

function saveSigners_(token, kind, list) {
  if (!KIND[kind]) throw userError_('ไม่รู้จักชนิดเอกสาร');
  const me = requireStaff_(token);
  if (!canManage_(me, KIND[kind].area)) throw userError_('เฉพาะหัวหน้างาน' + KIND[kind].area + 'ที่ตั้งลำดับลงนามได้');
  if (!Array.isArray(list) || !list.length || list.length > 10) throw userError_('ลำดับลงนามต้องมี 1 ถึง 10 ขั้น');
  const rows = list.map((s, i) => ({ kind: kind, order: String(i + 1), role: text_(s.role, 'ขั้นลงนาม', 100, true), name: text_(s.name, 'ชื่อ-สกุล', 100), title: text_(s.title, 'ตำแหน่ง', 150) }));
  withLock_(() => {
    read_('signers').filter((s) => s.kind === kind).map((s) => s.row).sort((a, b) => b - a).forEach((row) => deleteRow_('signers', row));
    appendAll_('signers', rows);
    log_(KIND[kind].code, me.email, 'ตั้งลำดับลงนาม', rows.map((r) => r.role).join(' → '));
  });
  return staffLoad_(token);
}

// ---------- ผู้แจ้งทั่วไป ----------

/** อาคาร ห้อง และหมวด สำหรับแบบแจ้งซ่อม ไม่มีข้อมูลอื่น */
function getPlaces_() {
  return {
    buildings: read_('buildings').map((b) => ({ id: b.id, name: b.name })),
    rooms: read_('rooms').map((r) => ({ buildingId: r.buildingId, number: r.number, name: r.name })),
    categories: CATEGORIES,
  };
}

/** ครุภัณฑ์ในห้อง เฉพาะเลขและชื่อ ไม่บอกราคาและผู้ใช้ */
function getRoomAssets_(buildingId, room) {
  return read_('assets').filter((a) => a.buildingId === String(buildingId) && a.room === String(room) && a.status !== 'จำหน่ายแล้ว')
    .map((a) => ({ id: a.id, code: a.code, name: a.name, status: a.status }));
}

// สแกน QR บนสติกเกอร์ ใครสแกนก็ได้ จึงไม่ส่งชื่อผู้แจ้ง เบอร์โทร ราคา หรือผู้ใช้ครุภัณฑ์
function scanAsset_(id) {
  const a = findAsset_(id);
  const building = read_('buildings').find((b) => b.id === a.buildingId);
  const history = read_('repairs').filter((r) => r.status !== REPAIR.CANCELLED).map((r) => ({
    date: r.createdAt.slice(0, 10), status: r.status, symptom: json_(r.items, []).filter((x) => x.id === a.id).map((x) => x.symptom).join(', '),
  })).filter((r) => r.symptom).reverse().slice(0, 10);
  return { id: a.id, code: a.code, name: a.name, status: a.status, buildingId: a.buildingId, building: building ? building.name : '', room: a.room, history: history };
}

function scanRoom_(buildingId, number) {
  const building = findBuilding_(buildingId);
  const room = findRoom_(building.id, number);
  return { buildingId: building.id, building: building.name, room: room.number, name: room.name, assets: getRoomAssets_(building.id, room.number) };
}

/** รูป JPEG ที่หน้าเว็บย่อแล้ว ส่งมาเป็น data URL */
function photoBytes_(url) {
  const m = String(url).match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/);
  if (!m || String(url).length > MAX_PHOTO_CHARS || m[1].indexOf('/9j/') !== 0) throw userError_('รูปถ่ายไม่ถูกต้องหรือใหญ่เกินไป');
  return Utilities.base64Decode(m[1]);
}

/** เลขที่ อค.04.1.ลำดับ/ปีงบ 2 ตัวท้าย เช่น อค.04.1.1/70 เริ่มใหม่ทุก 1 ต.ค. ต้องเรียกภายใน withLock_ */
function nextRepairNo_(kind, all) {
  return nextNo_(KIND[kind].code, all.map((r) => r.no));
}

/** เลขถัดไปของรหัสเอกสารในปีงบประมาณนี้ จากเลขที่ออกไปแล้ว */
function nextNo_(code, used) {
  const prefix = code + '.';
  const suffix = '/' + String(fiscalYear_()).slice(-2);
  const last = used.filter((no) => no && no.indexOf(prefix) === 0 && no.slice(-suffix.length) === suffix)
    .reduce((max, no) => Math.max(max, Number(no.slice(prefix.length, -suffix.length)) || 0), 0);
  return prefix + (last + 1) + suffix;
}

function submitRepair_(token, input) {
  const email = requireUser_(token); // อีเมลมาจากการยืนยัน ไม่ใช่จากที่หน้าเว็บส่งมา
  const kind = oneOf_(input.kind, Object.keys(KIND), 'ประเภทงาน');
  const r = {
    kind: kind, email: email, status: REPAIR.NEW,
    name: text_(input.name, 'ชื่อ-สกุล', 100, true), position: text_(input.position, 'ตำแหน่ง', 100, true),
    department: text_(input.department, 'สังกัด', 100, true), phone: text_(input.phone, 'เบอร์ติดต่อ', 20, true),
    urgency: oneOf_(input.urgency, URGENCY, 'ความเร่งด่วน'),
  };
  const building = findBuilding_(input.buildingId);
  r.buildingId = building.id;
  r.room = text_(input.room, 'ห้อง', 30, kind === 'asset');
  if (r.room) findRoom_(building.id, r.room);
  // รายการที่แจ้ง แยกอาการแต่ละรายการ ตรงกับตารางในบันทึกข้อความ
  const sent = Array.isArray(input.items) ? input.items : [];
  if (!sent.length || sent.length > 20) throw userError_('กรุณาระบุรายการที่เสีย 1 ถึง 20 รายการ');
  const inRoom = kind === 'asset' ? getRoomAssets_(building.id, r.room) : [];
  const items = sent.map((x) => {
    const symptom = text_(x.symptom, 'อาการ', 300, true);
    if (kind === 'building') return { name: text_(x.name, 'รายการ', 100, true), point: text_(x.point, 'จุดที่ชำรุด', 100, true), symptom: symptom };
    if (!x.id) return { id: '', code: '', name: text_(x.name, 'ชื่อครุภัณฑ์', 100, true), symptom: symptom }; // ของที่ยังไม่มีในทะเบียน
    const a = inRoom.find((v) => v.id === String(x.id));
    if (!a) throw userError_('ไม่พบครุภัณฑ์ในห้องนี้');
    return { id: a.id, code: a.code, name: a.name, symptom: symptom };
  });
  r.category = kind === 'building' ? oneOf_(input.category, CATEGORIES, 'หมวดงาน') : '';
  r.items = JSON.stringify(items);
  r.detail = items.map((x) => x.name + ' ' + x.symptom).join(', ');
  const photos = Array.isArray(input.photos) ? input.photos : [];
  if (photos.length > MAX_PHOTOS) throw userError_('แนบรูปได้ไม่เกิน ' + MAX_PHOTOS + ' รูป');
  const bytes = photos.map(photoBytes_);

  withLock_(() => {
    const all = read_('repairs');
    const today = now_().slice(0, 10);
    const todays = all.filter((x) => x.createdAt.slice(0, 10) === today);
    // ลิงก์เปิดสาธารณะ จำกัดจำนวนต่อวันกันการส่งรัว
    if (todays.filter((x) => x.email === email).length >= DAILY_PER_EMAIL || todays.length >= DAILY_ALL) throw userError_('วันนี้มีการแจ้งครบจำนวนแล้ว กรุณาติดต่อเจ้าหน้าที่');
    r.no = nextRepairNo_(kind, all);
    r.createdAt = r.updatedAt = now_();
    const folder = bytes.length && DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
    r.files = JSON.stringify(bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', r.no.replace(/\//g, '-') + '-' + (i + 1) + '.jpg')).getId()));
    // ผู้แจ้งเป็นคนส่งเอง ขั้นแรกจึงเสร็จทันที
    r.steps = JSON.stringify([{ role: 'ผู้แจ้ง', name: r.name, title: r.position, result: 'yes', date: r.createdAt.slice(0, 10), by: email }].concat(signers_(kind)));
    append_('repairs', r);
    log_(r.no, email, 'แจ้งซ่อม', r.detail);
    items.filter((x) => x.id).forEach((x) => log_(x.id, email, 'แจ้งซ่อม', r.no + ' ' + x.symptom));
  });
  notify_(r, building.name);
  return { no: r.no };
}

/** แจ้งเจ้าหน้าที่ของสายงานทางอีเมล ส่งไม่ได้ก็ไม่ให้การแจ้งล้มเหลว */
function notify_(r, buildingName) {
  try {
    const to = read_('staff').filter((s) => (s.role === ROLE.HEAD || s.role === ROLE.OFFICER) && s.area === KIND[r.kind].area).map((s) => s.email);
    if (!to.length) return;
    MailApp.sendEmail({ to: to.join(','), name: SENDER, subject: 'แจ้งซ่อม ' + r.no + (r.urgency === 'เร่งด่วน' ? ' (เร่งด่วน)' : ''),
      body: r.name + ' แจ้งซ่อม ' + buildingName + (r.room ? ' ห้อง ' + r.room : '') + '\n' + r.detail + '\n\nเข้าส่วนเจ้าหน้าที่เพื่อดำเนินการ' });
  } catch (e) {
    console.error(e.stack || e);
  }
}

/** เฉพาะงานของผู้ที่ยืนยันอีเมลแล้ว ไม่ส่งเบอร์โทรและรูป */
function getMyRepairs_(token) {
  const email = requireUser_(token);
  const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
  return read_('repairs').filter((r) => r.email === email).reverse().slice(0, 50).map((r) => {
    const steps = json_(r.steps, []);
    const waiting = steps.find((s) => !s.result);
    return { no: r.no, createdAt: r.createdAt, status: r.status, place: (names[r.buildingId] || '') + (r.room ? ' ห้อง ' + r.room : ''), detail: r.detail, waiting: r.status === REPAIR.SIGNING && waiting ? waiting.role : '' };
  });
}

// ---------- เจ้าหน้าที่ ----------

function repairView_(r) {
  return Object.assign(clean_(r), { finding: json_(r.finding, null), items: json_(r.items, []), files: json_(r.files, []), steps: json_(r.steps, []),
    afterFiles: json_(r.afterFiles, []), reportSteps: json_(r.reportSteps, []) });
}

/** ผู้รับผิดชอบเห็นเฉพาะอาคารหรือห้องที่ได้รับมอบหมายและที่ตนแจ้ง คนอื่นในรายชื่อเห็นทั้งหมด */
function visibleRepairs_(me) {
  const all = read_('repairs');
  if (me.role === ROLE.TECH) return all.filter((r) => canWork_(me, r.kind, r));
  if (me.role !== ROLE.KEEPER) return all;
  const can = scope_(me);
  return all.filter((r) => r.email === me.email || can(r.buildingId, r.room));
}

function findRepair_(me, no) {
  const r = visibleRepairs_(me).find((x) => x.no === String(no));
  if (!r) throw userError_('ไม่พบรายการแจ้งซ่อม');
  return r;
}

// ช่างทำงานที่มอบหมายให้ตนได้ทุกสาย (รวมแอร์และครุภัณฑ์) งานที่ยังไม่ระบุช่างเห็นเฉพาะสายของตน
const canWork_ = (me, kind, r) => canEdit_(me, KIND[kind].area) || (me.role === ROLE.TECH && (r && r.assignee ? r.assignee === me.name : inArea_(me, KIND[kind].area)));

function getRepair_(token, no) {
  const me = requireStaff_(token);
  const r = findRepair_(me, no);
  return { repair: repairView_(r), stats: repairStats_(r), canEdit: canEdit_(me, KIND[r.kind].area), canWork: canWork_(me, r.kind, r), history: read_('history').filter((h) => h.ref === r.no).map(clean_).reverse() };
}

/** ตัวเลขประกอบความเห็นเจ้าหน้าที่ในบันทึก: ครั้งที่ซ่อม (รวมครั้งนี้) ค่าซ่อมสะสม และมูลค่าสุทธิ */
function repairStats_(r) {
  const ids = json_(r.items, []).map((x) => x.id).filter(Boolean);
  const fy = r.no.split('/')[1];
  const related = (x) => (r.kind === 'asset' ? json_(x.items, []).some((i) => ids.indexOf(i.id) >= 0) : x.buildingId === r.buildingId && x.no.split('/')[1] === fy);
  const before = read_('repairs').filter((x) => x.row < r.row && x.kind === r.kind && x.status !== REPAIR.REJECTED && x.status !== REPAIR.CANCELLED && related(x));
  const net = read_('assets').filter((a) => ids.indexOf(a.id) >= 0).map(netValue_).filter(Boolean);
  return { times: before.length + 1, cost: before.reduce((sum, x) => sum + (Number(x.cost) || 0), 0), net: net.length ? net.reduce((sum, v) => sum + Number(v), 0).toFixed(2) : '' };
}

function getRepairPhoto_(token, no, id) {
  const r = findRepair_(requireStaff_(token), no);
  if (json_(r.files, []).concat(json_(r.afterFiles, [])).indexOf(String(id)) < 0) throw userError_('ไม่พบรูป');
  return 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(String(id)).getBlob().getBytes());
}

/** แก้รายการใต้ล็อก change(r, me) คืนข้อความลงประวัติ [รายการ, รายละเอียด] */
function updateRepair_(token, no, allowed, change) {
  const me = requireStaff_(token);
  withLock_(() => {
    const r = findRepair_(me, no);
    if (!allowed(me, r.kind, r)) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    const entry = change(r, me);
    r.updatedAt = now_();
    update_('repairs', r);
    log_(r.no, me.email, entry[0], entry[1]);
  });
  return getRepair_(token, no);
}

const editRight_ = (me, kind) => canEdit_(me, KIND[kind].area);
const isOpen_ = (r) => r.status === REPAIR.NEW || r.status === REPAIR.SIGNING;

/** การมอบหมายหรือวิธีซ่อมที่เจ้าหน้าที่เสนอต่อหัวหน้า พิมพ์ในบันทึกแจ้งซ่อม */
function planRepair_(token, no, input) {
  return updateRepair_(token, no, editRight_, (r) => {
    if (!isOpen_(r)) throw userError_('รายการนี้ลงนามครบหรือปิดแล้ว แก้ไม่ได้');
    r.assignee = text_(input.assignee, 'ช่างที่มอบหมาย', 100);
    r.method = input.method || !r.assignee ? oneOf_(input.method, METHODS, 'วิธีดำเนินการ') : ''; // ส่งช่างไปตรวจก่อนได้ ยังไม่ต้องรู้วิธีซ่อม
    if (r.kind !== 'asset' && r.method === METHODS[3]) throw userError_('เสนอจำหน่ายใช้กับครุภัณฑ์เท่านั้น');
    if (r.assignee && techNames_().indexOf(r.assignee) < 0) append_('techs', { name: r.assignee });
    r.estimate = number_(input.estimate, 'ประมาณการค่าใช้จ่าย');
    r.opinion = text_(input.opinion, 'รายละเอียดเพิ่มเติม', 300);
    return ['มอบหมาย / วิธีซ่อม', [r.method, r.assignee, r.estimate && 'ประมาณ ' + r.estimate + ' บาท'].filter(Boolean).join(' · ')];
  });
}

/** ผลตรวจหน้างานจากใบงาน ช่างกรอกเอง หรือเจ้าหน้าที่คีย์จากกระดาษ บันทึกได้ตั้งแต่รับแจ้ง ไม่ต้องรอผู้อำนวยการอนุญาต */
function saveFinding_(token, no, input) {
  return updateRepair_(token, no, canWork_, (r, me) => {
    if (!isOpen_(r) && r.status !== REPAIR.APPROVED && r.status !== REPAIR.WORKING) throw userError_('งานนี้ปิดแล้ว แก้ผลตรวจไม่ได้');
    const money = (n) => Math.round(n * 100) / 100;
    const materials = (Array.isArray(input.materials) ? input.materials : []).filter((m) => String(m.name || '').trim()).map((m) => ({
      name: text_(m.name, 'รายการวัสดุ', 150), qty: number_(m.qty, 'จำนวน'), unit: text_(m.unit, 'หน่วย', 30), price: number_(m.price, 'ราคาต่อหน่วย'),
    }));
    if (materials.length > 10) throw userError_('รายการวัสดุได้ไม่เกิน 10 รายการ');
    const total = money(materials.reduce((sum, m) => sum + (Number(m.qty) || 0) * (Number(m.price) || 0), 0));
    const finding = {
      cause: input.cause ? oneOf_(input.cause, CAUSES, 'สาเหตุ') : '',
      detail: text_(input.detail, 'ผลตรวจ', 500, true),
      proposal: oneOf_(input.proposal, PROPOSALS, 'วิธีซ่อมที่เสนอ'),
      materials: materials, total: total ? String(total) : '',
      date: dateBetween_(input.date, r.createdAt.slice(0, 10), 'วันที่ตรวจ'),
    };
    if (r.kind !== 'asset' && finding.proposal === PROPOSALS[3]) throw userError_('เสนอจำหน่ายใช้กับครุภัณฑ์เท่านั้น');
    r.finding = JSON.stringify(finding);
    if (total && isOpen_(r)) r.estimate = String(total); // ลงนามครบแล้วไม่แก้ตัวเลขที่อนุญาตไป
    return ['ผลตรวจหน้างาน', finding.proposal + (total ? ' · ' + total + ' บาท' : '')];
  });
}

function markPrinted_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    r.printedAt = now_();
    if (r.status === REPAIR.NEW) r.status = REPAIR.SIGNING;
    return ['พิมพ์บันทึก', ''];
  });
}

/** บันทึกผลขั้นถัดไปเท่านั้น index ต้องตรงกับขั้นที่รออยู่ กันกดซ้ำหรือข้ามขั้น */
function signStep_(token, no, index, input) {
  return updateRepair_(token, no, editRight_, (r, me) => {
    if (!isOpen_(r)) throw userError_('รายการนี้ลงนามครบหรือปิดแล้ว');
    const steps = json_(r.steps, []);
    const next = steps.findIndex((s) => !s.result);
    if (next < 0 || next !== Number(index)) throw userError_('ลำดับเปลี่ยนไปแล้ว กรุณาเปิดรายการใหม่');
    const approve = input.result === 'yes';
    if (!approve && input.result !== 'no') throw userError_('กรุณาเลือกผลการลงนาม');
    const date = text_(input.date, 'วันที่ลงนาม', 10, true);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > now_().slice(0, 10) || date < r.createdAt.slice(0, 10)) throw userError_('วันที่ลงนามต้องอยู่ระหว่างวันที่แจ้งถึงวันนี้');
    Object.assign(steps[next], { result: input.result, date: date, note: text_(input.note, 'หมายเหตุ', 300, !approve), by: me.email });
    r.steps = JSON.stringify(steps);
    r.status = !approve ? REPAIR.REJECTED : next === steps.length - 1 ? REPAIR.APPROVED : REPAIR.SIGNING;
    if (r.status === REPAIR.APPROVED) setAssetStatus_(r, me.email, () => 'ชำรุด', 'อนุมัติซ่อม');
    return [approve ? 'ลงนามแล้ว' : 'ไม่อนุมัติ', steps[next].role + ' ' + date + (steps[next].note ? ' · ' + steps[next].note : '')];
  });
}

/** ยกเลิกผลขั้นล่าสุดเมื่อกดผิด ทำได้ก่อนเริ่มซ่อม */
function undoStep_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    const steps = json_(r.steps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 1 || [REPAIR.SIGNING, REPAIR.APPROVED, REPAIR.REJECTED].indexOf(r.status) < 0) throw userError_('ไม่มีขั้นให้ยกเลิก');
    const role = steps[last].role;
    ['result', 'date', 'note', 'by'].forEach((k) => delete steps[last][k]);
    r.steps = JSON.stringify(steps);
    r.status = REPAIR.SIGNING;
    return ['ยกเลิกผลลงนาม', role];
  });
}

function cancelRepair_(token, no, reason) {
  return updateRepair_(token, no, editRight_, (r) => {
    if (!isOpen_(r)) throw userError_('ยกเลิกได้เฉพาะรายการที่ยังลงนามไม่ครบ');
    r.status = REPAIR.CANCELLED;
    return ['ยกเลิก', text_(reason, 'เหตุผล', 300, true)];
  });
}

function setAssetStatus_(r, who, statusOf, action) {
  const items = json_(r.items, []);
  read_('assets').forEach((a) => {
    const item = items.find((x) => x.id === a.id);
    const status = item && statusOf(item);
    if (!item || a.status === status || a.status === 'จำหน่ายแล้ว') return;
    update_('assets', Object.assign(a, { status: status }));
    log_(a.id, who, action, r.no + ' สภาพ ' + status);
  });
}

// รายงานผลการซ่อม อค.05.1 (ครุภัณฑ์) และ อค.05.2 (อาคารสถานที่) ต่อจากงานซ่อมที่อนุมัติแล้ว
// บันทึกผลงานช่างครบแล้วระบบออกเลขรายงาน จากนั้นเจ้าหน้าที่นำผลลงนาม "ทราบ" บนกระดาษมาบันทึกตามลำดับ

const REPORT_CODE = { asset: 'อค.05.1', building: 'อค.05.2' };
const RESULTS = ['ใช้งานได้', 'ใช้งานไม่ได้'];

const dateBetween_ = (value, from, label) => {
  const date = text_(value, label, 10) || now_().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > now_().slice(0, 10) || date < from) throw userError_(label + 'ไม่ถูกต้อง');
  return date;
};
const signed_ = (r) => json_(r.reportSteps, []).some((s) => s.result);

/** ช่างหรือเจ้าหน้าที่บันทึกงาน: กำลังซ่อม หรือ ซ่อมเสร็จ แก้ได้จนกว่ารายงานจะเริ่มลงนาม */
function workRepair_(token, no, input) {
  return updateRepair_(token, no, canWork_, (r, me) => {
    const open = r.status === REPAIR.APPROVED || r.status === REPAIR.WORKING;
    if (!open && !(r.status === REPAIR.DONE && !signed_(r))) throw userError_(r.status === REPAIR.DONE ? 'รายงานผลเริ่มลงนามแล้ว แก้งานซ่อมไม่ได้' : 'บันทึกงานได้หลังอนุมัติแล้ว');
    const done = input.done === 'yes';
    const sent = Array.isArray(input.items) ? input.items : [];
    const items = json_(r.items, []).map((item, i) => {
      const x = sent[i] || {};
      return Object.assign(item, {
        action: text_(x.action, 'การดำเนินการ', 300, done),
        result: done ? oneOf_(x.result, RESULTS, 'ผลการซ่อม') : '',
        cost: number_(x.cost, 'ค่าใช้จ่าย'),
      });
    });
    r.items = JSON.stringify(items);
    r.doneBy = text_(input.doneBy, 'ผู้ดำเนินการ', 150, done);
    r.workNote = text_(input.workNote, 'หมายเหตุ', 1000);
    const costs = items.filter((x) => x.cost !== '');
    r.cost = costs.length ? String(Math.round(costs.reduce((sum, x) => sum + Number(x.cost), 0) * 100) / 100) : '';
    r.status = done ? REPAIR.DONE : REPAIR.WORKING;
    r.doneAt = done ? dateBetween_(input.date, r.createdAt.slice(0, 10), 'วันที่แล้วเสร็จ') : '';

    // รูปหลังซ่อม ส่งมาใหม่จึงแทนที่ของเดิม
    const photos = Array.isArray(input.photos) ? input.photos : [];
    if (photos.length > MAX_PHOTOS) throw userError_('แนบรูปได้ไม่เกิน ' + MAX_PHOTOS + ' รูป');
    if (photos.length) {
      const bytes = photos.map(photoBytes_);
      const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
      r.afterFiles = JSON.stringify(bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', r.no.replace(/\//g, '-') + '-หลัง-' + (i + 1) + '.jpg')).getId()));
    }

    if (done && !r.reportNo) {
      r.reportNo = nextNo_(REPORT_CODE[r.kind], read_('repairs').map((x) => x.reportNo));
      r.reportAt = now_();
    }
    // ผู้ลงนามรายงานคือชุดเดียวกับคำขอ ยกเว้นผู้แจ้ง
    if (done) r.reportSteps = JSON.stringify(json_(r.steps, []).slice(1).map((s) => ({ role: s.role, name: s.name, title: s.title })));
    // เสียเฉพาะรายการที่ยังใช้งานไม่ได้ เมื่อซ่อมเสร็จ
    setAssetStatus_(r, me.email, (x) => (done && x.result === RESULTS[0] ? 'ปกติ' : 'ชำรุด'), done ? 'ซ่อมเสร็จ' : 'อยู่ระหว่างซ่อม');
    return [r.status, items.map((x) => x.action).filter(Boolean).join(', ')];
  });
}

/** บันทึกว่าผู้ลงนามขั้นถัดไปทราบรายงานแล้ว */
function signReport_(token, no, index, input) {
  return updateRepair_(token, no, editRight_, (r, me) => {
    if (r.status !== REPAIR.DONE) throw userError_('ยังไม่มีรายงานผลให้ลงนาม');
    const steps = json_(r.reportSteps, []);
    const next = steps.findIndex((s) => !s.result);
    if (next < 0 || next !== Number(index)) throw userError_('ลำดับเปลี่ยนไปแล้ว กรุณาเปิดรายการใหม่');
    Object.assign(steps[next], { result: 'yes', date: dateBetween_(input.date, r.doneAt, 'วันที่ลงนาม'), note: text_(input.note, 'ความเห็น', 300), by: me.email });
    r.reportSteps = JSON.stringify(steps);
    return ['ลงนามรายงานผล', steps[next].role + ' ' + steps[next].date + (steps[next].note ? ' · ' + steps[next].note : '')];
  });
}

function undoReport_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    const steps = json_(r.reportSteps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 0) throw userError_('ไม่มีขั้นให้ยกเลิก');
    ['result', 'date', 'note', 'by'].forEach((k) => delete steps[last][k]);
    r.reportSteps = JSON.stringify(steps);
    return ['ยกเลิกผลลงนามรายงาน', steps[last].role];
  });
}

// อค.03 ขอเครดิตสินค้า: รวมงานซ่อมที่อนุญาตแล้วและต้องซื้อวัสดุ เสนอลงนามบนกระดาษตามลำดับ แล้วติดตามจนชำระเงิน

const CREDIT = { NEW: 'รอเสนอ', SIGNING: 'รอลงนาม', APPROVED: 'อนุญาตแล้ว', RECEIVED: 'ได้รับของแล้ว', PAID: 'ชำระแล้ว', REJECTED: 'ไม่อนุญาต', CANCELLED: 'ยกเลิก' };
const CREDIT_STEPS = {
  building: ['หัวหน้างานอาคารสถานที่', 'รองผู้อำนวยการกลุ่มบริหารทั่วไป', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'],
  asset: ['หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'],
};

const creditDead_ = (c) => c.status === CREDIT.REJECTED || c.status === CREDIT.CANCELLED;
const creditOpen_ = (c) => c.status === CREDIT.NEW || c.status === CREDIT.SIGNING;
const creditView_ = (c) => Object.assign(clean_(c), { repairs: json_(c.repairs, []), items: json_(c.items, []), steps: json_(c.steps, []) });

/** งานซ่อมที่อนุญาตแล้ว ต้องซื้อวัสดุ และยังไม่อยู่ในใบขอเครดิตที่ยังใช้อยู่ */
function buyable_(r, credits) {
  const approved = [REPAIR.APPROVED, REPAIR.WORKING, REPAIR.DONE].indexOf(r.status) >= 0;
  const buys = r.method === METHODS[1] || json_(r.finding, {}).proposal === PROPOSALS[1];
  return approved && buys && !credits.some((c) => !creditDead_(c) && json_(c.repairs, []).indexOf(r.no) >= 0);
}

/** งานที่ผู้ใช้คนนี้นำไปออกใบขอเครดิตได้ พร้อมวัสดุจากผลตรวจ */
function buyableList_(me) {
  const credits = read_('credits');
  return read_('repairs').filter((r) => canEdit_(me, KIND[r.kind].area) && buyable_(r, credits)).map((r) => ({
    no: r.no, kind: r.kind, buildingId: r.buildingId, room: r.room, detail: r.detail, materials: json_(r.finding, {}).materials || [],
  }));
}

/** งานที่ลงรายการอะไหล่แล้วแต่ยังออกใบไม่ได้ พร้อมเหตุผล ให้เจ้าหน้าที่รู้ว่าติดขั้นไหน */
function waitingList_(me) {
  const credits = read_('credits');
  return read_('repairs').filter((r) => {
    const wanted = r.method === METHODS[1] || (json_(r.finding, {}).materials || []).length;
    const gone = r.status === REPAIR.REJECTED || r.status === REPAIR.CANCELLED;
    const used = credits.some((c) => !creditDead_(c) && json_(c.repairs, []).indexOf(r.no) >= 0);
    return wanted && !gone && !used && canEdit_(me, KIND[r.kind].area) && !buyable_(r, credits);
  }).map((r) => {
    const why = [];
    const proposal = json_(r.finding, {}).proposal;
    if (r.method !== METHODS[1] && proposal !== PROPOSALS[1]) why.push('ผลตรวจเสนอ "' + (proposal || 'ยังไม่ระบุ') + '" ต้องแก้เป็น "' + PROPOSALS[1] + '"');
    if ([REPAIR.APPROVED, REPAIR.WORKING, REPAIR.DONE].indexOf(r.status) < 0) {
      const next = json_(r.steps, []).find((s, i) => i > 0 && !s.result);
      why.push('อค.04 ยังลงนามไม่ครบ' + (next ? ' รอ' + next.role : ''));
    }
    return { no: r.no, buildingId: r.buildingId, room: r.room, why: why.join(' · ') };
  });
}

/** ชื่อและตำแหน่งใต้ลายเซ็น ใช้ชุดเดียวกับที่ตั้งไว้ในลำดับลงนามบันทึกแจ้งซ่อม */
function creditSteps_(kind) {
  const known = signers_('building').concat(signers_('asset'));
  return CREDIT_STEPS[kind].map((role) => {
    const s = known.find((x) => x.role === role) || {};
    return { role: role, name: s.name || '', title: s.title || role };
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
  if (items.some((m) => !(Number(m.qty) > 0) || m.price === '')) throw userError_('ทุกรายการต้องมีจำนวนและราคาต่อหน่วย');
  const total = Math.round(items.reduce((sum, m) => sum + Number(m.qty) * Number(m.price), 0) * 100) / 100;

  let no;
  withLock_(() => {
    const credits = read_('credits');
    const repairs = read_('repairs');
    nos.forEach((n) => {
      const r = repairs.find((x) => x.no === n);
      if (!r || r.kind !== kind || !buyable_(r, credits)) throw userError_(n + ' ยังขอเครดิตไม่ได้ (ต้องอนุญาตแล้ว เสนอซื้อวัสดุ และยังไม่อยู่ในใบอื่น)');
    });
    no = nextNo_('อค.03', credits.map((c) => c.no));
    append_('credits', { no: no, createdAt: now_(), updatedAt: now_(), kind: kind, status: CREDIT.NEW, supplier: supplier, requester: requester,
      repairs: JSON.stringify(nos), items: JSON.stringify(items), total: String(total), steps: JSON.stringify(creditSteps_(kind)) });
    log_(no, me.email, 'ออกใบขอเครดิต', supplier + ' ' + total + ' บาท');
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

// ข้อมูลสมมติของโหมดทดลอง และปุ่มเข้าใช้ตามระดับผู้ใช้
const USERS = [
  [OWNER, 'ผู้ดูแลระบบ', 'ทำได้ทุกอย่าง'],
  ['building@bp-school.ac.th', 'เจ้าหน้าที่อาคารสถานที่', 'แก้อาคารและห้อง'],
  ['asset@bp-school.ac.th', 'หัวหน้างานพัสดุ', 'รับ แก้ ย้ายครุภัณฑ์'],
  ['keeper@bp-school.ac.th', 'ผู้รับผิดชอบอาคาร', 'ดูงานในอาคารที่รับผิดชอบ'],
  ['tech@bp-school.ac.th', 'ช่าง', 'บันทึกงานซ่อมอาคาร'],
  ['director@bp-school.ac.th', 'ผู้บริหาร', 'ดูภาพรวมและงานที่รอลงนาม'],
];

const run = (action, ...args) => {
  const out = JSON.parse(doPost({ postData: { contents: JSON.stringify({ action, args }) } }).text);
  if (out.error) throw new Error(out.error);
  return out.data;
};

function seed() {
  setup();
  const token = newSession_(OWNER, false).token;
  [['building@bp-school.ac.th', 'ครูอาคาร สมมติ', 'เจ้าหน้าที่', 'อาคารสถานที่'], ['asset@bp-school.ac.th', 'ครูพัสดุ สมมติ', 'หัวหน้างาน', 'พัสดุ'], ['keeper@bp-school.ac.th', 'ครูประจำอาคาร สมมติ', 'ผู้รับผิดชอบ', 'อาคารสถานที่'], ['director@bp-school.ac.th', 'ผู้บริหาร สมมติ', 'ผู้บริหาร', 'ทุกสาย'], ['tech@bp-school.ac.th', 'ช่าง สมมติ', 'ช่าง', 'อาคารสถานที่']]
    .forEach(([email, name, role, area]) => run('saveStaff', token, { email, name, role, area }));
  appendAll_('types', [['01-001', 'ครุภัณฑ์สำนักงาน', 'โต๊ะครู', 'ตัว', '3', '12'], ['01-014', 'ครุภัณฑ์สำนักงาน', 'เครื่องปรับอากาศ', 'เครื่อง', '8', '10'], ['02-007', 'ครุภัณฑ์การศึกษา', 'โทรทัศน์', 'เครื่อง', '5', '8']]
    .map(([code, group, name, unit, minLife, maxLife]) => ({ code, group, name, unit, minLife, maxLife })));
  let db;
  for (const [name, floors] of [['อาคาร ก', '4'], ['อาคาร ข', '3'], ['หอประชุม', '2']]) {
    db = run('saveBuilding', token, { name, type: 'อาคารเรียน', floors, fy: '2540', area: '1200', structure: { ฐานราก: 'คอนกรีตเสริมเหล็ก', วัสดุมุง: 'กระเบื้องลอนคู่' }, systems: { ไฟฟ้า: '3 เฟส', ป้องกันอัคคีภัย: 'ถังดับเพลิง' } });
  }
  const buildingId = db.buildings[0].id;
  for (const [number, name, floor] of [['111', 'ห้องเรียน', '1'], ['112', 'ห้องพักครู', '1'], ['121', 'ห้องปฏิบัติการคอมพิวเตอร์', '2']]) run('saveRoom', token, { buildingId, number, name, floor, unit: 'กลุ่มสาระสมมติ' });
  const add = (typeCode, room, fy, count, price, life) => run('receiveAssets', token, { typeCode, buildingId, room, fy, count, price, life, acquired: Number(fy) - 544 + '-11-01' });
  add('01-014', '111', '2566', '2', '25000', '10');
  add('02-007', '111', '2568', '1', '12000', '8');
  add('01-001', '112', '2569', '6', '3500', '10');
  for (const [kind, roles] of Object.entries(DEFAULT_STEPS)) {
    run('saveSigners', token, kind, roles.map((role, i) => ({ role, title: role, name: ['นางสมมติ ตรวจสอบ', 'นายสมมติ หัวหน้า', 'นางสมมติ รองฯ', 'นายสมมติ ผู้อำนวยการ'][i] })));
  }
  const who = { email: 'teacher@bp-school.ac.th', name: 'นางสาวตัวอย่าง ใจดี', position: 'ครู', department: 'กลุ่มสาระการเรียนรู้ภาษาไทย', phone: '000 000 0000', buildingId, urgency: 'ปกติ' };
  const teacher = newUserSession_(who.email).token;
  const aircon = run('getRoomAssets', buildingId, '111')[0];
  run('submitRepair', teacher, { ...who, kind: 'asset', room: '111', items: [{ id: aircon.id, symptom: 'เปิดแล้วไม่เย็น มีน้ำหยด' }], urgency: 'เร่งด่วน' });
  const roof = run('submitRepair', teacher, { ...who, kind: 'building', room: '112', category: 'หลังคา', items: [{ name: 'ฝ้าเพดาน', point: 'กลางห้อง', symptom: 'ฝนตกแล้วน้ำรั่ว' }] }).no;
  const today = now_().slice(0, 10);
  [1, 2, 3, 4].forEach((i) => run('signStep', token, roof, i, { result: 'yes', date: today }));
  run('workRepair', token, roof, { done: 'yes', doneBy: 'ช่างสมมติ', items: [{ action: 'เปลี่ยนแผ่นฝ้าและอุดรอยรั่ว', result: 'ใช้งานได้', cost: '600' }] });
  run('saveDuty', token, { buildingId, fy: String(db.fy), email: 'keeper@bp-school.ac.th', basis: 'ได้รับมอบหมาย' });
}
if (!data.sheets[TABLES.staff[0]]) {
  let n = 1;
  random = () => (n = (n * 48271) % 2147483647) / 2147483647;
  seed();
  random = Math.random;
  save();
}

return {
  users: USERS,
  lastCode: () => lastCode,
  post: (body) => { const out = JSON.parse(doPost({ postData: { contents: body } }).text); save(); return out; },
  signIn: (email) => newSession_(email, false),
  reset: () => { try { memory.removeItem(STORE_KEY); } catch (e) { /* ไม่มีที่เก็บ */ } },
};
}
