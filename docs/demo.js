// ไฟล์นี้สร้างด้วย npm run demo ห้ามแก้ตรง ๆ ใช้เฉพาะเมื่อยังไม่ได้ใส่ API_URL
function createDemo() {
// จำลองบริการของ Apps Script ในเบราว์เซอร์ สำหรับโหมดทดลองเท่านั้น ข้อมูลอยู่ในเครื่องของผู้ลอง
const STORE_KEY = 'schoolcare-demo-1';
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
const CacheService = { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) };
const LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) };
const Session = { getEffectiveUser: () => ({ getEmail: () => OWNER }) };
const DriveApp = { createFolder: () => ({ getId: () => 'demo' }) };
const MailApp = { sendEmail() { throw new Error('โหมดทดลองไม่ส่งอีเมล'); } };
const ContentService = { MimeType: {}, createTextOutput: (text) => ({ text, setMimeType() { return this; } }) };
const Utilities = {
  getUuid: () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (Math.random() * 16) >> (c / 4)).toString(16)),
  // ไม่ใช่การเข้ารหัสจริง ใช้แค่ให้โหมดทดลองทำงาน
  computeHmacSha256Signature: (t, k) => { let h = 5381; for (const c of k + t) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; },
  base64EncodeWebSafe: (h) => 'demo' + h.toString(36),
  formatDate: (d) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' '),
};

// ระบบหลังบ้าน School Care: หน้าเว็บอยู่บน GitHub Pages (docs/) และเรียกเข้ามาทาง doPost
//
// ลิงก์นี้เปิดสาธารณะ ใครก็เรียกได้ ทุกคำสั่งจึงต้องตรวจสิทธิ์เอง
// ระยะแรกมีเฉพาะคำสั่งของเจ้าหน้าที่ ทุกคำสั่งที่อ่านหรือแก้ข้อมูลต้องมี token

// เป็นฟังก์ชันเพราะ Apps Script โหลดไฟล์ทีละไฟล์ ค่าที่อ้างถึงไฟล์อื่นจึงต้องอ่านตอนใช้งาน
function actions_() {
  return {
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
  if (book.getSheetByName(name)) return;
  const sheet = book.insertSheet(name);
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
  const email = checkStaffEmail_(value);
  const cache = CacheService.getScriptCache();
  // กันผู้อื่นพิมพ์อีเมลเจ้าหน้าที่แล้วกดส่งรหัสรัวๆ
  withLock_(() => {
    const sent = (JSON.parse(cache.get('sent-' + email)) || []).filter((at) => at > Date.now() - 3600000);
    if (sent.length && sent[sent.length - 1] > Date.now() - 60000) throw userError_('เพิ่งส่งรหัสไปที่อีเมลนี้ กรุณารอ 1 นาทีก่อนขอรหัสใหม่');
    if (sent.length >= CODES_PER_HOUR) throw userError_('อีเมลนี้ขอรหัสครบ ' + CODES_PER_HOUR + ' ครั้งใน 1 ชั่วโมงแล้ว กรุณารอ หรือให้ผู้ดูแลระบบตั้งรหัสผ่านให้');
    cache.put('sent-' + email, JSON.stringify(sent.concat(Date.now())), 3600);
  });
  const challenge = Utilities.getUuid();
  const code = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 100000000).padStart(8, '0');
  cache.put('code-' + challenge, JSON.stringify({ email: email, code: code, tries: CODE_TRIES }), CODE_MINUTES * 60);
  MailApp.sendEmail({
    to: email, name: SENDER, subject: 'รหัสเข้าส่วนเจ้าหน้าที่ School Care',
    body: 'รหัสของท่านคือ ' + code + '\n\nใช้ได้ ' + CODE_MINUTES + ' นาที ห้ามบอกรหัสนี้กับผู้อื่น\nหากท่านไม่ได้ขอรหัส ไม่ต้องทำอะไร',
  });
  return challenge;
}

/** newKey คือรหัสผ่านใหม่ที่ตั้งพร้อมกับการยืนยันอีเมล */
function staffVerifyCode_(challenge, code, newKey, remember) {
  const key = 'code-' + String(challenge);
  const cache = CacheService.getScriptCache();
  // ล็อกเพื่อให้นับจำนวนครั้งที่ลองได้ถูกต้องแม้ยิงเข้ามาพร้อมกัน
  const email = withLock_(() => {
    const saved = JSON.parse(cache.get(key));
    if (!saved) return '';
    if (saved.code === String(code)) { cache.remove(key); return saved.email; }
    saved.tries -= 1;
    if (saved.tries > 0) cache.put(key, JSON.stringify(saved), CODE_MINUTES * 60); else cache.remove(key);
    return '';
  });
  if (!email) throw userError_('รหัสไม่ถูกต้องหรือหมดอายุ ถ้าลองหลายครั้งแล้ว กรุณาขอรหัสใหม่');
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
  const counts = {};
  read_('assets').forEach((a) => {
    const c = counts[a.buildingId] || (counts[a.buildingId] = { total: 0, bad: 0 });
    c.total += 1;
    if (a.status !== GOOD) c.bad += 1;
  });
  return {
    me: Object.assign({ password: mine ? (mine.given ? 'given' : 'own') : 'none', editBuildings: canEdit_(me, AREA.BUILDING), editAssets: canEdit_(me, AREA.ASSET), manageDuties: canManage_(me, AREA.BUILDING), manageStaff: manager }, me),
    fy: fiscalYear_(),
    buildings: read_('buildings').map(clean_),
    rooms: read_('rooms').map(clean_),
    types: read_('types').map(clean_),
    counts: counts,
    staff: manager ? read_('staff').map((x) => Object.assign(clean_(x), me.owner ? { hasPassword: !!password_(x.email.toLowerCase()) } : {})) : null,
    duties: read_('duties').map(clean_),
    people: read_('staff').map((x) => ({ email: x.email.toLowerCase(), name: x.name })),
    lists: { roles: ROLES, areas: AREAS, basis: BASIS, statuses: ASSET_STATUS },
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

/** input = { q, buildingId, room, typeCode, status, page } */
function findAssets_(token, input) {
  requireStaff_(token);
  const f = input || {};
  const q = String(f.q || '').trim().toLowerCase();
  const list = read_('assets').filter((a) => (!f.buildingId || a.buildingId === f.buildingId) && (!f.room || a.room === f.room)
    && (!f.typeCode || a.typeCode === f.typeCode) && (!f.status || a.status === f.status)
    && (!q || (a.code + ' ' + a.oldCode + ' ' + a.name).toLowerCase().indexOf(q) >= 0));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(Math.max(Number(f.page) || 1, 1), pages);
  return { total: list.length, page: page, pages: pages, items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(clean_) };
}

function getAsset_(token, id) {
  requireStaff_(token);
  const a = findAsset_(id);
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

// ข้อมูลสมมติของโหมดทดลอง และปุ่มเข้าใช้ตามระดับผู้ใช้
const USERS = [
  [OWNER, 'ผู้ดูแลระบบ', 'ทำได้ทุกอย่าง'],
  ['building@bp-school.ac.th', 'เจ้าหน้าที่อาคารสถานที่', 'แก้อาคารและห้อง'],
  ['asset@bp-school.ac.th', 'หัวหน้างานพัสดุ', 'รับ แก้ ย้ายครุภัณฑ์'],
  ['keeper@bp-school.ac.th', 'ผู้รับผิดชอบอาคาร', 'ดูได้อย่างเดียว'],
];

const run = (action, ...args) => {
  const out = JSON.parse(doPost({ postData: { contents: JSON.stringify({ action, args }) } }).text);
  if (out.error) throw new Error(out.error);
  return out.data;
};

function seed() {
  setup();
  const token = newSession_(OWNER, false).token;
  [['building@bp-school.ac.th', 'ครูอาคาร สมมติ', 'เจ้าหน้าที่', 'อาคารสถานที่'], ['asset@bp-school.ac.th', 'ครูพัสดุ สมมติ', 'หัวหน้างาน', 'พัสดุ'], ['keeper@bp-school.ac.th', 'ครูประจำอาคาร สมมติ', 'ผู้รับผิดชอบ', 'อาคารสถานที่']]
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
  run('saveDuty', token, { buildingId, fy: String(db.fy), email: 'keeper@bp-school.ac.th', basis: 'ได้รับมอบหมาย' });
}
if (!data.sheets[TABLES.staff[0]]) { seed(); save(); }

return {
  users: USERS,
  post: (body) => { const out = JSON.parse(doPost({ postData: { contents: body } }).text); save(); return out; },
  signIn: (email) => newSession_(email, false),
  reset: () => { try { memory.removeItem(STORE_KEY); } catch (e) { /* ไม่มีที่เก็บ */ } },
};
}
