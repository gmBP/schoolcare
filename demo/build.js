// สร้าง docs/demo.js จากโค้ดจริงใน src/ เพื่อให้โหมดทดลองทำงานเหมือนระบบจริง: npm run demo
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function build() {
  const files = ['demo/shim.js', ...['Code', 'Store', 'Auth', 'Staff', 'Buildings', 'Assets', 'Repairs', 'Reports', 'Credits', 'Docs', 'Maintain', 'Renovate', 'Dispose', 'Survey', 'Forms', 'Requests'].map((n) => 'src/' + n + '.gs'), 'demo/seed.js'];
  return '// ไฟล์นี้สร้างด้วย npm run demo ห้ามแก้ตรง ๆ ใช้เฉพาะเมื่อยังไม่ได้ใส่ API_URL\nfunction createDemo() {\n' + files.map(read).join('\n') + '}\n';
}
if (require.main === module) fs.writeFileSync(path.join(root, 'docs', 'demo.js'), build());
module.exports = build;
