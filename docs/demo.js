// ไฟล์นี้สร้างด้วย npm run demo ห้ามแก้ตรง ๆ ใช้เฉพาะเมื่อยังไม่ได้ใส่ API_URL
function createDemo() {
// จำลองบริการของ Apps Script ในเบราว์เซอร์ สำหรับโหมดทดลองเท่านั้น ข้อมูลอยู่ในเครื่องของผู้ลอง
const STORE_KEY = 'schoolcare-demo-11';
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
    getMaxColumns: () => Infinity,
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
const fileOf = (id) => ({ getId: () => id, getBlob: () => ({ getBytes: () => data.files[id] }), setTrashed() { delete data.files[id]; } });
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
// ผู้แจ้งทั่วไปใช้ได้เฉพาะคำสั่งแจ้งซ่อม และยื่นเรื่องเมื่อได้รับสิทธิ์ คำสั่งของเจ้าหน้าที่ต้องมี token

// เป็นฟังก์ชันเพราะ Apps Script โหลดไฟล์ทีละไฟล์ ค่าที่อ้างถึงไฟล์อื่นจึงต้องอ่านตอนใช้งาน
function actions_() {
  return {
    // ผู้แจ้งทั่วไป
    getPlaces: getPlaces_, getRoomAssets: getRoomAssets_, scanAsset: scanAsset_, scanRoom: scanRoom_,
    userRequestCode: userRequestCode_, userVerifyCode: userVerifyCode_, submitRepair: submitRepair_, getMyRepairs: getMyRepairs_, getAllRepairs: getAllRepairs_,
    getRequests: getRequests_, submitRequest: submitRequest_, cancelRequest: cancelRequest_,
    // เจ้าหน้าที่
    getRepair: getRepair_, getRepairPhoto: getRepairPhoto_, planRepair: planRepair_, saveFinding: saveFinding_, removeTech: removeTech_,
    saveCredit: saveCredit_, markCreditPrinted: markCreditPrinted_, signCredit: signCredit_, undoCredit: undoCredit_, advanceCredit: advanceCredit_, priceCredit: priceCredit_, cancelCredit: cancelCredit_, markPrinted: markPrinted_,
    signStep: signStep_, undoStep: undoStep_, cancelRepair: cancelRepair_, workRepair: workRepair_, signReport: signReport_, undoReport: undoReport_, saveSigners: saveSigners_,
    staffSignIn: staffSignIn_, staffRequestCode: staffRequestCode_, staffVerifyCode: staffVerifyCode_,
    staffChangePassword: staffChangePassword_, staffSetPassword: staffSetPassword_,
    staffLoad: staffLoad_, saveStaff: saveStaff_, removeStaff: removeStaff_, saveDuty: saveDuty_, removeDuty: removeDuty_,
    saveGrant: saveGrant_, removeGrant: removeGrant_, returnRequest: returnRequest_,
    saveBuilding: saveBuilding_, saveRoom: saveRoom_,
    findAssets: findAssets_, getAsset: getAsset_, receiveAssets: receiveAssets_, saveAsset: saveAsset_, moveAsset: moveAsset_,
    // เอกสาร ลงนามออนไลน์ แฟ้ม และการแจ้งเตือน
    getDoc: getDoc_, markDocPrinted: markDocPrinted_, signDoc: signDoc_, undoDoc: undoDoc_, cancelDoc: cancelDoc_, submitDoc: submitDoc_, approveStep: approveStep_, getSignatures: getSignatures_,
    saveOnline: saveOnline_, saveSignature: saveSignature_, savePaper: savePaper_, markPaperPrinted: markPaperPrinted_, getNotices: getNotices_, readNotices: readNotices_, saveMailPrefs: saveMailPrefs_, getPhoto: getPhoto_,
    // บำรุงรักษา อค.06
    getPlan: getPlan_, assignPlan: assignPlan_, getCheckForm: getCheckForm_, saveCheck: saveCheck_, removeCheck: removeCheck_, getChecks: getChecks_, saveTemplate: saveTemplate_, removeTemplate: removeTemplate_, createMaintDoc: createMaintDoc_,
    // ปรับปรุงอาคาร อค.02
    saveReno: saveReno_, workReno: workReno_, acceptReno: acceptReno_,
    // จำหน่าย อค.07 เปลี่ยนตัวใหม่ และเคลื่อนย้าย
    getDisposal: getDisposal_, createDisposal: createDisposal_, nextDisposal: nextDisposal_, saveOrder: saveOrder_, finishDisposal: finishDisposal_, reportDisposal: reportDisposal_, replaceAsset: replaceAsset_, createMove: createMove_,
    // ตรวจพัสดุประจำปี ตรวจอาคาร และคำของบ
    getSurvey: getSurvey_, getSurveyRoom: getSurveyRoom_, saveSurvey: saveSurvey_, reopenSurvey: reopenSurvey_, getSurveyForms: getSurveyForms_,
    getBuildingFile: getBuildingFile_, saveInspection: saveInspection_, repairFromInspection: repairFromInspection_, saveBuildingPhoto: saveBuildingPhoto_, saveNeed: saveNeed_, saveImprovement: saveImprovement_, getNeeds: getNeeds_, getBuildingSummary: getBuildingSummary_,
    // รายงาน แบบ พ. และประวัติเดิม
    getStats: getStats_, getAssetForms: getAssetForms_, getDepreciation: getDepreciation_, importOldRepairs: importOldRepairs_,
  };
}

function doGet() { return ContentService.createTextOutput('School Care'); }

function doPost(e) {
  let out;
  rows_ = {};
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
  return Math.max(price - price * months / (life * 12), 1).toFixed(2); // ตรงกับค่าเสื่อมในแบบ พ.8-1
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
  const names = q ? read_('rooms').reduce((o, r) => { o[r.buildingId + '/' + r.number] = r.name; return o; }, {}) : {};
  const list = read_('assets').filter((a) => can(a.buildingId, a.room) && (!f.buildingId || a.buildingId === f.buildingId) && (!f.room || a.room === f.room)
    && (!f.typeCode || a.typeCode === f.typeCode) && (!f.status || a.status === f.status)
    && (!q || [a.code, a.oldCode, a.name, a.machineNo, a.room, names[a.buildingId + '/' + a.room]].join(' ').toLowerCase().indexOf(q) >= 0));
  // เลขครุภัณฑ์อาจลงท้ายด้วยห้องเดิม ค้นด้วยเลขห้องจึงให้ของที่อยู่ในห้องนั้นจริงขึ้นก่อน
  if (q) list.sort((a, b) => (b.room.toLowerCase() === q) - (a.room.toLowerCase() === q));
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
    brand: text_(input.brand, 'ยี่ห้อ/รุ่น', 100), spec: text_(input.spec, 'ลักษณะ', 200), machineNo: text_(input.machineNo, 'รหัสเครื่อง', 30), seller: text_(input.seller, 'ผู้ขาย', 150),
    sellerAddress: text_(input.sellerAddress, 'ที่อยู่ผู้ขาย', 200), sellerPhone: text_(input.sellerPhone, 'โทรผู้ขาย', 30), budget: text_(input.budget, 'ประเภทงบประมาณ', 100),
    method: text_(input.method, 'วิธีการที่ได้มา', 100), docNo: text_(input.docNo, 'เลขที่เอกสาร', 100),
  };
}

/** รับครุภัณฑ์ใหม่หลายชิ้นในครั้งเดียว ออกเลขต่อจากเลขล่าสุดของชนิดและปีงบเดียวกัน */
function receiveAssets_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  return withLock_(() => addAssets_(me, input));
}

/** ออกเลขและลงทะเบียน ต้องเรียกภายใน withLock_ */
function addAssets_(me, input) {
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
}

function saveAsset_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  withLock_(() => {
    const old = findAsset_(input.id);
    const next = Object.assign({}, old, details_(input), { status: oneOf_(input.status, ASSET_STATUS, 'สภาพ') });
    const changed = Object.keys(details_({ name: '-' })).concat('status').filter((k) => next[k] !== old[k]);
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
  return set.length ? set.map((s) => ({ role: s.role, name: s.name, title: s.title, email: s.email })) : DEFAULT_STEPS[kind].map((role) => ({ role: role, name: '', title: role }));
}

function saveSigners_(token, kind, list) {
  if (!KIND[kind]) throw userError_('ไม่รู้จักชนิดเอกสาร');
  const me = requireStaff_(token);
  if (!canManage_(me, KIND[kind].area)) throw userError_('เฉพาะหัวหน้างาน' + KIND[kind].area + 'ที่ตั้งลำดับลงนามได้');
  if (!Array.isArray(list) || !list.length || list.length > 10) throw userError_('ลำดับลงนามต้องมี 1 ถึง 10 ขั้น');
  const rows = list.map((s, i) => ({ kind: kind, order: String(i + 1), role: text_(s.role, 'ขั้นลงนาม', 100, true), name: text_(s.name, 'ชื่อ-สกุล', 100), title: text_(s.title, 'ตำแหน่ง', 150), email: s.email ? checkStaffEmail_(s.email) : '' }));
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
    .map((no) => no.slice(prefix.length, -suffix.length)).filter((n) => /^\d+$/.test(n)) // อค.07 กับ อค.07.1 นับแยกกัน
    .reduce((max, n) => Math.max(max, Number(n)), 0);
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
    addRepair_(r, items, bytes, all);
  });
  notify_(r, building.name);
  return { no: r.no };
}

/** ออกเลขและบันทึกงานแจ้งซ่อม ต้องเรียกภายใน withLock_ */
function addRepair_(r, items, bytes, all) {
  const email = r.email;
  r.no = nextRepairNo_(r.kind, all);
  r.createdAt = r.updatedAt = now_();
  const folder = bytes.length && DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  r.files = JSON.stringify(bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', r.no.replace(/\//g, '-') + '-' + (i + 1) + '.jpg')).getId()));
  // ผู้แจ้งเป็นคนส่งเอง ขั้นแรกจึงเสร็จทันที
  r.steps = JSON.stringify([{ role: 'ผู้แจ้ง', name: r.name, title: r.position, result: 'yes', date: r.createdAt.slice(0, 10), by: email }].concat(signers_(r.kind)));
  append_('repairs', r);
  log_(r.no, email, 'แจ้งซ่อม', r.detail);
  items.filter((x) => x.id).forEach((x) => log_(x.id, email, 'แจ้งซ่อม', r.no + ' ' + x.symptom));
}

/** แจ้งเจ้าหน้าที่ของสายงานทางอีเมล ส่งไม่ได้ก็ไม่ให้การแจ้งล้มเหลว */
function notify_(r, buildingName) {
  try {
    const to = read_('staff').filter((s) => (s.role === ROLE.HEAD || s.role === ROLE.OFFICER) && s.area === KIND[r.kind].area && wantsMail_(s.email, 'job')).map((s) => s.email);
    if (!to.length) return;
    MailApp.sendEmail({ to: to.join(','), name: SENDER, subject: 'แจ้งซ่อม ' + r.no + (r.urgency === 'เร่งด่วน' ? ' (เร่งด่วน)' : ''),
      body: r.name + ' แจ้งซ่อม ' + buildingName + (r.room ? ' ห้อง ' + r.room : '') + '\n' + r.detail + '\n\nเข้าส่วนเจ้าหน้าที่เพื่อดำเนินการ' });
  } catch (e) {
    console.error(e.stack || e);
  }
}

/** ข้อมูลงานที่ผู้แจ้งทั่วไปเห็นได้ ไม่มีเบอร์โทร อีเมล และรูป */
function openRepairs_(list) {
  const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
  return list.map((r) => {
    const waiting = json_(r.steps, []).find((s) => !s.result);
    return { no: r.no, createdAt: r.createdAt, status: r.status, place: (names[r.buildingId] || '') + (r.room ? ' ห้อง ' + r.room : ''), detail: r.detail, waiting: r.status === REPAIR.SIGNING && waiting ? waiting.role : '',
      name: r.name, department: r.department, urgency: r.urgency };
  });
}

/** เฉพาะงานของผู้ที่ยืนยันอีเมลแล้ว */
function getMyRepairs_(token) {
  const email = requireUser_(token);
  return openRepairs_(read_('repairs').filter((r) => r.email === email).reverse().slice(0, 50));
}

/** อค.04 เป็นข้อมูลเปิดเผยในโรงเรียน ทุกคนที่ยืนยันอีเมลแล้วดูได้ทุกงาน แยกตามปีงบประมาณ */
function getAllRepairs_(token, fy) {
  requireUser_(token);
  const all = read_('repairs');
  const now = String(fiscalYear_());
  const year = /^25\d\d$/.test(String(fy)) ? String(fy) : now;
  const list = all.filter((r) => String(fiscalYear_(r.createdAt)) === year);
  return { fy: year, years: Array.from(new Set([now].concat(all.map((r) => String(fiscalYear_(r.createdAt)))))).sort().reverse(), total: list.length, list: openRepairs_(list.reverse().slice(0, 1000)) };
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
    const materials = (Array.isArray(input.materials) ? input.materials : []).filter((m) => String(m.name || '').trim()).map((m) => ({
      name: text_(m.name, 'รายการวัสดุ', 150), qty: number_(m.qty, 'จำนวน'), unit: text_(m.unit, 'หน่วย', 30),
    }));
    if (materials.length > 10) throw userError_('รายการวัสดุได้ไม่เกิน 10 รายการ');
    const finding = {
      cause: input.cause ? oneOf_(input.cause, CAUSES, 'สาเหตุ') : '',
      detail: text_(input.detail, 'ผลตรวจ', 500, true),
      proposal: oneOf_(input.proposal, PROPOSALS, 'วิธีซ่อมที่เสนอ'),
      materials: materials,
      date: dateBetween_(input.date, r.createdAt.slice(0, 10), 'วันที่ตรวจ'),
    };
    if (r.kind !== 'asset' && finding.proposal === PROPOSALS[3]) throw userError_('เสนอจำหน่ายใช้กับครุภัณฑ์เท่านั้น');
    r.finding = JSON.stringify(finding);
    return ['ผลตรวจหน้างาน', finding.proposal];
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
  const out = updateRepair_(token, no, editRight_, (r, me) => repairSign_(r, me, index, input));
  mailNext_(no);
  return out;
}

/** ลงผลขั้นถัดไปของเอกสารทุกชนิด online = ผู้ลงนามกดเอง ใช้เวลาปัจจุบัน คืน { step, yes, last } */
function takeStep_(steps, me, index, input, dated, online) {
  const next = steps.findIndex((s) => !s.result);
  if (next < 0 || next !== Number(index)) throw userError_('ลำดับเปลี่ยนไปแล้ว กรุณาเปิดรายการใหม่');
  const yes = input.result === 'yes';
  if (!yes && input.result !== 'no') throw userError_('กรุณาเลือกผลการลงนาม');
  const date = online ? now_().slice(0, 10) : dated(input.date);
  Object.assign(steps[next], { result: input.result, date: date, note: text_(input.note, 'หมายเหตุ', 300, !yes), by: me.email }, online ? { online: true, at: now_() } : {});
  return { step: steps[next], yes: yes, last: next === steps.length - 1 };
}

const signDate_ = (from) => (value) => {
  const date = text_(value, 'วันที่ลงนาม', 10, true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > now_().slice(0, 10) || date < from.slice(0, 10)) throw userError_('วันที่ลงนามต้องอยู่ระหว่างวันที่แจ้งถึงวันนี้');
  return date;
};
const stepText_ = (s) => s.role + ' ' + s.date + (s.online ? ' (กดในระบบ)' : '') + (s.note ? ' · ' + s.note : '');
const clearStep_ = (s) => { ['result', 'date', 'note', 'by', 'online', 'at'].forEach((k) => delete s[k]); };

function repairSign_(r, me, index, input, online) {
  if (!isOpen_(r)) throw userError_('รายการนี้ลงนามครบหรือปิดแล้ว');
  const steps = json_(r.steps, []);
  const done = takeStep_(steps, me, index, input, signDate_(r.createdAt), online);
  r.steps = JSON.stringify(steps);
  r.status = !done.yes ? REPAIR.REJECTED : done.last ? REPAIR.APPROVED : REPAIR.SIGNING;
  if (r.status === REPAIR.APPROVED) setAssetStatus_(r, me.email, () => 'ชำรุด', 'อนุญาตให้ซ่อม');
  return [done.yes ? 'ลงนามแล้ว' : 'ไม่อนุญาต', stepText_(done.step)];
}

/** ยกเลิกผลขั้นล่าสุดเมื่อกดผิด ทำได้ก่อนเริ่มซ่อม */
function undoStep_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    const steps = json_(r.steps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 1 || [REPAIR.SIGNING, REPAIR.APPROVED, REPAIR.REJECTED].indexOf(r.status) < 0) throw userError_('ไม่มีขั้นให้ยกเลิก');
    const role = steps[last].role;
    clearStep_(steps[last]);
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
  const out = updateRepair_(token, no, canWork_, (r, me) => {
    const open = r.status === REPAIR.APPROVED || r.status === REPAIR.WORKING;
    if (!open && !(r.status === REPAIR.DONE && !signed_(r))) throw userError_(r.status === REPAIR.DONE ? 'รายงานผลเริ่มลงนามแล้ว แก้งานซ่อมไม่ได้' : 'บันทึกงานได้หลังได้รับอนุญาตแล้ว');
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
    if (done) r.reportSteps = JSON.stringify(json_(r.steps, []).slice(1).map((s) => ({ role: s.role, name: s.name, title: s.title, email: s.email })));
    // เสียเฉพาะรายการที่ยังใช้งานไม่ได้ เมื่อซ่อมเสร็จ
    setAssetStatus_(r, me.email, (x) => (done && x.result === RESULTS[0] ? 'ปกติ' : 'ชำรุด'), done ? 'ซ่อมเสร็จ' : 'อยู่ระหว่างซ่อม');
    return [r.status, items.map((x) => x.action).filter(Boolean).join(', ')];
  });
  if (out.repair.reportNo) mailNext_(out.repair.reportNo);
  return out;
}

/** บันทึกว่าผู้ลงนามขั้นถัดไปทราบรายงานแล้ว */
function signReport_(token, no, index, input) {
  const out = updateRepair_(token, no, editRight_, (r, me) => reportSign_(r, me, index, input));
  mailNext_(out.repair.reportNo);
  return out;
}

function reportSign_(r, me, index, input, online) {
  if (r.status !== REPAIR.DONE) throw userError_('ยังไม่มีรายงานผลให้ลงนาม');
  const steps = json_(r.reportSteps, []);
  const done = takeStep_(steps, me, index, { result: 'yes', date: input.date, note: input.note }, (d) => dateBetween_(d, r.doneAt, 'วันที่ลงนาม'), online);
  r.reportSteps = JSON.stringify(steps);
  return ['ลงนามรายงานผล', stepText_(done.step)];
}

function undoReport_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    const steps = json_(r.reportSteps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 0) throw userError_('ไม่มีขั้นให้ยกเลิก');
    clearStep_(steps[last]);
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

const repairAllowed_ = (r) => [REPAIR.APPROVED, REPAIR.WORKING, REPAIR.DONE].indexOf(r.status) >= 0;

/** ลงรายการอะไหล่หรือเสนอซื้อแล้วออกใบได้เลย ไม่ต้องรอ อค.04 (ผอ. จะอนุญาต อค.03 ได้หลัง อค.04 เท่านั้น) */
function buyable_(r, credits) {
  const finding = json_(r.finding, {});
  const buys = r.method === METHODS[1] || finding.proposal === PROPOSALS[1] || ((finding.materials || []).length && finding.proposal !== PROPOSALS[3]);
  const gone = r.status === REPAIR.REJECTED || r.status === REPAIR.CANCELLED;
  return Boolean(buys) && !gone && !credits.some((c) => !creditDead_(c) && json_(c.repairs, []).indexOf(r.no) >= 0);
}

/** งานที่ผู้ใช้คนนี้นำไปออกใบขอเครดิตได้ พร้อมวัสดุจากผลตรวจ */
function buyableList_(me) {
  const credits = read_('credits');
  return read_('repairs').filter((r) => canEdit_(me, KIND[r.kind].area) && buyable_(r, credits)).map((r) => ({
    no: r.no, kind: r.kind, buildingId: r.buildingId, room: r.room, detail: r.detail, materials: json_(r.finding, {}).materials || [],
  }));
}

/** ชื่อและตำแหน่งใต้ลายเซ็น ใช้ชุดเดียวกับที่ตั้งไว้ในลำดับลงนามบันทึกแจ้งซ่อม */
const creditSteps_ = (kind) => stepsFor_(CREDIT_STEPS[kind]);

function stepsFor_(roles) {
  const known = signers_('building').concat(signers_('asset'));
  return roles.map((role) => {
    const s = known.find((x) => x.role === role && x.name) || known.find((x) => x.role === role) || {};
    return { role: role, name: s.name || '', title: s.title || role, email: s.email || '' };
  });
}

/** ยอดรวม ว่างไว้ถ้าร้านยังไม่ได้ระบุราคาครบทุกรายการ */
function creditTotal_(items) {
  if (items.some((m) => m.price === '')) return '';
  return String(Math.round(items.reduce((sum, m) => sum + Number(m.qty) * Number(m.price), 0) * 100) / 100);
}

/** ราคาที่ร้านระบุ กรอกหรือแก้ได้จนกว่าจะชำระเงิน */
function priceCredit_(token, no, input) {
  return updateCredit_(token, no, (c) => {
    if (creditDead_(c) || c.status === CREDIT.PAID) throw userError_('ใบนี้ชำระแล้วหรือปิดแล้ว แก้ราคาไม่ได้');
    const items = json_(c.items, []);
    items.forEach((m, i) => { m.price = number_(input['price' + i], 'ราคาต่อหน่วย'); });
    c.items = JSON.stringify(items);
    c.total = creditTotal_(items);
    return ['ราคาจากร้าน', c.total ? c.total + ' บาท' : 'ยังไม่ครบทุกรายการ'];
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
  if (items.some((m) => !(Number(m.qty) > 0))) throw userError_('ทุกรายการต้องมีจำนวน');
  const total = creditTotal_(items);

  let no;
  let request = null;
  withLock_(() => {
    if (input.requestId) request = takeRequest_(me, input.requestId, 'credit');
    const credits = read_('credits');
    const repairs = read_('repairs');
    nos.forEach((n) => {
      const r = repairs.find((x) => x.no === n);
      if (!r || r.kind !== kind || !buyable_(r, credits)) throw userError_(n + ' ยังขอเครดิตไม่ได้ (ต้องมีรายการอะไหล่หรือเสนอซื้อ และยังไม่อยู่ในใบอื่น)');
    });
    no = nextNo_('อค.03', credits.map((c) => c.no));
    append_('credits', { no: no, createdAt: now_(), updatedAt: now_(), kind: kind, status: CREDIT.NEW, supplier: supplier, requester: requester,
      repairs: JSON.stringify(nos), items: JSON.stringify(items), total: total, steps: JSON.stringify(creditSteps_(kind)) });
    log_(no, me.email, 'ออกใบขอเครดิต', supplier + (total && ' ' + total + ' บาท'));
    linkRequest_(me, request, no);
  });
  mailRequester_(request, 'รับเรื่องแล้ว', '');
  return Object.assign(staffLoad_(token), { created: no });
}

/** แก้ใบขอเครดิตใต้ล็อก change(c) คืนข้อความลงประวัติ */
function updateCredit_(token, no, change, allowed) {
  const me = requireStaff_(token);
  withLock_(() => {
    const c = read_('credits').find((x) => x.no === String(no));
    if (!c) throw userError_('ไม่พบใบขอเครดิต');
    if (!(allowed ? allowed(me) : canEdit_(me, KIND[c.kind].area))) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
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
  const out = updateCredit_(token, no, (c, me) => creditSign_(c, me, index, input));
  mailNext_(no);
  return out;
}

function creditSign_(c, me, index, input, online) {
  if (!creditOpen_(c)) throw userError_('ใบนี้ลงนามครบหรือปิดแล้ว');
  const steps = json_(c.steps, []);
  const done = takeStep_(steps, me, index, input, (d) => dateBetween_(d, c.createdAt.slice(0, 10), 'วันที่ลงนาม'), online);
  if (done.yes && done.last) {
    const repairs = read_('repairs');
    const waiting = json_(c.repairs, []).filter((n) => !repairs.some((r) => r.no === n && repairAllowed_(r)));
    if (waiting.length) throw userError_('ผู้อำนวยการยังอนุญาตไม่ได้ เพราะ ' + waiting.join(', ') + ' ยังไม่ได้รับอนุญาตซ่อม (อค.04)');
  }
  c.steps = JSON.stringify(steps);
  c.status = !done.yes ? CREDIT.REJECTED : done.last ? CREDIT.APPROVED : CREDIT.SIGNING;
  return [done.yes ? 'ลงนามแล้ว' : 'ไม่อนุญาต', stepText_(done.step)];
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
    clearStep_(steps[last]);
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
    if (c.status === CREDIT.RECEIVED && input.to === 'paid' && creditTotal_(json_(c.items, [])) === '') throw userError_('กรอกราคาจากร้านให้ครบก่อนบันทึกชำระเงิน');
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

// ทะเบียนเอกสารกลาง: อค.02 อค.06 อค.07 ทุกฉบับ และแบบเคลื่อนย้าย ใช้ลำดับลงนามชุดเดียวกัน
// กระดาษเป็นหลักฐานหลัก เปิดให้ผู้ลงนามกดในระบบได้ทีละชนิดเอกสารที่เมนูตั้งค่า

const DOC = { DRAFT: 'ร่าง', NEW: 'รอเสนอ', SIGNING: 'รอลงนาม', APPROVED: 'ลงนามครบ', WORKING: 'กำลังดำเนินการ', DONE: 'เสร็จสิ้น', REJECTED: 'ไม่อนุมัติ', CANCELLED: 'ยกเลิก' };
const ASSET_ROLES = ['เจ้าหน้าที่พัสดุ', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'];
// ack = ทุกขั้นลงว่าทราบเท่านั้น online = กลุ่มที่เปิดลงนามออนไลน์พร้อมกัน
const DOC_KINDS = {
  reno: { code: 'อค.02', area: 'อาคารสถานที่', label: 'ขอปรับปรุงอาคาร', online: 'reno',
    roles: ['หัวหน้างานอาคารสถานที่', 'หัวหน้างานพัสดุ', 'รองผู้อำนวยการกลุ่มบริหารทั่วไป', 'รองผู้อำนวยการกลุ่มบริหารงบประมาณ', 'ผู้อำนวยการโรงเรียน'] },
  maint: { code: 'อค.06', area: 'พัสดุ', label: 'รายงานผลการบำรุงรักษา', online: 'maint', ack: true, roles: ASSET_ROLES },
  committee: { code: 'อค.07.1', area: 'พัสดุ', label: 'ขอแต่งตั้งกรรมการสอบหาข้อเท็จจริง', online: 'dispose', roles: ASSET_ROLES },
  fact: { code: 'อค.07.2', area: 'พัสดุ', label: 'รายงานผลการสอบหาข้อเท็จจริง', online: 'dispose', roles: ASSET_ROLES },
  dispose: { code: 'อค.07', area: 'พัสดุ', label: 'ขออนุญาตจำหน่ายครุภัณฑ์', online: 'dispose', roles: ASSET_ROLES },
  sale: { code: 'อค.07.3', area: 'พัสดุ', label: 'ขอแต่งตั้งกรรมการจำหน่ายพัสดุ', online: 'dispose', roles: ASSET_ROLES },
  move: { code: 'ย้าย', area: 'พัสดุ', label: 'ขอเคลื่อนย้ายครุภัณฑ์', online: 'move', roles: ASSET_ROLES.slice(0, 3) },
};
const ONLINE_KINDS = {
  'repair.asset': ['อค.04.1', 'พัสดุ'], 'repair.building': ['อค.04.2', 'อาคารสถานที่'], 'report.asset': ['อค.05.1', 'พัสดุ'], 'report.building': ['อค.05.2', 'อาคารสถานที่'],
  'credit.asset': ['อค.03 ครุภัณฑ์', 'พัสดุ'], 'credit.building': ['อค.03 อาคาร', 'อาคารสถานที่'], reno: ['อค.02', 'อาคารสถานที่'], maint: ['อค.06', 'พัสดุ'], dispose: ['อค.07 ทุกฉบับ', 'พัสดุ'], move: ['แบบเคลื่อนย้าย', 'พัสดุ'],
};
const MAIL_DEFAULTS = { queue: true, job: true, result: true, digest: false };
const MAX_DOC_PHOTOS = 6;

// ---------- ค่าตั้งที่เก็บเป็นคู่ ----------

const pref_ = (key) => (read_('prefs').find((p) => p.key === key) || { value: '' }).value;
/** ต้องเรียกภายใน withLock_ */
function setPref_(key, value) {
  const old = read_('prefs').find((p) => p.key === key);
  if (old) update_('prefs', Object.assign(old, { value: value })); else append_('prefs', { key: key, value: value });
}
const mailPrefs_ = (email) => Object.assign({}, MAIL_DEFAULTS, json_(pref_('mail:' + email), {}));
const wantsMail_ = (email, kind) => mailPrefs_(String(email).toLowerCase())[kind] === true;
const onlineSet_ = () => json_(pref_('online'), {});

// ---------- รูป ----------

/** ย่อมาจากหน้าเว็บแล้ว เก็บในโฟลเดอร์ของระบบ คืนรายการรหัสไฟล์ */
function savePhotos_(name, photos, max) {
  const list = Array.isArray(photos) ? photos : [];
  if (list.length > max) throw userError_('แนบรูปได้ไม่เกิน ' + max + ' รูป');
  const bytes = list.map(photoBytes_);
  if (!bytes.length) return [];
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  return bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', String(name).replace(/\//g, '-') + '-' + (i + 1) + '.jpg')).getId());
}
const readPhoto_ = (id) => 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(String(id)).getBlob().getBytes());

/** ส่งรูปเฉพาะไฟล์ที่ผูกกับรายการที่ผู้ใช้มีสิทธิ์เห็น */
function getPhoto_(token, type, key, id) {
  const me = requireStaff_(token);
  const can = scope_(me);
  const row = (table, field) => read_(table).find((x) => x[field] === String(key)) || {};
  let ids = [];
  if (type === 'doc') { const d = findDoc_(me, key); ids = json_(d.files, []).concat(json_(d.afterFiles, [])); }
  if (type === 'check') { const c = row('checks', 'id'); if (c.id && (canMaintain_(me) || can(c.buildingId, c.room))) ids = json_(c.files, []); }
  if (type === 'inspection') { const c = row('inspections', 'id'); if (c.id && can(c.buildingId, '')) ids = json_(c.files, []); }
  if (type === 'need') { const c = row('needs', 'id'); if (c.id && can(c.buildingId, '')) ids = json_(c.files, []).concat(json_(c.afterFiles, [])); }
  if (type === 'building' && can(String(key), '')) ids = Object.values(json_(row('buildings', 'id').files, {}));
  if (type === 'request') { const r = row('requests', 'id'); if (r.id && canEdit_(me, requestArea_(r))) ids = json_(r.files, []); }
  if (type === 'paper' && canEdit_(me, docArea_(key))) ids = [row('papers', 'no').file];
  if (ids.filter(Boolean).indexOf(String(id)) < 0) throw userError_('ไม่พบรูป');
  return readPhoto_(id);
}

// ---------- เอกสาร ----------

const docOpen_ = (d) => d.status === DOC.NEW || d.status === DOC.SIGNING;
const docView_ = (d) => Object.assign(clean_(d), { data: json_(d.data, {}), files: json_(d.files, []), afterFiles: json_(d.afterFiles, []), steps: json_(d.steps, []) });

/** ช่างไม่เห็นทะเบียนเอกสาร ผู้รับผิดชอบเห็นเฉพาะที่ตนจัดทำ */
function visibleDocs_(me) {
  if (me.role === ROLE.TECH) return [];
  return read_('docs').filter((d) => me.role !== ROLE.KEEPER || d.by === me.email);
}

function findDoc_(me, no) {
  const d = visibleDocs_(me).find((x) => x.no === String(no));
  if (!d) throw userError_('ไม่พบเอกสาร');
  return d;
}

function getDoc_(token, no) {
  const me = requireStaff_(token);
  const d = findDoc_(me, no);
  const kind = DOC_KINDS[d.kind];
  const checks = d.kind === 'maint' ? read_('checks').filter((c) => c.docNo === d.no).map((c) => Object.assign(checkView_(c), { asset: checkAsset_(c.assetId) })) : [];
  return { doc: docView_(d), canEdit: canEdit_(me, kind.area), checks: checks, linked: read_('docs').filter((x) => json_(x.data, {}).from === d.no).map((x) => ({ no: x.no, kind: x.kind, status: x.status })),
    history: read_('history').filter((h) => h.ref === d.no).map(clean_).reverse() };
}

/** ออกเลขและบันทึกเอกสารใหม่ ต้องเรียกภายใน withLock_ */
function addDoc_(me, kind, d) {
  const k = DOC_KINDS[kind];
  const used = read_('docs').map((x) => x.no);
  let no;
  if (kind === 'move') { // แบบเดิมของงานพัสดุใช้เลข 3 หลักกับปีเต็ม เช่น ย้าย-003/2570
    const fy = '/' + fiscalYear_();
    const last = used.filter((x) => /^ย้าย-\d+\//.test(x) && x.slice(-fy.length) === fy).reduce((m, x) => Math.max(m, parseInt(x.slice(5), 10)), 0);
    no = 'ย้าย-' + String(last + 1).padStart(3, '0') + fy;
  } else no = nextNo_(k.code, used);
  const row = { no: no, createdAt: now_(), updatedAt: now_(), kind: kind, status: d.draft ? DOC.DRAFT : DOC.NEW, subject: d.subject, buildingId: d.buildingId || '', by: me.email,
    data: JSON.stringify(d.data || {}), files: JSON.stringify(d.files || []), steps: JSON.stringify(stepsFor_(k.roles)) };
  append_('docs', row);
  log_(no, me.email, d.draft ? 'ร่างเอกสาร' : 'ออกเอกสาร', d.subject);
  return row;
}

/** แก้เอกสารใต้ล็อก change(d, me, data) คืน [รายการ, รายละเอียด] แล้วส่งข้อมูลล่าสุดกลับ */
function updateDoc_(token, no, change, allowed) {
  const me = requireStaff_(token);
  withLock_(() => {
    const d = findDoc_(me, no);
    if (!(allowed ? allowed(me, d) : canEdit_(me, DOC_KINDS[d.kind].area))) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    const data = json_(d.data, {});
    const entry = change(d, me, data);
    d.data = JSON.stringify(data);
    d.updatedAt = now_();
    update_('docs', d);
    log_(d.no, me.email, entry[0], entry[1]);
  });
  return getDoc_(token, no);
}

function submitDoc_(token, no) {
  const out = updateDoc_(token, no, (d) => {
    if (d.status !== DOC.DRAFT) throw userError_('เอกสารนี้เสนอไปแล้ว');
    d.status = DOC.NEW;
    return ['เสนอเอกสาร', ''];
  });
  mailNext_(no);
  return out;
}

function markDocPrinted_(token, no) {
  return updateDoc_(token, no, (d) => {
    if (d.status === DOC.DRAFT) throw userError_('ส่งเสนอก่อนพิมพ์เพื่อลงนาม');
    d.printedAt = now_();
    if (d.status === DOC.NEW) d.status = DOC.SIGNING;
    return ['พิมพ์เอกสาร', ''];
  });
}

function signDoc_(token, no, index, input) {
  const out = updateDoc_(token, no, (d, me, data) => docSign_(d, me, index, input, false, data));
  mailNext_(no);
  return out;
}

function docSign_(d, me, index, input, online, data) {
  if (!docOpen_(d)) throw userError_(d.status === DOC.DRAFT ? 'ยังเป็นร่าง ส่งเสนอก่อนลงนาม' : 'เอกสารนี้ลงนามครบหรือปิดแล้ว');
  const steps = json_(d.steps, []);
  const k = DOC_KINDS[d.kind];
  const done = takeStep_(steps, me, index, k.ack ? { result: 'yes', date: input.date, note: input.note } : input, (v) => dateBetween_(v, d.createdAt.slice(0, 10), 'วันที่ลงนาม'), online);
  d.steps = JSON.stringify(steps);
  d.status = !done.yes ? DOC.REJECTED : done.last ? DOC.APPROVED : DOC.SIGNING;
  if (d.status === DOC.REJECTED) docDropped_(d, me, data);
  if (d.status === DOC.APPROVED) docApproved_(d, me, data);
  return [done.yes ? 'ลงนามแล้ว' : 'ไม่อนุมัติ', stepText_(done.step)];
}

/** ผลที่เกิดเมื่อลงนามครบ */
function docApproved_(d, me, data) {
  if (d.kind === 'maint') { d.status = DOC.DONE; d.doneAt = now_().slice(0, 10); }
  if (d.kind === 'move') { moveAll_(d, me, data); d.status = DOC.DONE; d.doneAt = now_().slice(0, 10); }
}

/** เอกสารไม่อนุมัติหรือยกเลิก คืนสิ่งที่จองไว้ */
function docDropped_(d, me, data) {
  if (d.kind === 'maint') read_('checks').filter((c) => c.docNo === d.no).forEach((c) => update_('checks', Object.assign(c, { docNo: '' })));
  if (['committee', 'fact', 'dispose', 'sale'].indexOf(d.kind) >= 0) dropDisposal_(d, me, data);
}

function undoDoc_(token, no) {
  return updateDoc_(token, no, (d, me, data) => {
    const steps = json_(d.steps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 0 || !(docOpen_(d) || d.status === DOC.APPROVED)) throw userError_(d.status === DOC.REJECTED ? 'เอกสารนี้ปิดแล้ว ให้ออกใบใหม่' : 'ไม่มีขั้นให้ยกเลิก');
    if (data.orderNo || read_('docs').some((x) => json_(x.data, {}).from === d.no && x.status !== DOC.CANCELLED)) throw userError_('มีขั้นตอนถัดไปแล้ว ยกเลิกผลลงนามไม่ได้');
    const role = steps[last].role;
    clearStep_(steps[last]);
    d.steps = JSON.stringify(steps);
    d.status = DOC.SIGNING;
    return ['ยกเลิกผลลงนาม', role];
  });
}

function cancelDoc_(token, no, reason) {
  return updateDoc_(token, no, (d, me, data) => {
    if (!docOpen_(d) && d.status !== DOC.DRAFT) throw userError_('ลงนามครบหรือปิดแล้ว ยกเลิกไม่ได้');
    d.note = text_(reason, 'เหตุผล', 300, true);
    d.status = DOC.CANCELLED;
    docDropped_(d, me, data);
    return ['ยกเลิกเอกสาร', d.note];
  });
}

// ---------- ลงนามออนไลน์ ----------

/** หาเอกสารจากเลขที่ คืนชนิด ลำดับลงนาม และสายงาน ไม่ตรวจสิทธิ์ */
function anyDoc_(no) {
  const key = String(no);
  const r = read_('repairs').find((x) => x.no === key || x.reportNo === key);
  if (r && r.no === key) return { type: 'repair', online: 'repair.' + r.kind, area: KIND[r.kind].area, row: r, steps: json_(r.steps, []), open: isOpen_(r), full: [REPAIR.APPROVED, REPAIR.WORKING, REPAIR.DONE].indexOf(r.status) >= 0, printedAt: r.printedAt, title: 'แจ้งซ่อม' + KIND[r.kind].label, detail: r.detail, since: r.updatedAt };
  if (r) { const steps = json_(r.reportSteps, []); const left = steps.some((s) => !s.result); return { type: 'report', online: 'report.' + r.kind, area: KIND[r.kind].area, row: r, steps: steps, open: r.status === REPAIR.DONE && left, full: !left, printedAt: '', title: 'รายงานผลการซ่อม' + KIND[r.kind].label, detail: r.detail, since: r.updatedAt }; }
  const c = read_('credits').find((x) => x.no === key);
  if (c) return { type: 'credit', online: 'credit.' + c.kind, area: KIND[c.kind].area, row: c, steps: json_(c.steps, []), open: creditOpen_(c), full: !creditOpen_(c) && !creditDead_(c), printedAt: c.printedAt, title: 'ขอเครดิตสินค้า', detail: c.supplier, since: c.updatedAt };
  const d = read_('docs').find((x) => x.no === key);
  if (d) return { type: 'doc', online: DOC_KINDS[d.kind].online, area: DOC_KINDS[d.kind].area, row: d, steps: json_(d.steps, []), open: docOpen_(d), full: [DOC.APPROVED, DOC.WORKING, DOC.DONE].indexOf(d.status) >= 0, printedAt: d.printedAt, title: DOC_KINDS[d.kind].label, detail: d.subject, since: d.updatedAt };
  throw userError_('ไม่พบเอกสาร');
}
const docArea_ = (no) => anyDoc_(no).area;

/** ผู้ลงนามกดเองในระบบ result = yes, no หรือ back (ส่งกลับให้เจ้าหน้าที่แก้) */
function approveStep_(token, no, index, input) {
  const me = requireStaff_(token);
  const found = anyDoc_(no);
  if (!onlineSet_()[found.online]) throw userError_('เอกสารชนิดนี้ใช้การลงนามบนกระดาษ');
  const mine = (steps) => { const s = steps.find((x) => !x.result); return !!s && !!s.email && s.email === me.email; };
  const check = (steps) => { if (!mine(steps)) throw userError_('ยังไม่ถึงลำดับลงนามของท่าน'); };
  check(found.steps);
  const back = input && input.result === 'back';
  const why = back ? text_(input.note, 'เหตุผลที่ส่งกลับ', 300, true) : '';
  const change = (row, field, first, sign, status) => {
    const steps = json_(row[field], []);
    check(steps);
    if (!back) return sign();
    // กลับไปเริ่มเสนอใหม่ ผลที่ลงไว้ก่อนหน้าต้องลงใหม่เพราะเนื้อหาอาจเปลี่ยน
    steps.slice(first).forEach(clearStep_);
    row[field] = JSON.stringify(steps);
    if (status) row.status = status;
    return ['ส่งกลับให้แก้', why];
  };
  if (found.type === 'repair') updateRepair_(token, no, () => true, (r) => change(r, 'steps', 1, () => repairSign_(r, me, index, input, true), REPAIR.NEW));
  if (found.type === 'report') updateRepair_(token, found.row.no, () => true, (r) => change(r, 'reportSteps', 0, () => reportSign_(r, me, index, input, true), ''));
  if (found.type === 'credit') updateCredit_(token, no, (c) => change(c, 'steps', 0, () => creditSign_(c, me, index, input, true), CREDIT.NEW), () => true);
  if (found.type === 'doc') updateDoc_(token, no, (d, m, data) => change(d, 'steps', 0, () => docSign_(d, me, index, input, true, data), d.kind === 'reno' ? DOC.DRAFT : DOC.NEW), () => true);
  if (back) mailOwner_(no, 'ส่งกลับให้แก้', why); else mailNext_(no);
  return staffLoad_(token);
}

/** ลายเซ็นของผู้ที่กดในระบบเท่านั้น ขั้นที่เจ้าหน้าที่คีย์จากกระดาษไม่มีลายเซ็น */
function getSignatures_(token, no) {
  const me = requireStaff_(token);
  const found = anyDoc_(no);
  if (found.type === 'doc') findDoc_(me, no); else if (found.type !== 'credit') findRepair_(me, found.row.no); else if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูเอกสารนี้');
  const out = {};
  found.steps.filter((s) => s.online).forEach((s) => { const id = pref_('sign:' + s.by); if (id) out[s.by] = readPhoto_(id); });
  return out;
}

function saveSignature_(token, photo) {
  const me = requireStaff_(token);
  const id = photo ? savePhotos_('ลายเซ็น-' + me.email.split('@')[0], [photo], 1)[0] : '';
  withLock_(() => {
    const old = pref_('sign:' + me.email);
    setPref_('sign:' + me.email, id);
    if (old) DriveApp.getFileById(old).setTrashed(true);
    log_(me.email, me.email, id ? 'อัปโหลดลายเซ็น' : 'ลบลายเซ็น', '');
  });
  return id ? readPhoto_(id) : '';
}

function saveOnline_(token, kind, on) {
  const me = requireStaff_(token);
  if (!Object.prototype.hasOwnProperty.call(ONLINE_KINDS, kind)) throw userError_('ไม่รู้จักชนิดเอกสาร');
  if (!canManage_(me, ONLINE_KINDS[kind][1])) throw userError_('เฉพาะหัวหน้างาน' + ONLINE_KINDS[kind][1]);
  withLock_(() => {
    const set = onlineSet_();
    set[kind] = on === true;
    setPref_('online', JSON.stringify(set));
    log_(ONLINE_KINDS[kind][0], me.email, on === true ? 'เปิดลงนามออนไลน์' : 'ใช้กระดาษเป็นหลัก', '');
  });
  return staffLoad_(token);
}

/** เอกสารที่ถึงคิวลงนามของผู้ใช้คนนี้ */
function myQueue_(me) {
  const nos = [];
  read_('repairs').forEach((r) => { nos.push(isOpen_(r) && [r.no, r.steps], r.status === REPAIR.DONE && r.reportNo && [r.reportNo, r.reportSteps]); });
  read_('credits').filter(creditOpen_).forEach((c) => nos.push([c.no, c.steps]));
  read_('docs').filter(docOpen_).forEach((d) => nos.push([d.no, d.steps]));
  return nos.filter(Boolean).filter((x) => { const s = json_(x[1], []).find((v) => !v.result); return s && s.email === me.email; }).map((x) => {
    const f = anyDoc_(x[0]);
    return { no: x[0], type: f.type, title: f.title, detail: f.detail, since: f.since, online: !!onlineSet_()[f.online], index: f.steps.findIndex((s) => !s.result), steps: f.steps };
  });
}

// ---------- อีเมลและการแจ้งเตือน ----------

function mail_(to, subject, body) {
  try { MailApp.sendEmail({ to: to, name: SENDER, subject: subject, body: body + '\n\nเข้าส่วนเจ้าหน้าที่ของ School Care เพื่อดำเนินการ' }); } catch (e) { console.error(e.stack || e); } // ส่งไม่ได้ก็ไม่ให้งานล้มเหลว
}

/** แจ้งผู้ลงนามขั้นถัดไป เฉพาะเอกสารที่เปิดลงนามออนไลน์ หรือแจ้งผู้จัดทำเมื่อจบ */
function mailNext_(no) {
  const f = anyDoc_(no);
  if (!f.open) {
    const what = f.row.status === DOC.REJECTED || f.row.status === CREDIT.REJECTED ? 'ไม่อนุมัติ' : 'ลงนามครบแล้ว';
    if (f.type === 'doc' || f.type === 'credit') mailRequester_(requestOf_(no), what, '');
    return mailOwner_(no, what, '');
  }
  const s = f.steps.find((x) => !x.result);
  if (onlineSet_()[f.online] && s && s.email && wantsMail_(s.email, 'queue')) mail_(s.email, 'รอท่านลงนาม ' + no, f.title + '\n' + f.detail);
}

function mailOwner_(no, what, note) {
  const f = anyDoc_(no);
  if (f.type === 'doc' && wantsMail_(f.row.by, 'result')) mail_(f.row.by, no + ' ' + what, f.title + '\n' + f.detail + (note ? '\nเหตุผล: ' + note : ''));
}

function saveMailPrefs_(token, input) {
  const me = requireStaff_(token);
  const next = {};
  Object.keys(MAIL_DEFAULTS).forEach((k) => { next[k] = !!input && input[k] === true; });
  withLock_(() => setPref_('mail:' + me.email, JSON.stringify(next)));
  return staffLoad_(token);
}

/** ให้เจ้าของระบบตั้ง Trigger รายวันเรียกฟังก์ชันนี้ ส่งเฉพาะผู้ที่เปิดรับและมีงานค้าง */
function dailyDigest() {
  rows_ = {};
  read_('staff').filter((s) => wantsMail_(s.email, 'digest')).forEach((s) => {
    const me = { email: s.email.toLowerCase(), role: s.role, area: s.area };
    const queue = myQueue_(me);
    const jobs = read_('repairs').filter((r) => PENDING_REPAIR.indexOf(r.status) >= 0 && inArea_(me, KIND[r.kind].area));
    if (!queue.length && !jobs.length) return;
    mail_(me.email, 'งานค้างวันนี้', 'รอท่านลงนาม ' + queue.length + ' ฉบับ\n' + queue.map((q) => q.no + ' ' + q.title).join('\n') + '\n\nงานซ่อมค้างในสายงาน ' + jobs.length + ' งาน');
  });
}
const PENDING_REPAIR = ['รอเสนอ', 'รอลงนาม', 'อนุมัติแล้ว', 'กำลังซ่อม'];
const NOTICE_ACTIONS = ['แจ้งซ่อม', 'ส่งกลับให้แก้', 'ไม่อนุญาต', 'ไม่อนุมัติ', 'พบจุดอันตราย', 'ออกเอกสาร', 'ส่งผลตรวจห้อง'];

function getNotices_(token) {
  const me = requireStaff_(token);
  const read = pref_('read:' + me.email);
  const seesAll = me.role === ROLE.EXEC || me.area === AREA.ALL;
  const areaOf = (ref) => (/^(อค\.0(4\.2|5\.2|2)|BD-)/.test(ref) ? AREA.BUILDING : AREA.ASSET);
  const list = me.role === ROLE.TECH || me.role === ROLE.KEEPER ? [] : read_('history').slice(-1500)
    .filter((h) => NOTICE_ACTIONS.indexOf(h.action) >= 0 && /^(อค\.|ย้าย-|BD-)/.test(h.ref) && (seesAll || areaOf(h.ref) === me.area)).slice(-60).reverse()
    .map((h) => ({ at: h.at, no: h.ref, action: h.action, detail: h.detail, unread: h.at > read }));
  return { queue: myQueue_(me), list: list, mail: mailPrefs_(me.email) };
}

function readNotices_(token) {
  const me = requireStaff_(token);
  withLock_(() => setPref_('read:' + me.email, now_()));
  return getNotices_(token);
}

// ---------- แฟ้มเอกสารฉบับกระดาษ ----------

function paperRow_(no) { return read_('papers').find((p) => p.no === String(no)); }

function markPaperPrinted_(token, no) {
  const me = requireStaff_(token);
  if (!canEdit_(me, docArea_(no))) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
  withLock_(() => {
    const old = paperRow_(no);
    const next = Object.assign({ no: String(no) }, old, { printedAt: now_(), by: me.email });
    if (old) update_('papers', next); else append_('papers', next);
  });
  return staffLoad_(token);
}

function savePaper_(token, input) {
  const me = requireStaff_(token);
  const found = anyDoc_(input.no);
  if (!canEdit_(me, found.area)) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
  if (!found.full) throw userError_('เอกสารยังลงนามไม่ครบ ยังเก็บแฟ้มไม่ได้');
  const next = { sign: oneOf_(input.sign, ['ลงนามสด', 'ลงนามในระบบ'], 'ลายเซ็นบนฉบับกระดาษ'), cabinet: text_(input.cabinet, 'แฟ้มหรือตู้เก็บ', 100, true), date: dateBetween_(input.date, '2000-01-01', 'วันที่เก็บ') };
  const scan = savePhotos_(input.no + '-สแกน', input.photo ? [input.photo] : [], 1)[0];
  withLock_(() => {
    const old = paperRow_(input.no);
    const row = Object.assign({ no: String(input.no) }, old, next, { by: me.email }, scan ? { file: scan } : {});
    if (old) update_('papers', row); else append_('papers', row);
    log_(row.no, me.email, 'เก็บแฟ้ม', next.cabinet);
  });
  return staffLoad_(token);
}

// บำรุงรักษาครุภัณฑ์: แผนตามรอบ แบบบันทึก อค.06.1 (แอร์) / อค.06.2 (ชนิดอื่น) และบันทึกรายงาน อค.06

// วิธีบันทึกผลของแต่ละข้อ
const CHECK_MODES = { ok: ['ปกติ', 'ผิดปกติ'], change: ['ปกติ', 'ผิดปกติ', 'เปลี่ยน'], clean: ['เป่าฝุ่น', 'ดูดฝุ่น', 'ล้างทำความสะอาด', 'อื่นๆ'], number: [] };
const CHECK_SUMMARY = { ac: ['เครื่องอยู่ในสภาพปกติ', 'เครื่องสามารถใช้งานได้และมีอุปกรณ์ที่ต้องแก้ไข', 'เครื่องไม่สามารถใช้งานได้ ปิดชั่วคราว'], general: ['ใช้งานได้ตามปกติ', 'ใช้งานได้ มีจุดที่ต้องแก้ไข', 'ใช้งานไม่ได้'] };
// แบบเดิมของ AC Care
const AC_ITEMS = [
  ['1. ชุดคอลย์เย็น (Evaporator)', '1.1 ชุดควบคุมอุณหภูมิ', 'ok'], ['', '1.2 ชุดคอลย์เย็นและฟิลเตอร์', 'clean'], ['', '1.3 ตรวจแผ่นฟิลเตอร์', 'clean'], ['', '1.4 ตรวจสอบถาดน้ำและท่อระบายน้ำทิ้ง', 'clean'],
  ['', '1.5 มอเตอร์พัดลมคอลย์เย็น', 'ok'], ['', '1.6 ตรวจสอบจุดต่อสายไฟฟ้า', 'ok'], ['', '1.7 ตรวจสอบน็อตและสกรูยึดโครง', 'ok'],
  ['2. ชุดคอลย์ร้อน (Condenser)', '2.1 ชุดคอลย์ร้อน', 'clean'], ['', '2.2 ตรวจสอบคอมเพรสเซอร์', 'ok'], ['', '2.3 ตรวจสอบมอเตอร์ระบายความร้อน', 'ok'], ['', '2.4 ตรวจวัดความดันของระบบน้ำยา', 'ok'],
].map((x) => ({ group: x[0], name: x[1], mode: x[2] }));
const AC_MONTHS = '6';

const canMaintain_ = (me) => me.role === ROLE.TECH || canEdit_(me, AREA.ASSET) || canEdit_(me, AREA.BUILDING);
const checkView_ = (c) => Object.assign(clean_(c), { items: json_(c.items, []), extra: json_(c.extra, {}), files: json_(c.files, []) });

const checkAsset_ = (id) => { const a = read_('assets').find((x) => x.id === id) || {}; return { code: a.code, name: a.name, machineNo: a.machineNo, brand: a.brand, spec: a.spec }; };

/** รายการตรวจที่ตั้งไว้ รวมแบบแอร์ที่มีมาให้ */
function templates_() {
  const saved = read_('templates').map((t) => ({ key: t.key, months: t.months, form: t.form, items: json_(t.items, []) }));
  const defaults = read_('types').filter((t) => t.name.indexOf('เครื่องปรับอากาศ') >= 0 && !saved.some((s) => s.key === t.code)).map((t) => ({ key: t.code, months: AC_MONTHS, form: 'ac', items: AC_ITEMS }));
  return saved.concat(defaults);
}

const templateFor_ = (a, list) => list.find((t) => t.key === 'asset:' + a.id) || list.find((t) => t.key === a.typeCode);

function saveTemplate_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const key = String(input.key || '');
  const own = key.indexOf('asset:') === 0;
  const base = own ? findAsset_(key.slice(6)).typeCode : key;
  if (!own && !read_('types').some((t) => t.code === key)) throw userError_('กรุณาเลือกชนิดครุภัณฑ์');
  const months = number_(input.months, 'รอบบำรุงรักษา');
  if (!(Number(months) >= 1 && Number(months) <= 60) || Number(months) % 1) throw userError_('รอบบำรุงรักษาต้องเป็น 1 ถึง 60 เดือน');
  const items = (Array.isArray(input.items) ? input.items : []).map((x) => ({ group: text_(x.group, 'หัวข้อ', 100), name: text_(x.name, 'รายการตรวจ', 150, true), mode: oneOf_(x.mode, Object.keys(CHECK_MODES), 'วิธีบันทึกผล'), unit: text_(x.unit, 'หน่วย', 20) }));
  if (!items.length || items.length > 25) throw userError_('รายการตรวจต้องมี 1 ถึง 25 ข้อ');
  withLock_(() => {
    const known = templates_().find((t) => t.key === base);
    const old = read_('templates').find((t) => t.key === key);
    const row = { key: key, months: months, form: known ? known.form : 'general', items: JSON.stringify(items) };
    if (old) update_('templates', Object.assign(row, { row: old.row })); else append_('templates', row);
    log_('รายการตรวจ', me.email, 'ตั้งรายการตรวจ', key + ' ' + items.length + ' ข้อ');
  });
  return staffLoad_(token);
}

function removeTemplate_(token, key) {
  const me = requireEdit_(token, AREA.ASSET);
  withLock_(() => {
    const old = read_('templates').find((t) => t.key === String(key));
    if (!old) throw userError_('รายการนี้เป็นแบบเริ่มต้น ลบไม่ได้');
    deleteRow_('templates', old.row);
    log_('รายการตรวจ', me.email, 'ลบรายการตรวจ', String(key));
  });
  return staffLoad_(token);
}

/** แผนของชนิดหนึ่ง: ครั้งล่าสุด วันครบรอบ และสถานะ */
function getPlan_(token, typeCode) {
  const me = requireStaff_(token);
  const can = scope_(me);
  const list = templates_();
  const checks = read_('checks').filter((c) => c.typeCode === String(typeCode));
  const last = checks.reduce((o, c) => { if (!o[c.assetId] || c.date > o[c.assetId]) o[c.assetId] = c.date; return o; }, {});
  const rounds = read_('rounds').reduce((o, r) => { o[r.assetId] = r; return o; }, {});
  const today = now_().slice(0, 10);
  const soon = addDays_(today, 30);
  return read_('assets').filter((a) => a.typeCode === String(typeCode) && a.status !== 'จำหน่ายแล้ว' && a.status !== 'รอจำหน่าย' && can(a.buildingId, a.room)).map((a) => {
    const t = templateFor_(a, list);
    const due = t && last[a.id] ? addMonths_(last[a.id], Number(t.months)) : '';
    const r = rounds[a.id] || {};
    return { id: a.id, code: a.code, name: a.name, machineNo: a.machineNo, buildingId: a.buildingId, room: a.room, last: last[a.id] || '', due: due,
      state: !last[a.id] ? 'none' : due < today ? 'late' : due <= soon ? 'soon' : 'ok', assignee: r.assignee || '', date: r.due || '', own: !!t && t.key.indexOf('asset:') === 0 };
  });
}

const iso_ = (date) => date.toISOString().slice(0, 10);
const addDays_ = (day, n) => iso_(new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000));
function addMonths_(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const end = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return iso_(new Date(Date.UTC(y, m - 1 + n, Math.min(d, end))));
}

function assignPlan_(token, input) {
  const me = requireStaff_(token);
  if (!canEdit_(me, AREA.ASSET) && !canEdit_(me, AREA.BUILDING)) throw userError_('เฉพาะหัวหน้างานหรือเจ้าหน้าที่');
  const ids = Array.isArray(input.ids) ? input.ids.map(String) : [];
  if (!ids.length || ids.length > 400) throw userError_('เลือกครุภัณฑ์ที่จะมอบหมาย');
  const assignee = text_(input.assignee, 'ช่าง', 100, true);
  const due = text_(input.date, 'วันที่นัด', 10);
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) throw userError_('วันที่นัดไม่ถูกต้อง');
  withLock_(() => {
    const known = read_('assets').reduce((o, a) => { o[a.id] = a; return o; }, {});
    if (ids.some((id) => !known[id])) throw userError_('ไม่พบครุภัณฑ์');
    if (techNames_().indexOf(assignee) < 0) append_('techs', { name: assignee });
    const old = read_('rounds');
    const fresh = [];
    ids.forEach((id) => {
      const next = { assetId: id, assignee: assignee, due: due, by: me.email };
      const o = old.find((x) => x.assetId === id);
      if (o) update_('rounds', Object.assign(next, { row: o.row })); else fresh.push(next);
    });
    appendAll_('rounds', fresh);
    log_('แผนบำรุงรักษา', me.email, 'มอบหมายบำรุงรักษา', assignee + ' ' + ids.length + ' รายการ');
  });
  return getPlan_(token, input.typeCode);
}

/** งานบำรุงรักษาที่มอบหมายไว้ ช่างเห็นของตน */
function myRounds_(me) {
  if (!canMaintain_(me)) return [];
  const rounds = read_('rounds').filter((r) => me.role !== ROLE.TECH || r.assignee === me.name);
  const assets = rounds.length ? read_('assets') : [];
  return rounds.map((r) => { const a = assets.find((x) => x.id === r.assetId); return a && { id: a.id, code: a.code, name: a.name, buildingId: a.buildingId, room: a.room, assignee: r.assignee, date: r.due }; }).filter(Boolean);
}

/** แบบตรวจของครุภัณฑ์หนึ่งตัว พร้อมครั้งก่อน */
function getCheckForm_(token, id) {
  const me = requireStaff_(token);
  if (!canMaintain_(me)) throw userError_('ไม่มีสิทธิ์บันทึกบำรุงรักษา');
  const a = findAsset_(id);
  const t = templateFor_(a, templates_());
  if (!t) throw userError_('ยังไม่ได้ตั้งรายการตรวจของครุภัณฑ์ชนิดนี้');
  return { asset: { id: a.id, code: a.code, name: a.name, typeCode: a.typeCode, buildingId: a.buildingId, room: a.room, brand: a.brand, spec: a.spec, machineNo: a.machineNo }, template: t,
    before: read_('checks').filter((c) => c.assetId === a.id).map(checkView_).reverse().slice(0, 10) };
}

function saveCheck_(token, input) {
  const me = requireStaff_(token);
  if (!canMaintain_(me)) throw userError_('ไม่มีสิทธิ์บันทึกบำรุงรักษา');
  const a = findAsset_(input.assetId);
  if (a.status === 'จำหน่ายแล้ว') throw userError_('ครุภัณฑ์นี้จำหน่ายแล้ว');
  const t = templateFor_(a, templates_());
  if (!t) throw userError_('ยังไม่ได้ตั้งรายการตรวจของครุภัณฑ์ชนิดนี้');
  const sent = Array.isArray(input.items) ? input.items : [];
  const items = t.items.map((x, i) => {
    const v = sent[i] || {};
    // ข้อทำความสะอาดเลือกได้หลายอย่าง ข้ออื่นเลือกอย่างเดียว
    const value = x.mode === 'number' ? number_(v.value, x.name) : x.mode === 'clean' ? (Array.isArray(v.value) ? v.value : [v.value]).filter(Boolean).map((k) => oneOf_(k, CHECK_MODES.clean, x.name)) : oneOf_(v.value, CHECK_MODES[x.mode], x.name);
    if (x.mode === 'clean' && !value.length) throw userError_('กรุณาเลือก' + x.name);
    return Object.assign({}, x, { value: value, note: text_(v.note, 'หมายเหตุ', 150) });
  });
  const summary = String(input.summary);
  if (['0', '1', '2'].indexOf(summary) < 0) throw userError_('กรุณาเลือกสรุปผล');
  const extra = {};
  ['model', 'volt', 'amp'].forEach((k) => { const v = k === 'model' ? text_(input[k], 'รุ่นคอมเพรสเซอร์', 60) : number_(input[k], k === 'volt' ? 'แรงดัน' : 'กระแส'); if (v) extra[k] = v; });
  const photos = Array.isArray(input.photos) ? input.photos : [];
  if (t.form === 'ac' && !photos.length) throw userError_('ต้องแนบภาพหลักฐานอย่างน้อย 1 รูป');
  const row = { id: Utilities.getUuid().slice(0, 12), createdAt: now_(), date: dateBetween_(input.date, '2000-01-01', 'วันที่ดำเนินการ'), assetId: a.id, typeCode: a.typeCode, buildingId: a.buildingId, room: a.room, form: t.form,
    items: JSON.stringify(items), extra: JSON.stringify(extra), summary: summary, result: text_(input.result, 'ผลการทำงาน', 200), note: text_(input.note, 'หมายเหตุ', 500), doneBy: text_(input.doneBy, 'ผู้ดำเนินการ', 150, true), cost: number_(input.cost, 'ค่าใช้จ่าย'), docNo: '', by: me.email };
  row.files = JSON.stringify(savePhotos_('บำรุง-' + row.id, photos, MAX_PHOTOS));
  withLock_(() => {
    append_('checks', row);
    const round = read_('rounds').find((r) => r.assetId === a.id);
    if (round) deleteRow_('rounds', round.row);
    const text = CHECK_SUMMARY[t.form][Number(summary)];
    log_(a.id, me.email, 'บำรุงรักษา', row.date + ' ' + text + ' โดย ' + row.doneBy);
    // ใช้งานไม่ได้ให้ทะเบียนแสดงว่าชำรุด จะได้มีคนแจ้งซ่อมต่อ
    const now = findAsset_(a.id);
    if (summary === '2' && now.status === GOOD) update_('assets', Object.assign(now, { status: 'ชำรุด' }));
  });
  return { id: row.id };
}

/** ลบบันทึกที่คีย์ผิด ทำได้ก่อนนำไปออกรายงาน */
function removeCheck_(token, id) {
  const me = requireStaff_(token);
  withLock_(() => {
    const c = read_('checks').find((x) => x.id === String(id));
    if (!c) throw userError_('ไม่พบบันทึก');
    if (!canEdit_(me, AREA.ASSET) && c.by !== me.email) throw userError_('ลบได้เฉพาะเจ้าหน้าที่พัสดุหรือผู้บันทึก');
    if (c.docNo) throw userError_('บันทึกนี้อยู่ในรายงาน ' + c.docNo + ' แล้ว');
    deleteRow_('checks', c.row);
    log_(c.assetId, me.email, 'ลบบันทึกบำรุงรักษา', c.date);
  });
  return true;
}

function getChecks_(token, input) {
  const me = requireStaff_(token);
  const can = scope_(me);
  const f = input || {};
  const assets = read_('assets').reduce((o, a) => { o[a.id] = a; return o; }, {});
  return read_('checks').filter((c) => (!f.typeCode || c.typeCode === f.typeCode) && (!f.pending || !c.docNo) && (!f.from || c.date >= f.from) && (!f.to || c.date <= f.to) && can(c.buildingId, c.room)).reverse().slice(0, 500)
    .map((c) => { const a = assets[c.assetId] || {}; return { id: c.id, date: c.date, assetId: c.assetId, code: a.code, name: a.name, machineNo: a.machineNo, room: c.room, buildingId: c.buildingId, summary: c.summary, doneBy: c.doneBy, docNo: c.docNo, form: c.form }; });
}

function createMaintDoc_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const ids = Array.isArray(input.ids) ? input.ids.map(String) : [];
  if (!ids.length || ids.length > 100) throw userError_('เลือกบันทึก 1 ถึง 100 รายการ');
  const subject = text_(input.subject, 'เรื่อง', 200, true);
  const term = oneOf_(input.term, ['1', '2'], 'ภาคเรียน');
  const year = number_(input.year, 'ปีการศึกษา');
  if (!/^25\d\d$/.test(year)) throw userError_('ปีการศึกษาต้องเป็น พ.ศ. 4 หลัก');
  const no = withLock_(() => {
    const rows = read_('checks').filter((c) => ids.indexOf(c.id) >= 0);
    if (rows.length !== ids.length) throw userError_('ไม่พบบันทึกบางรายการ');
    if (rows.some((c) => c.docNo)) throw userError_('มีบันทึกที่ออกรายงานไปแล้ว');
    if (rows.some((c) => c.form !== rows[0].form || c.typeCode !== rows[0].typeCode)) throw userError_('รายงานหนึ่งฉบับใช้กับครุภัณฑ์ชนิดเดียวกัน');
    const dates = rows.map((c) => c.date).sort();
    const type = read_('types').find((t) => t.code === rows[0].typeCode) || { name: '', unit: 'รายการ' };
    const d = addDoc_(me, 'maint', { subject: subject, data: { term: term, year: year, form: rows[0].form, typeName: type.name, unit: type.unit, dates: [dates[0], dates[dates.length - 1]], sums: ['0', '1', '2'].map((k) => rows.filter((c) => c.summary === k).length),
      doneBy: Array.from(new Set(rows.map((c) => c.doneBy))).join(', '), cost: String(rows.reduce((s, c) => s + (Number(c.cost) || 0), 0) || '') } });
    rows.forEach((c) => update_('checks', Object.assign(c, { docNo: d.no })));
    return d.no;
  });
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

// อค.02 ขออนุญาตปรับปรุงอาคารสถานที่: ร่าง → เสนอลงนาม → ดำเนินการ → ตรวจรับ แล้วเข้าประวัติอาคาร

const lines_ = (list, label) => (Array.isArray(list) ? list : []).map((x) => text_(x, label, 300)).filter(String).slice(0, 15);

/** สร้างใหม่ หรือแก้ร่างเดิมเมื่อส่ง no มา submit = ส่งเสนอทันที */
function saveReno_(token, input) {
  const me = requireEdit_(token, AREA.BUILDING);
  const building = findBuilding_(input.buildingId);
  const data = {
    group: text_(input.group, 'กลุ่ม/งาน', 100, true), division: text_(input.division, 'สังกัดกลุ่มบริหาร', 100, true), place: text_(input.place, 'สถานที่', 150, true), problem: text_(input.problem, 'พบว่า', 600, true),
    remove: lines_(input.remove, 'รายการรื้อถอน'), add: lines_(input.add, 'รายการปรับปรุง'), clause: input.clause === true || input.clause === 'yes', estimate: number_(input.estimate, 'ประมาณการ'),
    requester: text_(input.requester, 'ผู้ขออนุญาต', 100, true), requesterTitle: text_(input.requesterTitle, 'ตำแหน่ง', 100),
  };
  if (!data.add.length) throw userError_('กรุณาระบุรายการปรับปรุงอย่างน้อย 1 ข้อ');
  const nos = (Array.isArray(input.repairs) ? input.repairs : []).map(String);
  const known = read_('repairs');
  data.repairs = nos.filter((n) => known.some((r) => r.no === n));
  const subject = text_(input.subject, 'เรื่องที่ขอปรับปรุง', 200, true);
  const submit = input.submit === true;
  let request = null;
  const no = withLock_(() => {
    if (!input.no && input.requestId) request = takeRequest_(me, input.requestId, 'reno');
    const files = savePhotos_('อค.02', input.photos, MAX_DOC_PHOTOS);
    if (!input.no) {
      const made = addDoc_(me, 'reno', { subject: subject, buildingId: building.id, data: data, files: files.length || !request ? files : json_(request.files, []), draft: !submit }).no;
      linkRequest_(me, request, made);
      return made;
    }
    const d = findDoc_(me, input.no);
    if (d.kind !== 'reno' || d.status !== DOC.DRAFT) throw userError_('แก้ได้เฉพาะร่าง');
    Object.assign(d, { subject: subject, buildingId: building.id, data: JSON.stringify(data), updatedAt: now_(), status: submit ? DOC.NEW : DOC.DRAFT }, files.length ? { files: JSON.stringify(files) } : {});
    update_('docs', d);
    log_(d.no, me.email, submit ? 'เสนอเอกสาร' : 'แก้ร่าง', subject);
    return d.no;
  });
  mailRequester_(request, 'รับเรื่องแล้ว', '');
  if (submit) mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

/** ผู้รับจ้างและกำหนดงาน บันทึกหลังอนุมัติ แก้ได้จนตรวจรับ */
function workReno_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.kind !== 'reno' || (d.status !== DOC.APPROVED && d.status !== DOC.WORKING)) throw userError_('บันทึกได้หลังลงนามครบแล้ว');
    const start = dateBetween_(input.start, '2000-01-01', 'วันเริ่มงาน');
    data.work = { contractor: text_(input.contractor, 'ผู้รับจ้าง', 150, true), amount: number_(input.amount, 'วงเงิน'), source: text_(input.source, 'แหล่งเงิน', 100), start: start };
    d.status = DOC.WORKING;
    return ['เริ่มดำเนินการ', data.work.contractor + (data.work.amount ? ' ' + data.work.amount + ' บาท' : '')];
  });
}

function acceptReno_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.kind !== 'reno' || d.status !== DOC.WORKING) throw userError_('บันทึกผู้รับจ้างก่อนตรวจรับ');
    d.doneAt = dateBetween_(input.date, data.work.start, 'วันที่ตรวจรับ');
    data.work.amount = number_(input.amount, 'ค่าใช้จ่ายจริง') || data.work.amount;
    data.work.note = text_(input.note, 'หมายเหตุ', 500);
    const files = savePhotos_(d.no + '-หลัง', input.photos, MAX_DOC_PHOTOS);
    if (files.length) d.afterFiles = JSON.stringify(files);
    d.status = DOC.DONE;
    log_(d.buildingId, me.email, 'ปรับปรุงอาคาร', d.no + ' ' + d.subject);
    return ['ตรวจรับแล้ว', d.doneAt];
  });
}

// จำหน่ายครุภัณฑ์
// เสื่อมจากการใช้งานตามปกติ: อค.07 → อค.07.3 และคำสั่ง → จำหน่าย → แจ้ง สตง.
// ไม่ชัดเจน: อค.07.1 และคำสั่ง → อค.07.2 ผลสอบ → แล้วจึงเข้า อค.07
// ของที่จำหน่ายแล้วยังอยู่ในทะเบียน เปลี่ยนเฉพาะสภาพ

const WAITING = 'รอจำหน่าย';
const SOLD = 'จำหน่ายแล้ว';
const DISPOSE_WAYS = ['ขาย', 'แลกเปลี่ยน', 'โอน', 'แปรสภาพหรือทำลาย'];
const FACT_OPINIONS = ['ควรจำหน่าย', 'ควรซ่อมใช้ต่อ', 'อื่น ๆ'];
const DISPOSAL = ['committee', 'fact', 'dispose', 'sale'];
const REPORT_DAYS = 30;

const disposalDocs_ = () => read_('docs').filter((d) => DISPOSAL.indexOf(d.kind) >= 0);
const docAlive_ = (d) => d.status !== DOC.CANCELLED && d.status !== DOC.REJECTED;
/** ครุภัณฑ์ที่อยู่ระหว่างเอกสารจำหน่าย */
function busyAssets_() {
  const out = {};
  disposalDocs_().filter(docAlive_).forEach((d) => { const data = json_(d.data, {}); if (!data.closed) (data.items || []).forEach((x) => { out[x.id] = d.no; }); });
  return out;
}

/** รายการที่ควรพิจารณา และทะเบียนจำหน่าย */
function getDisposal_(token) {
  const me = requireStaff_(token);
  if (me.role === ROLE.TECH || me.role === ROLE.KEEPER) throw userError_('ไม่มีสิทธิ์ดูรายการจำหน่าย');
  const busy = busyAssets_();
  const since = addDays_(now_().slice(0, 10), -365);
  const sum = {};
  read_('repairs').filter((r) => r.kind === 'asset' && [REPAIR.REJECTED, REPAIR.CANCELLED].indexOf(r.status) < 0).forEach((r) => json_(r.items, []).filter((x) => x.id).forEach((x) => {
    const s = sum[x.id] || (sum[x.id] = { cost: 0, year: 0, propose: '' });
    s.cost += Number(x.cost) || 0;
    if (r.createdAt.slice(0, 10) >= since) s.year += 1;
    if (r.method === METHODS[3] || json_(r.finding, {}).proposal === PROPOSALS[3]) s.propose = r.no;
  }));
  const candidates = [];
  read_('assets').forEach((a) => {
    if (a.status === SOLD || busy[a.id]) return;
    const s = sum[a.id] || { cost: 0, year: 0, propose: '' };
    const net = netValue_(a);
    const why = [a.status !== GOOD && 'สภาพ' + a.status, s.propose && 'ช่างเสนอจำหน่าย ' + s.propose, net && s.cost > Number(net) && 'ค่าซ่อมเกินมูลค่าสุทธิ', s.year >= 3 && 'ซ่อม ' + s.year + ' ครั้งใน 1 ปี'].filter(Boolean);
    if (why.length) candidates.push({ id: a.id, code: a.code, name: a.name, buildingId: a.buildingId, room: a.room, status: a.status, why: why.join(' · '), strong: !!s.propose || a.status === WAITING });
  });
  candidates.sort((x, y) => y.strong - x.strong);
  return { total: candidates.length, candidates: candidates.slice(0, 300), docs: disposalDocs_().reverse().map(docView_), ways: DISPOSE_WAYS };
}

function people_(list) {
  const out = (Array.isArray(list) ? list : []).map((p) => ({ name: text_(p.name, 'ชื่อกรรมการ', 100), title: text_(p.title, 'ตำแหน่ง', 100) })).filter((p) => p.name);
  if (out.length < 3 || out.length > 7) throw userError_('คณะกรรมการต้องมี 3 ถึง 7 คน');
  return out;
}

/** รายการในเอกสารเก็บสภาพเดิมไว้ เผื่อเอกสารถูกยกเลิก ต้องเรียกภายใน withLock_ */
function takeItems_(me, list) {
  const sent = Array.isArray(list) ? list : [];
  if (!sent.length || sent.length > 50) throw userError_('เลือกครุภัณฑ์ 1 ถึง 50 รายการ');
  const busy = busyAssets_();
  const assets = read_('assets');
  return sent.map((x) => {
    const a = assets.find((v) => v.id === String(x.id));
    if (!a || a.status === SOLD) throw userError_('ไม่พบครุภัณฑ์ หรือจำหน่ายแล้ว');
    if (busy[a.id]) throw userError_(a.code + ' อยู่ในเอกสาร ' + busy[a.id] + ' แล้ว');
    return { id: a.id, code: a.code, name: a.name, fy: a.fy, price: a.price, was: a.status, reason: text_(x.reason, 'สภาพหรือเหตุผล', 200, true), newCode: text_(x.newCode, 'ครุภัณฑ์ทดแทน', 60) };
  });
}

function setStatus_(items, who, status, action) {
  read_('assets').filter((a) => items.some((x) => x.id === a.id)).forEach((a) => {
    const next = typeof status === 'function' ? status(items.find((x) => x.id === a.id)) : status;
    if (a.status === next) return;
    update_('assets', Object.assign(a, { status: next }));
    log_(a.id, who, action, 'สภาพ ' + next);
  });
}

/** normal = เสื่อมจากการใช้งานตามปกติชัดเจน ออก อค.07 ได้เลย ไม่เช่นนั้นตั้งกรรมการก่อน */
function createDisposal_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const normal = input.normal === true;
  const data = normal ? {} : { people: people_(input.people), days: number_(input.days, 'กำหนดรายงานผล') || '15' };
  data.requester = text_(input.requester, 'ผู้ขออนุญาต', 100) || me.name;
  let request = null;
  const no = withLock_(() => {
    if (input.requestId) request = takeRequest_(me, input.requestId, 'dispose');
    data.items = takeItems_(me, input.items);
    const files = savePhotos_('อค.07', input.photos, MAX_DOC_PHOTOS);
    const d = addDoc_(me, normal ? 'dispose' : 'committee', { subject: normal ? 'ขออนุญาตจำหน่ายครุภัณฑ์ตามรายการ' : 'ขอแต่งตั้งคณะกรรมการสอบหาข้อเท็จจริง', data: data, files: files.length || !request ? files : json_(request.files, []) });
    setStatus_(data.items, me.email, WAITING, 'เสนอจำหน่าย ' + d.no);
    linkRequest_(me, request, d.no);
    return d.no;
  });
  mailRequester_(request, 'รับเรื่องแล้ว', '');
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

/** เอกสารฉบับถัดไปของชุดเดียวกัน จากฉบับที่ลงนามครบแล้ว */
function nextDisposal_(token, no, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const created = withLock_(() => {
    const d = findDoc_(me, no);
    const data = json_(d.data, {});
    if (DISPOSAL.indexOf(d.kind) < 0 || d.status !== DOC.APPROVED) throw userError_('ฉบับก่อนหน้ายังลงนามไม่ครบ หรือดำเนินการไปแล้ว');
    const base = { from: d.no, items: data.items, requester: data.requester };
    let next;
    if (d.kind === 'committee') {
      if (!data.orderNo) throw userError_('บันทึกเลขคำสั่งแต่งตั้งกรรมการก่อน');
      const liable = input.liable === 'yes';
      Object.assign(base, { people: data.people, orderNo: '', refOrder: data.orderNo, cause: text_(input.cause, 'สาเหตุ', 600, true), liable: liable ? text_(input.liableName, 'ผู้ที่ต้องรับผิด', 200, true) : '',
        opinion: oneOf_(input.opinion, FACT_OPINIONS, 'ความเห็น'), opinionNote: text_(input.opinionNote, 'ความเห็นอื่น', 200) });
      base.way = base.opinion === FACT_OPINIONS[0] ? oneOf_(input.way, DISPOSE_WAYS, 'วิธีจำหน่าย') : '';
      next = ['fact', 'รายงานผลการสอบหาข้อเท็จจริง'];
    } else if (d.kind === 'fact') {
      if (data.opinion !== FACT_OPINIONS[0]) throw userError_('คณะกรรมการไม่ได้เสนอให้จำหน่าย');
      base.way = data.way;
      next = ['dispose', 'ขออนุญาตจำหน่ายครุภัณฑ์ตามรายการ'];
    } else if (d.kind === 'dispose') {
      Object.assign(base, { people: people_(input.people), way: oneOf_(input.way, DISPOSE_WAYS, 'วิธีจำหน่าย') });
      next = ['sale', 'ขอแต่งตั้งคณะกรรมการจำหน่ายพัสดุ'];
    } else throw userError_('ไม่มีเอกสารถัดไป');
    data.closed = true; // ฉบับใหม่ถือรายการต่อ
    update_('docs', Object.assign(d, { data: JSON.stringify(data), status: DOC.DONE, doneAt: now_().slice(0, 10), updatedAt: now_() }));
    const files = savePhotos_('อค.07', input.photos, MAX_DOC_PHOTOS);
    return addDoc_(me, next[0], { subject: next[1], data: base, files: files.length ? files : json_(d.files, []) }).no;
  });
  mailNext_(created);
  return Object.assign(staffLoad_(token), { created: created });
}

/** เลขและวันที่ของคำสั่งโรงเรียนที่ลงนามแล้ว */
function saveOrder_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if ((d.kind !== 'committee' && d.kind !== 'sale') || d.status !== DOC.APPROVED) throw userError_('บันทึกคำสั่งได้หลังลงนามครบแล้ว');
    data.orderNo = text_(input.orderNo, 'เลขที่คำสั่ง', 30, true);
    data.orderDate = dateBetween_(input.date, d.createdAt.slice(0, 10), 'วันที่คำสั่ง');
    return ['บันทึกคำสั่ง', data.orderNo];
  });
}

/** จำหน่ายเสร็จ หรือจบเรื่องเมื่อกรรมการเห็นควรซ่อมใช้ต่อ */
function finishDisposal_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.status !== DOC.APPROVED) throw userError_('ลงนามยังไม่ครบ หรือดำเนินการไปแล้ว');
    if (d.kind === 'fact' && data.opinion !== FACT_OPINIONS[0]) {
      setStatus_(data.items, me.email, 'ชำรุด', 'ไม่จำหน่าย ' + d.no);
      Object.assign(d, { status: DOC.DONE, doneAt: now_().slice(0, 10) });
      data.closed = true;
      return ['จบเรื่อง ไม่จำหน่าย', data.opinion];
    }
    if (d.kind !== 'sale' || !data.orderNo) throw userError_('บันทึกเลขคำสั่งแต่งตั้งกรรมการจำหน่ายก่อน');
    const date = dateBetween_(input.date, data.orderDate, 'วันที่จำหน่าย');
    data.sold = { date: date, way: oneOf_(input.way, DISPOSE_WAYS, 'วิธีจำหน่าย'), amount: number_(input.amount, 'เงินที่ได้รับ'), to: text_(input.to, 'ผู้ซื้อหรือผู้รับ', 150), due: addDays_(date, REPORT_DAYS) };
    setStatus_(data.items, me.email, SOLD, 'จำหน่าย ' + d.no);
    Object.assign(d, { status: DOC.DONE, doneAt: date });
    return ['จำหน่ายแล้ว', data.sold.way + ' ' + date];
  });
}

/** ลงจ่ายจากทะเบียนและแจ้ง สตง. */
function reportDisposal_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.kind !== 'sale' || !data.sold) throw userError_('ยังไม่ได้บันทึกการจำหน่าย');
    data.sold.reported = dateBetween_(input.date, data.sold.date, 'วันที่แจ้ง');
    data.sold.reportNo = text_(input.reportNo, 'เลขที่หนังสือแจ้ง', 60);
    data.closed = true;
    return ['ลงจ่ายและแจ้ง สตง.', data.sold.reported];
  });
}

/** เอกสารตกไป คืนสภาพเดิม ถ้ามีฉบับก่อนหน้าให้ฉบับนั้นกลับมารอดำเนินการ */
function dropDisposal_(d, me, data) {
  if (data.from) {
    const before = read_('docs').find((x) => x.no === data.from);
    const old = json_(before.data, {});
    delete old.closed;
    update_('docs', Object.assign(before, { data: JSON.stringify(old), status: DOC.APPROVED, doneAt: '' }));
    return;
  }
  setStatus_(data.items || [], me.email, (x) => (x.was === WAITING ? 'ชำรุด' : x.was), 'ยกเลิกเสนอจำหน่าย ' + d.no);
}

/** เปลี่ยนตัวใหม่: ลงทะเบียนตัวใหม่ ตัวเก่าเป็นรอจำหน่าย และออก อค.07 พร้อมกัน */
function replaceAsset_(token, input) {
  const me = requireEdit_(token, AREA.ASSET);
  const reason = text_(input.reason, 'เหตุที่ขอจำหน่าย', 200, true);
  if (!Array.isArray(input.photos) || !input.photos.length) throw userError_('ต้องแนบรูปสภาพตัวเก่าอย่างน้อย 1 รูป');
  const no = withLock_(() => {
    const old = findAsset_(input.id);
    takeItems_(me, [{ id: old.id, reason: reason }]); // ตรวจก่อนลงทะเบียนตัวใหม่
    const added = addAssets_(me, { typeCode: old.typeCode, buildingId: old.buildingId, room: old.room, fy: String(fiscalYear_()), count: '1', name: input.name || old.name, unit: old.unit, price: input.price, acquired: input.acquired, life: input.life || old.life,
      department: old.department, keeper: old.keeper, brand: input.brand, docNo: input.docNo, budget: input.budget })[0];
    const items = takeItems_(me, [{ id: old.id, reason: reason, newCode: added.code }]);
    const d = addDoc_(me, 'dispose', { subject: 'ขออนุญาตจำหน่ายครุภัณฑ์ตามรายการ', data: { items: items, requester: me.name, repairNo: text_(input.repairNo, 'งานซ่อม', 40), replaced: true }, files: savePhotos_('อค.07', input.photos, MAX_DOC_PHOTOS) });
    setStatus_(items, me.email, WAITING, 'เปลี่ยนตัวใหม่ ' + added.code);
    return d.no;
  });
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

// ---------- แบบขอเคลื่อนย้าย ----------

/** ลงนามครบแล้วระบบย้ายให้ เลขครุภัณฑ์คงเดิม */
function createMove_(token, input) {
  const me = requireStaff_(token);
  const can = scope_(me);
  if (!canEdit_(me, AREA.ASSET) && me.role !== ROLE.KEEPER) throw userError_('เฉพาะเจ้าหน้าที่พัสดุหรือผู้รับผิดชอบห้อง');
  const building = findBuilding_(input.buildingId);
  const room = findRoom_(building.id, input.room).number;
  const ids = (Array.isArray(input.ids) ? input.ids : []).map(String);
  if (!ids.length || ids.length > 30) throw userError_('เลือกครุภัณฑ์ 1 ถึง 30 รายการ');
  const data = { requester: text_(input.requester, 'ชื่อผู้ขอ', 100, true), title: text_(input.title, 'ตำแหน่ง', 100), department: text_(input.department, 'กลุ่มสาระ/ฝ่ายงาน', 100), purpose: text_(input.purpose, 'เพื่อใช้ในงาน', 200, true), to: { buildingId: building.id, building: building.name, room: room } };
  let request = null;
  const no = withLock_(() => {
    if (input.requestId) request = takeRequest_(me, input.requestId, 'move');
    const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
    data.items = ids.map((id) => {
      const a = findAsset_(id);
      if (!can(a.buildingId, a.room)) throw userError_('ครุภัณฑ์นี้อยู่นอกห้องที่ท่านรับผิดชอบ');
      if (a.status === SOLD || (a.buildingId === building.id && a.room === room)) throw userError_(a.code + ' ย้ายไปห้องนี้ไม่ได้');
      return { id: a.id, code: a.code, name: a.name, from: (names[a.buildingId] || '-') + ' / ' + (a.room || '-') };
    });
    const made = addDoc_(me, 'move', { subject: 'ขอเคลื่อนย้ายครุภัณฑ์ ' + ids.length + ' รายการไป ' + building.name + ' ห้อง ' + room, buildingId: building.id, data: data }).no;
    linkRequest_(me, request, made);
    return made;
  });
  mailRequester_(request, 'รับเรื่องแล้ว', '');
  mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

function moveAll_(d, me, data) {
  read_('assets').filter((a) => data.items.some((x) => x.id === a.id) && a.status !== SOLD).forEach((a) => {
    const from = data.items.find((x) => x.id === a.id).from;
    update_('assets', Object.assign(a, { buildingId: data.to.buildingId, room: data.to.room }));
    log_(a.id, me.email, 'ย้าย', from.replace(' / ', ' ห้อง ') + ' → ' + data.to.building + ' ห้อง ' + data.to.room + ' (' + d.no + ' ' + data.purpose + ')');
  });
}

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

// ยื่นเรื่อง อค. โดยผู้ได้รับสิทธิ์ของแต่ละกลุ่มสาระหรือกลุ่มงาน
// อค.04 ทุกคนแจ้งและเห็นได้ จึงไม่อยู่ในรายการนี้ เรื่องอื่นเห็นเฉพาะผู้ที่ตั้งไว้ และเห็นเฉพาะของกลุ่มตัวเอง
// คำขอยังไม่มีเลข อค. เจ้าหน้าที่ของสายงานตรวจและออกเอกสารจากคำขอ ผู้ยื่นติดตามต่อได้

const REQUEST = { NEW: 'รอรับเรื่อง', TAKEN: 'รับเรื่องแล้ว', RETURNED: 'ไม่รับเรื่อง', CANCELLED: 'ยกเลิก' };
// areas = สายงานที่รับเรื่อง และหัวหน้างานที่ตั้งสิทธิ์ได้
const REQUEST_KINDS = {
  reno: { label: 'อค.02 ขอปรับปรุงอาคาร', areas: ['อาคารสถานที่'] },
  credit: { label: 'อค.03 ขอเครดิตสินค้า', areas: ['อาคารสถานที่', 'พัสดุ'] },
  dispose: { label: 'อค.07 ขอจำหน่ายครุภัณฑ์', areas: ['พัสดุ'] },
  move: { label: 'ขอเคลื่อนย้ายครุภัณฑ์', areas: ['พัสดุ'] },
};
const MAX_GRANTS = 300;

const manageKind_ = (me, kind) => REQUEST_KINDS[kind].areas.some((a) => canManage_(me, a));
const manageKinds_ = (me) => Object.keys(REQUEST_KINDS).filter((k) => manageKind_(me, k));
const grantKinds_ = (g) => json_(g.kinds, []).filter((k) => Object.prototype.hasOwnProperty.call(REQUEST_KINDS, k));
const grantView_ = (g) => Object.assign(clean_(g), { kinds: grantKinds_(g) });
const grantsOf_ = (email) => read_('grants').filter((g) => g.email.toLowerCase() === email).map(grantView_).filter((g) => g.kinds.length);
const requestArea_ = (r) => (r.kind === 'credit' ? KIND[json_(r.data, {}).kind].area : REQUEST_KINDS[r.kind].areas[0]);

// ---------- ตั้งสิทธิ์ ----------

/** หนึ่งแถวต่อคนต่อกลุ่ม หัวหน้างานแก้ได้เฉพาะเรื่องในสายของตน เรื่องของสายอื่นคงเดิม */
function saveGrant_(token, input) {
  const me = requireStaff_(token);
  const mine = manageKinds_(me);
  if (!mine.length) throw userError_('เฉพาะหัวหน้างานที่ตั้งสิทธิ์ยื่นเรื่องได้');
  const email = checkEmail_(input.email);
  const name = text_(input.name, 'ชื่อ-สกุล', 100, true);
  const unit = text_(input.unit, 'กลุ่มสาระหรือกลุ่มงาน', 100, true);
  const wanted = (Array.isArray(input.kinds) ? input.kinds : []).map(String);
  withLock_(() => {
    const all = read_('grants');
    const old = all.find((g) => g.email.toLowerCase() === email && g.unit === unit);
    const had = old ? grantKinds_(old) : [];
    if (wanted.some((k) => mine.indexOf(k) < 0 && had.indexOf(k) < 0)) throw userError_('ให้สิทธิ์ได้เฉพาะเรื่องในสายงานของตน');
    const kinds = Object.keys(REQUEST_KINDS).filter((k) => (mine.indexOf(k) < 0 ? had : wanted).indexOf(k) >= 0);
    if (!kinds.length) throw userError_('กรุณาเลือกเรื่องที่ให้ยื่นได้อย่างน้อย 1 เรื่อง');
    if (!old && all.length >= MAX_GRANTS) throw userError_('ตั้งสิทธิ์ครบจำนวนแล้ว');
    const next = { email: email, unit: unit, name: name, kinds: JSON.stringify(kinds) };
    if (old) update_('grants', Object.assign(next, { id: old.id, row: old.row })); else append_('grants', Object.assign(next, { id: Utilities.getUuid().slice(0, 8) }));
    log_(email, me.email, old ? 'แก้สิทธิ์ยื่นเรื่อง' : 'ให้สิทธิ์ยื่นเรื่อง', unit + ' ' + kinds.map((k) => REQUEST_KINDS[k].label).join(', '));
  });
  return staffLoad_(token);
}

function removeGrant_(token, id) {
  const me = requireStaff_(token);
  const mine = manageKinds_(me);
  withLock_(() => {
    const g = read_('grants').find((x) => x.id === String(id));
    if (!g) throw userError_('ไม่พบรายการ');
    const left = grantKinds_(g).filter((k) => mine.indexOf(k) < 0);
    if (left.length === grantKinds_(g).length) throw userError_('ไม่มีสิทธิ์ดำเนินการรายการนี้');
    if (left.length) update_('grants', Object.assign(g, { kinds: JSON.stringify(left) })); else deleteRow_('grants', g.row);
    log_(g.email, me.email, 'ยกเลิกสิทธิ์ยื่นเรื่อง', g.unit);
  });
  return staffLoad_(token);
}

// ---------- ผู้ยื่นเรื่อง ----------

/** สิทธิ์ของผู้ใช้ และเรื่องของกลุ่มตัวเองเฉพาะชนิดที่ได้รับสิทธิ์ ไม่ส่งเบอร์โทรและอีเมลของผู้อื่น */
function getRequests_(token) {
  const email = requireUser_(token);
  const grants = grantsOf_(email);
  if (!grants.length) return { grants: [], list: [] };
  const can = (unit, kind) => grants.some((g) => g.unit === unit && g.kinds.indexOf(kind) >= 0);
  const names = read_('buildings').reduce((o, b) => { o[b.id] = b.name; return o; }, {});
  const place = (id, room) => (names[id] || '') + (room ? ' ห้อง ' + room : '');
  const docs = read_('docs');
  const credits = read_('credits');
  const state = (no) => {
    const d = docs.find((x) => x.no === no) || credits.find((x) => x.no === no);
    const waiting = d && (docOpen_(d) ? json_(d.steps, []).find((s) => !s.result) : null);
    return d ? { status: d.status, waiting: waiting ? waiting.role : '', note: d.note } : {};
  };
  const requests = read_('requests');
  const list = requests.filter((r) => can(r.unit, r.kind)).map((r) => Object.assign({ id: r.id, createdAt: r.createdAt, kind: r.kind, unit: r.unit, status: r.status, name: r.name, subject: r.subject, place: place(r.buildingId, r.room), docNo: r.docNo, waiting: '', note: r.note, mine: r.email === email },
    r.docNo ? state(r.docNo) : {}));
  // อค.02 ที่เจ้าหน้าที่ออกให้กลุ่มนี้โดยตรง
  const linked = requests.map((r) => r.docNo);
  docs.filter((d) => d.kind === 'reno' && d.status !== DOC.DRAFT && linked.indexOf(d.no) < 0).forEach((d) => {
    const data = json_(d.data, {});
    if (can(data.group, 'reno')) list.push(Object.assign({ id: d.no, createdAt: d.createdAt, kind: 'reno', unit: data.group, name: data.requester, subject: d.subject, place: place(d.buildingId, ''), docNo: d.no, mine: false }, state(d.no)));
  });
  return { grants: grants.map((g) => ({ unit: g.unit, kinds: g.kinds })), labels: Object.keys(REQUEST_KINDS).reduce((o, k) => { o[k] = REQUEST_KINDS[k].label; return o; }, {}), list: list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 200) };
}

/** ครุภัณฑ์จากห้องเดียวกันที่ผู้ยื่นเลือก */
function requestAssets_(input, building, room, reason) {
  const sent = Array.isArray(input.items) ? input.items : [];
  if (!sent.length || sent.length > 30) throw userError_('เลือกครุภัณฑ์ 1 ถึง 30 รายการ');
  const inRoom = getRoomAssets_(building.id, room);
  const busy = busyAssets_();
  return sent.map((x) => {
    const a = inRoom.find((v) => v.id === String(x.id));
    if (!a) throw userError_('ไม่พบครุภัณฑ์ในห้องนี้');
    if (busy[a.id]) throw userError_(a.name + ' อยู่ระหว่างเอกสารจำหน่ายแล้ว');
    return { id: a.id, code: a.code, name: a.name, reason: text_(x.reason, 'สภาพหรือเหตุผล', 200, reason) };
  });
}

const REQUEST_SHAPES = {
  reno(input, r) {
    const add = lines_(input.add, 'รายการปรับปรุง');
    if (!add.length) throw userError_('กรุณาระบุรายการปรับปรุงอย่างน้อย 1 ข้อ');
    r.subject = text_(input.subject, 'เรื่องที่ขอปรับปรุง', 200, true);
    return { place: text_(input.place, 'สถานที่', 150, true), problem: text_(input.problem, 'พบว่า', 600, true), add: add, estimate: number_(input.estimate, 'ประมาณการ') };
  },
  credit(input, r) {
    const job = read_('repairs').find((x) => x.no === String(input.repairNo));
    if (!job || [REPAIR.REJECTED, REPAIR.CANCELLED].indexOf(job.status) >= 0) throw userError_('กรุณาเลือกงานแจ้งซ่อมที่ใช้วัสดุ');
    const items = (Array.isArray(input.items) ? input.items : []).filter((m) => String(m.name || '').trim()).map((m) => ({ name: text_(m.name, 'รายการ', 150), qty: number_(m.qty, 'จำนวน'), unit: text_(m.unit, 'หน่วย', 30) }));
    if (!items.length || items.length > 30 || items.some((m) => !(Number(m.qty) > 0))) throw userError_('ระบุรายการสินค้า 1 ถึง 30 รายการ พร้อมจำนวน');
    r.buildingId = job.buildingId;
    r.room = job.room;
    r.subject = 'ขอเครดิตสินค้า ' + items.length + ' รายการ สำหรับ ' + job.no;
    return { kind: job.kind, repairNo: job.no, supplier: text_(input.supplier, 'ร้าน', 150), items: items };
  },
  dispose(input, r, building) {
    const items = requestAssets_(input, building, r.room, true);
    r.subject = 'ขอจำหน่ายครุภัณฑ์ ' + items.length + ' รายการ';
    return { items: items };
  },
  move(input, r, building) {
    const to = findBuilding_(input.toBuildingId);
    const room = findRoom_(to.id, input.toRoom).number;
    if (to.id === building.id && room === r.room) throw userError_('ห้องใหม่ต้องต่างจากห้องเดิม');
    const items = requestAssets_(input, building, r.room, false);
    r.subject = 'ขอเคลื่อนย้ายครุภัณฑ์ ' + items.length + ' รายการไป ' + to.name + ' ห้อง ' + room;
    return { items: items, purpose: text_(input.purpose, 'เพื่อไปใช้ในงาน', 200, true), to: { buildingId: to.id, room: room } };
  },
};

function submitRequest_(token, input) {
  const email = requireUser_(token);
  const kind = oneOf_(input.kind, Object.keys(REQUEST_KINDS), 'เรื่องที่ยื่น');
  const unit = String(input.unit || '');
  const allowed = () => { if (!grantsOf_(email).some((g) => g.unit === unit && g.kinds.indexOf(kind) >= 0)) throw userError_('ท่านยังไม่ได้รับสิทธิ์ยื่นเรื่องนี้ ติดต่อหัวหน้างานของสายงาน'); };
  allowed();
  const r = { id: Utilities.getUuid().slice(0, 8), kind: kind, status: REQUEST.NEW, email: email, unit: unit,
    name: text_(input.name, 'ชื่อ-สกุล', 100, true), position: text_(input.position, 'ตำแหน่ง', 100, true), phone: text_(input.phone, 'เบอร์ติดต่อ', 20, true) };
  const building = kind === 'credit' ? null : findBuilding_(input.buildingId);
  if (building) {
    r.buildingId = building.id;
    r.room = kind === 'reno' ? '' : findRoom_(building.id, input.room).number;
  }
  r.data = JSON.stringify(REQUEST_SHAPES[kind](input, r, building));
  if (r.data.length > 40000) throw userError_('รายละเอียดยาวเกินไป'); // ช่องในชีตเก็บได้ 50,000 ตัวอักษร
  withLock_(() => {
    allowed();
    const today = now_().slice(0, 10);
    const todays = read_('requests').filter((x) => x.createdAt.slice(0, 10) === today);
    if (todays.filter((x) => x.email === email).length >= DAILY_PER_EMAIL || todays.length >= DAILY_ALL) throw userError_('วันนี้มีการยื่นเรื่องครบจำนวนแล้ว กรุณาติดต่อเจ้าหน้าที่');
    r.createdAt = r.updatedAt = now_();
    r.files = JSON.stringify(savePhotos_('คำขอ-' + r.id, input.photos, MAX_DOC_PHOTOS));
    append_('requests', r);
    log_(r.id, email, 'ยื่นเรื่อง', REQUEST_KINDS[kind].label + ' ' + r.subject);
  });
  const area = requestArea_(r);
  read_('staff').filter((s) => (s.role === ROLE.HEAD || s.role === ROLE.OFFICER) && s.area === area && wantsMail_(s.email, 'job'))
    .forEach((s) => mail_(s.email, 'มีเรื่องยื่นใหม่ ' + REQUEST_KINDS[kind].label, unit + ' โดย ' + r.name + '\n' + r.subject));
  return getRequests_(token);
}

/** ผู้ยื่นถอนเรื่องของตนได้จนกว่าเจ้าหน้าที่รับเรื่อง */
function cancelRequest_(token, id) {
  const email = requireUser_(token);
  withLock_(() => {
    const r = read_('requests').find((x) => x.id === String(id) && x.email === email);
    if (!r) throw userError_('ไม่พบเรื่องที่ยื่น');
    if (r.status !== REQUEST.NEW) throw userError_('เจ้าหน้าที่ดำเนินการแล้ว ยกเลิกไม่ได้');
    update_('requests', Object.assign(r, { status: REQUEST.CANCELLED, updatedAt: now_() }));
    log_(r.id, email, 'ถอนเรื่องที่ยื่น', '');
  });
  return getRequests_(token);
}

// ---------- เจ้าหน้าที่รับเรื่อง ----------

/** เรื่องที่รอรับ เฉพาะสายที่ผู้ใช้คนนี้ออกเอกสารได้ */
function waitingRequests_(me) {
  return read_('requests').filter((r) => r.status === REQUEST.NEW && canEdit_(me, requestArea_(r))).map((r) => Object.assign(clean_(r), { data: json_(r.data, {}), files: json_(r.files, []) }));
}

function returnRequest_(token, id, reason) {
  const me = requireStaff_(token);
  let r;
  withLock_(() => {
    r = takeRequest_(me, id);
    update_('requests', Object.assign(r, { status: REQUEST.RETURNED, note: text_(reason, 'เหตุผล', 300, true), by: me.email, updatedAt: now_() }));
    log_(r.id, me.email, 'ไม่รับเรื่อง', r.note);
  });
  mailRequester_(r, 'เจ้าหน้าที่ไม่รับเรื่อง', 'เหตุผล: ' + r.note);
  return staffLoad_(token);
}

/** คำขอที่จะนำไปออกเอกสาร ต้องเรียกภายใน withLock_ */
function takeRequest_(me, id, kind) {
  const r = read_('requests').find((x) => x.id === String(id));
  if (!r || (kind && r.kind !== kind) || !canEdit_(me, requestArea_(r))) throw userError_('ไม่พบเรื่องที่ยื่น');
  if (r.status !== REQUEST.NEW) throw userError_('เรื่องนี้ดำเนินการไปแล้ว กรุณาเปิดรายการใหม่');
  return r;
}

/** ผูกเลขเอกสารกับคำขอ ต้องเรียกภายใน withLock_ */
function linkRequest_(me, r, no) {
  if (!r) return;
  update_('requests', Object.assign(r, { status: REQUEST.TAKEN, docNo: no, by: me.email, updatedAt: now_() }));
  log_(no, me.email, 'รับเรื่องจาก' + r.unit, r.name);
}

function mailRequester_(r, what, note) {
  if (!r) return;
  try {
    MailApp.sendEmail({ to: r.email, name: SENDER, subject: what + ' ' + (r.docNo || REQUEST_KINDS[r.kind].label), body: r.subject + (note ? '\n' + note : '') + '\n\nติดตามได้ที่เมนูยื่นเรื่องของ School Care' });
  } catch (e) { console.error(e.stack || e); }
}
const requestOf_ = (no) => read_('requests').find((r) => r.docNo === String(no));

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
  run('saveGrant', token, { email: who.email, name: who.name, unit: who.department, kinds: Object.keys(REQUEST_KINDS) });
  run('submitRequest', teacher, { ...who, kind: 'reno', unit: who.department, subject: 'พื้นห้องพักครู', place: 'ห้อง 112', problem: 'กระเบื้องแตกหลายจุด เสี่ยงต่อการสะดุดล้ม', add: ['รื้อกระเบื้องเดิม', 'ปูกระเบื้องชนิดกันลื่น'], estimate: '18000' });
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
