const $ = (s) => document.querySelector(s);
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const readForm = (form) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));

// แถบบนโปร่งใสเมื่ออยู่บนแบนเนอร์ และทึบเมื่อเลื่อนลง
const onScroll = () => document.documentElement.classList.toggle('scrolled', scrollY > 24);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// เรียก Apps Script แบบ text/plain เพื่อไม่ให้เบราว์เซอร์ส่ง preflight ซึ่ง Apps Script ตอบไม่ได้
async function call(action, ...args) {
  if (!API_URL) throw new Error('ระบบกำลังติดตั้ง ยังใช้งานไม่ได้ในขณะนี้'); // ใส่ลิงก์ /exec ใน config.js
  let out;
  try {
    const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ action, args }), credentials: 'omit' });
    out = await res.json();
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
