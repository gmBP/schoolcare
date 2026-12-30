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
