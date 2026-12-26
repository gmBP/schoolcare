// ลองหน้าเว็บในเครื่องด้วยระบบหลังบ้านจำลองและข้อมูลสมมติ: npm run serve
// เข้าใช้ด้วย owner@bp-school.ac.th รหัสผ่าน demo1234
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createApp } = require('./gas');

const DOCS = path.join(__dirname, '..', 'docs');
const EMAIL = 'owner@bp-school.ac.th';
const app = createApp({ now: new Date().toISOString() });
const key = crypto.pbkdf2Sync('demo1234', 'schoolcare|' + EMAIL, 600000, 32, 'sha256').toString('hex');
app.run('staffVerifyCode', app.run('staffRequestCode', EMAIL), app.code(), key);
const token = app.run('staffSignIn', EMAIL, key).token;
let db;
for (const [name, floors] of [['อาคาร 1', '4'], ['อาคาร 2', '4'], ['อาคารหอประชุม', '2']]) {
  db = app.run('saveBuilding', token, { name, type: 'อาคารเรียน', floors, fy: '2540', area: '1200', structure: { ฐานราก: 'คอนกรีตเสริมเหล็ก' }, systems: { ไฟฟ้า: '3 เฟส' } });
}
const buildingId = db.buildings[0].id;
for (const [number, name] of [['111', 'ห้องเรียน'], ['112', 'ห้องพักครู'], ['113', 'ห้องปฏิบัติการ']]) app.run('saveRoom', token, { buildingId, number, name, floor: '1', unit: 'ภาษาไทย' });
app.sheet('ชนิดครุภัณฑ์').rows.push(['01-014', 'ครุภัณฑ์สำนักงาน', 'เครื่องปรับอากาศ', 'เครื่อง', '8', '10']);
app.run('receiveAssets', token, { typeCode: '01-014', buildingId, room: '111', fy: '2568', count: '3', price: '25000', acquired: '2025-02-01', life: '10' });
app.run('saveDuty', token, { buildingId, fy: String(db.fy), email: EMAIL, basis: 'ได้รับมอบหมาย' });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
http.createServer((req, res) => {
  if (req.method === 'POST') {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => { app.now = Date.now(); res.end(JSON.stringify(app.post(body))); });
    return;
  }
  const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
  if (name === 'config.js') { res.setHeader('Content-Type', TYPES['.js']); return res.end("const API_URL = '/api';"); }
  const file = path.join(DOCS, path.normalize(name));
  if (!file.startsWith(DOCS + path.sep) || !fs.existsSync(file)) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
}).listen(process.env.PORT || 8080, '127.0.0.1', () => console.log('http://127.0.0.1:' + (process.env.PORT || 8080) + '/staff.html'));
