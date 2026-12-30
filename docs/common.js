const $ = (s) => document.querySelector(s);
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const option = (value, label, chosen) => `<option value="${esc(value)}"${String(value) === String(chosen) ? ' selected' : ''}>${esc(label)}</option>`;
const options = (list, chosen, blank) => (blank === undefined ? '' : option('', blank, chosen)) + list.map((x) => (Array.isArray(x) ? option(x[0], x[1], chosen) : option(x, x, chosen))).join('');
const input = (name, label, value, extra) => `<label>${esc(label)}<input name="${name}" value="${esc(value)}" ${extra || ''}></label>`;
const select = (name, label, list, chosen, blank, extra) => `<label>${esc(label)}<select name="${name}" ${extra || ''}>${options(list, chosen, blank)}</select></label>`;
/** คอลัมน์บนจอกว้างตามต้นแบบ จอแคบเรียงลงมา */
const cols = (kind, ...list) => `<div class="cols ${kind}">${list.map((x) => `<div class="col">${x}</div>`).join('')}</div>`;
// รายการเลือกชุดเดียวกับระบบจองรถ มี "อื่นๆ" ให้พิมพ์เอง
const FREE = 'อื่นๆ โปรดระบุ';
const LISTS = {
  position: ['ผู้บริหารสถานศึกษา', 'ครู', 'บุคลากร'],
  department: [...['ภาษาไทย', 'คณิตศาสตร์', 'วิทยาศาสตร์และเทคโนโลยี', 'สังคมศึกษา ศาสนา และวัฒนธรรม', 'สุขศึกษาและพลศึกษา', 'ศิลปะ', 'การงานอาชีพ', 'ภาษาต่างประเทศ'].map((x) => 'กลุ่มสาระการเรียนรู้' + x),
    'กลุ่มงานแนะแนว', 'กลุ่มบริหารงานวิชาการ', 'กลุ่มบริหารงบประมาณ', 'กลุ่มบริหารงานบุคคล', 'กลุ่มบริหารทั่วไป'],
};

/** ช่องเลือกพร้อมช่องพิมพ์เองที่โผล่เมื่อเลือกอื่นๆ ค่าเดิมที่ไม่อยู่ในรายการจะลงช่องพิมพ์เอง */
function pickField(name, label, value, required) {
  const own = !!value && !LISTS[name].includes(value);
  const need = required ? 'required' : '';
  return `<div><label>${label}<select name="${name}" data-pick ${need}><option value="">เลือก${label}</option>${[...LISTS[name], FREE].map((x) => `<option${x === (own ? FREE : value) ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    <label${own ? '' : ' hidden'}>ระบุ${label}<input name="${name}Other" maxlength="100" value="${own ? esc(value) : ''}" pattern=".*\\S.*" required${own ? '' : ' disabled'}></label></div>`;
}

function showOther(select) {
  const box = select.form.elements[select.name + 'Other'];
  box.parentNode.hidden = box.disabled = select.value !== FREE;
}
document.addEventListener('change', (e) => { if (e.target.matches('[data-pick]')) showOther(e.target); });

/** เติมค่าเดิมลงแบบฟอร์ม */
function fillForm(form, values) {
  [...form.elements].forEach((x) => {
    if (!x.name || x.name.endsWith('Other')) return;
    const value = values[x.name] || '';
    if (!('pick' in x.dataset)) { x.value = value; return; }
    const own = !!value && !LISTS[x.name].includes(value);
    x.value = own ? FREE : value;
    form.elements[x.name + 'Other'].value = own ? value : '';
    showOther(x);
  });
}

function readForm(form) {
  const f = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
  Object.keys(LISTS).forEach((k) => {
    if (f[k] === FREE) f[k] = f[k + 'Other'];
    delete f[k + 'Other'];
  });
  return f;
}

// แถบบนโปร่งใสเมื่ออยู่บนแบนเนอร์ และทึบเมื่อเลื่อนลง
const onScroll = () => document.documentElement.classList.toggle('scrolled', scrollY > 24);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// เรียก Apps Script แบบ text/plain เพื่อไม่ให้เบราว์เซอร์ส่ง preflight ซึ่ง Apps Script ตอบไม่ได้
// ยังไม่ได้ใส่ลิงก์ /exec ใน config.js = โหมดทดลอง ใช้ข้อมูลสมมติในเครื่อง ไม่ส่งอะไรออกไป
const demo = API_URL ? null : createDemo();

async function call(action, ...args) {
  let out;
  try {
    const body = JSON.stringify({ action, args });
    out = demo ? demo.post(body) : await (await fetch(API_URL, { method: 'POST', body, credentials: 'omit' })).json();
  } catch (e) {
    throw new Error('ติดต่อระบบไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง');
  }
  if (out.error) throw Object.assign(new Error(out.error), { signIn: out.signIn });
  return out.data;
}

function message(text, bad) {
  const m = $('#msg');
  m.hidden = !text;
  m.textContent = text || '';
  m.className = bad ? 'bad' : '';
  if (text) m.scrollIntoView({ block: 'center' });
}

/** ย่อรูปเป็น JPEG กว้างหรือสูงไม่เกิน 1200 ก่อนส่ง */
async function shrink(file) {
  const image = await createImageBitmap(file).catch(() => { throw new Error('เปิดรูป ' + file.name + ' ไม่ได้'); });
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } },
  set(key, value) { try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch (e) { /* เก็บในเครื่องไม่ได้ ใช้ได้จนกว่าจะปิดหน้า */ } },
};

if (demo) {
  $('#demoBar').hidden = false;
  $('#demoReset').onclick = () => { demo.reset(); try { sessionStorage.clear(); } catch (e) { /* ไม่มีที่เก็บ */ } location.reload(); };
}

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
/** '2026-12-24...' เป็น '24 ธันวาคม 2569' */
const thaiDate = (iso) => (iso ? Number(iso.slice(8, 10)) + ' ' + MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + (Number(iso.slice(0, 4)) + 543) : '');
// สถานะที่เก็บในชีตใช้คำว่าอนุมัติ แต่ อค.04 คือการขออนุญาต จึงแสดงเป็นอนุญาต
const allowText = (s) => String(s || '').replace(/อนุมัติ/g, 'อนุญาต');
const repairTag = (status) => `<span class="tag ${{ ซ่อมเสร็จ: '', อนุมัติแล้ว: '', ไม่อนุมัติ: 'bad', ยกเลิก: 'off' }[status] ?? 'wait'}">${esc(allowText(status))}</span>`;

/** ป้ายบอกว่าใครกำลังใช้ระบบ สีตามสายงาน มีข้อความกำกับเสมอ */
function showWho(name, role, tone, duty) {
  const box = $('#who');
  box.textContent = '';
  box.className = name ? 'who ' + (tone || '') : '';
  document.querySelector('header').className = name && tone ? tone : '';
  if (!name) return;
  // อักษรย่อ: ตัดคำนำหน้าและสระนำ เอาพยัญชนะตัวแรกของชื่อและสกุล
  const initials = name.replace(/^(นางสาว|นาง|นาย)\s*/, '').split(/\s+/).slice(0, 2).map((w) => w.replace(/^[เแโใไ]/, '').charAt(0)).join('');
  const add = (parent, tag, cls, text) => { const el = parent.appendChild(document.createElement(tag)); el.className = cls; el.textContent = text; return el; };
  add(box, 'i', 'avatar', initials).setAttribute('aria-hidden', 'true');
  const text = add(box, 'span', 'who-text', '');
  add(text, 'b', '', name);
  add(text, 'small', '', role);
  if (duty) add(text, 'em', '', duty);
}
