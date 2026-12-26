const $ = (s) => document.querySelector(s);
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const readForm = (form) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));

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
const repairTag = (status) => `<span class="tag ${{ ซ่อมเสร็จ: '', อนุมัติแล้ว: '', ไม่อนุมัติ: 'bad', ยกเลิก: 'off' }[status] ?? 'wait'}">${esc(status)}</span>`;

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
