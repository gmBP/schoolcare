// ผู้ใช้ทั่วไป: จำข้อมูลผู้แจ้งไว้ในเครื่อง แบบเดียวกับระบบจองรถและจองห้อง แจ้งซ่อม และติดตามงาน
const KEY = 'schoolcare-user';
let user = store.get(KEY);
let view = 'home';
let editing = false; // กำลังแก้ข้อมูลผู้แจ้ง
// ข้อมูลครบจึงใช้งานได้ คนที่เคยเข้าไว้ก่อนต้องเติมตำแหน่ง สังกัด และเบอร์
const ready = () => !!(user && user.token && user.position && user.department && user.phone) && !editing;
const PENDING_KEY = 'schoolcare-user-code';
let pending = store.get(PENDING_KEY); // รอกรอกรหัส เก็บไว้เพราะมือถืออาจโหลดหน้าใหม่ตอนสลับไปเปิดอีเมล
if (pending && Date.now() - pending.at > 10 * 60000) pending = null;
const setPending = (next) => { pending = next; store.set(PENDING_KEY, next); };
let places;
let wanted; // ห้องหรือครุภัณฑ์ที่จะกรอกให้ในแบบแจ้งซ่อม
const scanned = () => location.hash.match(/^#(asset|room)=(.+)$/); // มาจาก QR บนสติกเกอร์

const form = $('#report');
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;

async function busy(button, work) {
  if (button) button.disabled = true;
  message('');
  try { await work(); } catch (e) {
    if (e.signIn) { user = { ...user, token: '' }; store.set(KEY, user); show(); }
    message(e.message, true);
  } finally { if (button) button.disabled = false; }
}

function show(next) {
  view = next || view;
  if (view !== 'scan' && scanned()) history.replaceState(null, '', location.pathname);
  message('');
  const ok = ready();
  if (!ok && user && $('#user').hidden && !pending) fillMe();
  $('#user').hidden = ok || !!pending;
  $('#code').hidden = ok || !pending;
  if (pending) showCodeText();
  $('nav').hidden = $('#change').hidden = !ok;
  $('#staffLink').hidden = ok;
  showWho(ok ? user.name : '', 'ผู้แจ้งซ่อม', 'tone-all');
  $('.hero').hidden = !ok || view !== 'home';
  form.hidden = !ok || view !== 'report';
  $('#mine').hidden = !ok || view === 'report' || view === 'scan';
  $('#scan').hidden = !ok || view !== 'scan';
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === view));
  if (!ok) return;
  showReporter();
  scrollTo(0, 0);
  if (view === 'report') busy(null, openForm);
  else if (view === 'scan') busy(null, loadScan);
  else busy(null, loadMine);
}

function showReporter() {
  $('#reporter').innerHTML = `<b>${esc(user.name)}</b><br>${esc(user.position)} · ${esc(user.department)}<br><span class="mute">${esc(user.phone)} · ${esc(user.email)}</span>`;
}

/** เติมข้อมูลเดิมลงแบบเข้าใช้งาน */
function fillMe() {
  const [, title = '', first = '', last = ''] = String(user.name).match(/^(นางสาว|นาง|นาย|ดร\.|ผศ\.)?(\S*)\s*(.*)$/) || [];
  const values = { title, first, last, ...user };
  [...$('#user').elements].forEach((x) => { if (x.name) x.value = values[x.name] || ''; });
}

async function loadMine() {
  $('#list').innerHTML = '<p class="mute">กำลังโหลด…</p>';
  const rows = await call('getMyRepairs', user.token).catch((e) => { $('#list').innerHTML = ''; throw e; });
  $('#list').innerHTML = rows.map((r) => `<div class="item"><div class="row"><b>${esc(r.no)}</b>${repairTag(r.status)}</div>
    <div>${esc(r.detail)}</div><div class="mute">${esc(r.place)} · แจ้ง ${esc(thaiDate(r.createdAt))}${r.waiting ? ' · รอ ' + esc(r.waiting) : ''}</div></div>`).join('') || '<p class="mute">ยังไม่มีรายการแจ้งซ่อม</p>';
}

const assetStatus = (s) => `<span class="tag${s === 'ปกติ' ? '' : ' bad'}">${esc(s)}</span>`;
const reportButton = (label, to, primary) => `<button type="button"${primary ? ' class="primary block"' : ''} data-report="${esc(JSON.stringify(to))}">${esc(label)}</button>`;

/** ครุภัณฑ์หรือห้องตาม QR ที่สแกน */
async function loadScan() {
  const [, type, value] = scanned();
  const box = $('#scan');
  box.innerHTML = '<div class="card"><p class="mute">กำลังโหลด…</p></div>';
  const failed = (e) => { box.innerHTML = ''; throw e; };
  if (type === 'asset') {
    const a = await call('scanAsset', decodeURIComponent(value)).catch(failed);
    const gone = a.status === 'จำหน่ายแล้ว';
    box.innerHTML = `<div class="card"><h1>${esc(a.name)}</h1><p>${esc(a.code || '(ไม่มีเลข)')} ${assetStatus(a.status)}</p>
      <p>${esc(a.building)}${a.room ? ' ห้อง ' + esc(a.room) : ''}</p>
      ${gone || !a.room ? '' : reportButton('แจ้งซ่อมเครื่องนี้', { buildingId: a.buildingId, room: a.room, id: a.id }, true)}
      <p><a href="staff.html#asset=${esc(encodeURIComponent(a.id))}">เจ้าหน้าที่: เปิดทะเบียน</a></p></div>
      <div class="card"><h2>ประวัติแจ้งซ่อม</h2>${a.history.map((h) => `<div class="item"><div class="row"><b>${esc(thaiDate(h.date))}</b>${repairTag(h.status)}</div><div>${esc(h.symptom)}</div></div>`).join('') || '<p class="mute">ยังไม่เคยแจ้งซ่อม</p>'}</div>`;
    return;
  }
  const [buildingId, ...rest] = value.split('/').map(decodeURIComponent);
  const r = await call('scanRoom', buildingId, rest.join('/')).catch(failed);
  box.innerHTML = `<div class="card"><h1>ห้อง ${esc(r.room)}</h1><p>${esc(r.building)}${r.name ? ' · ' + esc(r.name) : ''}</p>
    <p>${reportButton('แจ้งซ่อมอาคารสถานที่ในห้องนี้', { kind: 'building', buildingId: r.buildingId, room: r.room })}</p></div>
    <div class="card"><h2>ครุภัณฑ์ในห้อง</h2>${r.assets.map((a) => `<div class="item"><div class="row"><b>${esc(a.name)}</b>${assetStatus(a.status)}</div>
      <div class="mute">${esc(a.code || '(ไม่มีเลข)')}</div>${reportButton('แจ้งซ่อม', { buildingId: r.buildingId, room: r.room, id: a.id })}</div>`).join('') || '<p class="mute">ยังไม่มีครุภัณฑ์ในทะเบียนของห้องนี้</p>'}</div>`;
}

/** กรอกอาคาร ห้อง และครุภัณฑ์ ตามที่สแกนมา */
async function applyWanted() {
  const to = wanted;
  wanted = null;
  if (!to) return;
  const e = form.elements;
  e.kind.value = to.kind || 'asset';
  e.buildingId.value = to.buildingId;
  fillRooms();
  e.room.value = to.room;
  await fillAssets();
  const box = [...$('#assets').querySelectorAll('input[type=checkbox]')].find((x) => x.value === to.id);
  if (box) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
}

async function openForm() {
  places = await call('getPlaces');
  const e = form.elements;
  const chosen = e.buildingId.value;
  e.buildingId.innerHTML = option('', 'เลือกอาคาร') + places.buildings.map((b) => option(b.id, b.name)).join('');
  e.buildingId.value = chosen;
  e.category.innerHTML = places.categories.map((c) => option(c, c)).join('');
  fillRooms();
  await applyWanted();
}

function fillRooms() {
  const e = form.elements;
  const asset = e.kind.value === 'asset';
  form.querySelectorAll('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== e.kind.value; });
  e.room.required = asset;
  $('#rows').querySelectorAll('input').forEach((x) => { x.required = !asset; });
  const rooms = places.rooms.filter((r) => r.buildingId === e.buildingId.value).sort((a, b) => a.number.localeCompare(b.number, 'th', { numeric: true }));
  e.room.innerHTML = option('', asset ? 'เลือกห้อง' : 'ไม่ระบุห้อง') + rooms.map((r) => option(r.number, r.number + ' ' + r.name)).join('');
  fillAssets();
}

async function fillAssets() {
  const e = form.elements;
  const [buildingId, room] = [e.buildingId.value, e.room.value];
  $('#assets').innerHTML = '<p class="mute">เลือกอาคารและห้องก่อน</p>';
  if (e.kind.value !== 'asset' || !room) return;
  const list = await call('getRoomAssets', buildingId, room);
  if (e.buildingId.value !== buildingId || e.room.value !== room) return; // เปลี่ยนห้องระหว่างรอ
  $('#assets').innerHTML = list.map((a) => `<div class="pick"><label><input type="checkbox" value="${esc(a.id)}">${esc(a.name)} <span class="mute">${esc(a.code)}</span></label>
    <input data-symptom placeholder="อาการ" aria-label="อาการ ${esc(a.name)}" maxlength="300" hidden></div>`).join('') || '<p class="mute">ยังไม่มีครุภัณฑ์ในทะเบียนของห้องนี้</p>';
}

const rowHtml = () => `<div class="fields row3"><label>รายการ<input data-k="name" maxlength="100" placeholder="ประตูห้องเรียน"></label>
  <label>จุดที่ชำรุด<input data-k="point" maxlength="100" placeholder="ประตูหน้า"></label><label>อาการ / ความเสียหาย<input data-k="symptom" maxlength="300"></label></div>`;
function addRow() {
  $('#rows').insertAdjacentHTML('beforeend', rowHtml());
  $('#rows').lastElementChild.querySelectorAll('input').forEach((x) => { x.required = form.elements.kind.value === 'building'; });
}
$('#addRow').onclick = addRow;
$('#assets').onchange = (e) => {
  if (e.target.type !== 'checkbox') return;
  const symptom = e.target.closest('.pick').querySelector('[data-symptom]');
  symptom.hidden = !e.target.checked;
  symptom.required = e.target.checked;
};
/** รายการที่แจ้ง ตามประเภทงาน */
function items() {
  const e = form.elements;
  if (e.kind.value === 'building') return [...$('#rows').children].map((row) => Object.fromEntries([...row.querySelectorAll('input')].map((x) => [x.dataset.k, x.value])));
  const list = [...$('#assets').querySelectorAll('.pick')].filter((p) => p.querySelector('input').checked)
    .map((p) => ({ id: p.querySelector('input').value, symptom: p.querySelector('[data-symptom]').value }));
  if (e.other.value.trim()) list.push({ name: e.other.value, symptom: e.otherSymptom.value });
  if (!list.length) throw new Error('กรุณาเลือกครุภัณฑ์ หรือพิมพ์ชื่อครุภัณฑ์ที่เสีย');
  return list;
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

form.elements.kind.onchange = form.elements.buildingId.onchange = () => busy(null, async () => fillRooms());
form.elements.room.onchange = () => busy(null, fillAssets);
form.onsubmit = (event) => {
  event.preventDefault();
  busy(event.submitter, async () => {
    const f = readForm(form);
    const files = [...$('#photos').files];
    if (files.length > 3) throw new Error('แนบรูปได้ไม่เกิน 3 รูป');
    const { name, position, department, phone } = user;
    const res = await call('submitRepair', user.token, { ...f, name, position, department, phone, items: items(), photos: await Promise.all(files.map(shrink)) });
    form.reset();
    $('#rows').innerHTML = '';
    addRow();
    show('mine');
    message('ส่งคำแจ้งซ่อมแล้ว เลขที่ ' + res.no);
  });
};

document.addEventListener('click', (e) => {
  const r = e.target.closest('[data-report]');
  if (r) { wanted = JSON.parse(r.dataset.report); form.reset(); return show('report'); }
  const b = e.target.closest('[data-go]');
  if (b) { editing = false; show(b.dataset.go); }
});
function showCodeText() {
  $('#openMail').href = 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(pending.user.email);
  $('#codeText').textContent = 'ส่งรหัสไปที่ ' + pending.user.email + ' แล้ว ถ้าไม่พบใน 1-2 นาที ให้ดูในจดหมายขยะ'
    + (demo && demo.lastCode() ? ' (โหมดทดลองไม่ส่งอีเมลจริง รหัสคือ ' + demo.lastCode() + ')' : '');
}

async function sendCode(next) {
  const challenge = await call('userRequestCode', next.email);
  setPending({ challenge, user: next, at: Date.now() });
  $('#code').reset();
  show();
  scrollTo(0, 0);
}

/** บันทึกข้อมูลผู้แจ้งที่ยืนยันอีเมลแล้ว */
function save(next) {
  user = next;
  store.set(KEY, user);
  const back = editing;
  editing = false;
  // แก้จากแบบแจ้งซ่อม: กลับไปต่อโดยไม่ล้างสิ่งที่กรอกไว้
  if (back && view === 'report') {
    $('#user').hidden = $('#code').hidden = true;
    form.hidden = false;
    $('nav').hidden = $('#change').hidden = false;
    $('#staffLink').hidden = true;
    showWho(user.name, 'ผู้แจ้งซ่อม', 'tone-all');
    showReporter();
    return scrollTo(0, 0);
  }
  show(scanned() ? 'scan' : 'home');
}

$('#user').onsubmit = (e) => {
  e.preventDefault();
  const f = readForm(e.target);
  const next = { ...f, email: f.email.toLowerCase(), name: f.title + f.first + ' ' + f.last };
  // อีเมลเดิมที่ยืนยันแล้ว แก้ข้อมูลอื่นได้เลย อีเมลใหม่ต้องยืนยันก่อน
  if (user && user.token && user.email === next.email) { save({ ...next, token: user.token }); return message('บันทึกข้อมูลแล้ว'); }
  busy(e.submitter, () => sendCode(next));
};
$('#code').onsubmit = (e) => {
  e.preventDefault();
  busy(e.submitter, async () => {
    const { token } = await call('userVerifyCode', pending.challenge, readForm(e.target).code);
    const next = { ...pending.user, token };
    setPending(null);
    save(next);
    message('ลงทะเบียนสำเร็จ ยืนยันอีเมล ' + next.email + ' แล้ว แจ้งซ่อมได้เลย ครั้งต่อไปไม่ต้องกรอกอีก');
  });
};
$('#resend').onclick = (e) => busy(e.target, async () => { await sendCode(pending.user); message('ส่งรหัสใหม่แล้ว'); });
$('#wrong').onclick = () => { const back = pending.user; setPending(null); message(''); $('#code').hidden = true; $('#user').hidden = false; [...$('#user').elements].forEach((x) => { if (x.name) x.value = back[x.name] || ''; }); };
$('#editMe').onclick = () => { editing = true; fillMe(); $('#user').hidden = false; form.hidden = true; scrollTo(0, 0); };
$('#change').onclick = () => { editing = false; setPending(null); user = null; store.set(KEY, null); $('#user').reset(); form.reset(); $('#rows').innerHTML = ''; addRow(); $('#list').innerHTML = ''; show('home'); };
addEventListener('hashchange', () => { if (scanned()) show('scan'); });
addRow();
show(scanned() ? 'scan' : 'home');
