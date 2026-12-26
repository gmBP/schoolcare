// ผู้ใช้ทั่วไป: จำข้อมูลผู้แจ้งไว้ในเครื่อง แบบเดียวกับระบบจองรถและจองห้อง แจ้งซ่อม และติดตามงาน
const KEY = 'schoolcare-user';
let user = store.get(KEY);
let view = 'home';
let places;

const form = $('#report');
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;

async function busy(button, work) {
  if (button) button.disabled = true;
  message('');
  try { await work(); } catch (e) { message(e.message, true); } finally { if (button) button.disabled = false; }
}

function show(next) {
  view = next || view;
  message('');
  $('#user').hidden = !!user;
  $('nav').hidden = $('#change').hidden = !user;
  $('#staffLink').hidden = !!user;
  showWho(user ? user.name : '', 'ผู้แจ้งซ่อม', 'tone-all');
  $('.hero').hidden = !user || view !== 'home';
  form.hidden = !user || view !== 'report';
  $('#mine').hidden = !user || view === 'report';
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === view));
  if (!user) return;
  scrollTo(0, 0);
  if (view === 'report') busy(null, openForm);
  else busy(null, loadMine);
}

async function loadMine() {
  $('#list').innerHTML = '<p class="mute">กำลังโหลด…</p>';
  const rows = await call('getMyRepairs', user.email).catch((e) => { $('#list').innerHTML = ''; throw e; });
  $('#list').innerHTML = rows.map((r) => `<div class="item"><div class="row"><b>${esc(r.no)}</b>${repairTag(r.status)}</div>
    <div>${esc(r.detail)}</div><div class="mute">${esc(r.place)} · แจ้ง ${esc(thaiDate(r.createdAt))}${r.waiting ? ' · รอ ' + esc(r.waiting) : ''}</div></div>`).join('') || '<p class="mute">ยังไม่มีรายการแจ้งซ่อม</p>';
}

async function openForm() {
  places = await call('getPlaces');
  const e = form.elements;
  const chosen = e.buildingId.value;
  e.buildingId.innerHTML = option('', 'เลือกอาคาร') + places.buildings.map((b) => option(b.id, b.name)).join('');
  e.buildingId.value = chosen;
  e.category.innerHTML = places.categories.map((c) => option(c, c)).join('');
  ['position', 'department', 'phone'].forEach((k) => { if (!e[k].value) e[k].value = user[k] || ''; });
  fillRooms();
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
    const res = await call('submitRepair', { ...f, email: user.email, name: user.name, items: items(), photos: await Promise.all(files.map(shrink)) });
    user = { ...user, position: f.position, department: f.department, phone: f.phone };
    store.set(KEY, user);
    form.reset();
    $('#rows').innerHTML = '';
    addRow();
    show('mine');
    message('ส่งคำแจ้งซ่อมแล้ว เลขที่ ' + res.no);
  });
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (b) show(b.dataset.go);
});
$('#user').onsubmit = (e) => {
  e.preventDefault();
  const f = readForm(e.target);
  user = { email: f.email.toLowerCase(), name: f.title + f.first + ' ' + f.last };
  store.set(KEY, user);
  show('home');
};
$('#change').onclick = () => { user = null; store.set(KEY, null); $('#user').reset(); form.reset(); $('#rows').innerHTML = ''; addRow(); $('#list').innerHTML = ''; show('home'); };
addRow();
show('home');
