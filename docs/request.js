// หน้าผู้แจ้ง: ยื่นเรื่อง อค. ตามสิทธิ์ที่หัวหน้างานตั้งให้ และดูงานแจ้งซ่อม อค.04 ทั้งหมด
let rights = null; // สิทธิ์และเรื่องของกลุ่ม ว่างเมื่อระบบหลังบ้านรุ่นเก่ายังไม่มีคำสั่งนี้
let rightsOf = ''; // อ่านสิทธิ์ของใครไว้แล้ว
let requestKind = '';
let allRepairs = null; // แสดงงานของทุกคน { fy, q, data }

const REQUEST_HINTS = { reno: 'เสนอปรับปรุงหรือซ่อมแซมใหญ่ พร้อมภาพ', credit: 'ขอซื้อวัสดุสำหรับงานแจ้งซ่อม', dispose: 'ครุภัณฑ์ชำรุดที่ซ่อมไม่คุ้ม', move: 'ย้ายครุภัณฑ์ไปห้องอื่น' };
const requestTag = (s) => `<span class="tag ${{ เสร็จสิ้น: '', ลงนามครบ: '', อนุญาตแล้ว: '', ชำระแล้ว: '', ไม่รับเรื่อง: 'bad', ไม่อนุมัติ: 'bad', ไม่อนุญาต: 'bad', ยกเลิก: 'off' }[s] ?? 'wait'}">${esc(s)}</span>`;

function setRights(next) {
  rights = next;
  $('nav [data-go=request]').hidden = !(rights && rights.grants.length);
  $('#mineTabs').hidden = !rights;
}
async function loadRights() {
  if (rightsOf === user.token) return;
  rightsOf = user.token;
  setRights(null);
  const token = user.token;
  const next = await call('getRequests', token).catch(() => null);
  if (user && user.token === token) setRights(next);
}

// ---------- งานแจ้งซ่อมทั้งหมด ----------

const repairItem = (r, all) => `<div class="item"><div class="row"><b>${esc(r.no)}</b><span>${r.urgency === 'เร่งด่วน' ? '<span class="tag bad">เร่งด่วน</span> ' : ''}${repairTag(r.status)}</span></div>
    <div>${esc(r.detail)}</div><div class="mute">${esc(r.place)} · แจ้ง ${esc(thaiDate(r.createdAt))}${all ? ' โดย ' + esc(r.name) + ' ' + esc(r.department) : ''}${r.waiting ? ' · รอ ' + esc(r.waiting) : ''}</div></div>`;
async function loadAll(fy) {
  $('#list').innerHTML = '<p class="mute">กำลังโหลด…</p>';
  const data = await call('getAllRepairs', user.token, fy || '').catch((e) => { $('#list').innerHTML = ''; throw e; });
  if (!allRepairs) return; // กลับไปดูงานของฉันระหว่างรอ
  allRepairs = { ...allRepairs, data };
  $('#allFilter').innerHTML = `<div class="fields">${input('q', 'ค้นเลขที่ สถานที่ หรืออาการ', allRepairs.q, 'type="search"')}${select('state', 'สถานะ', ['ยังไม่เสร็จ', 'ซ่อมเสร็จ'], allRepairs.state, 'ทั้งหมด')}${select('fy', 'ปีงบประมาณ', data.years, data.fy)}</div>`;
  showAll();
}
function showAll() {
  const { data, q, state } = allRepairs;
  const closed = ['ซ่อมเสร็จ', 'ไม่อนุมัติ', 'ยกเลิก'];
  const list = data.list.filter((r) => (!state || (state === 'ซ่อมเสร็จ' ? r.status === state : !closed.includes(r.status))) && (!q || [r.no, r.place, r.detail, r.name, r.department].join(' ').includes(q)));
  $('#list').innerHTML = `<p class="mute wide">${list.length.toLocaleString('th-TH')} งาน${list.length > 100 ? ' แสดง 100 งานล่าสุด ค้นเพื่อดูงานอื่น' : ''}</p>` + (list.slice(0, 100).map((r) => repairItem(r, true)).join('') || '<p class="mute">ไม่พบงานแจ้งซ่อม</p>');
}
$('#allFilter').onsubmit = (e) => e.preventDefault();
$('#allFilter').oninput = (e) => {
  allRepairs[e.target.name] = e.target.value.trim();
  if (e.target.name === 'fy') busy(null, () => loadAll(e.target.value)); else showAll();
};
$('#mineTabs').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  allRepairs = b.value ? { q: '', state: '' } : null;
  busy(null, showRepairs);
};
/** งานของฉัน หรือทุกงานในโรงเรียน */
async function showRepairs() {
  if (!rights) allRepairs = null;
  $('#mineTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('primary', !!b.value === !!allRepairs));
  $('#mine h2').textContent = allRepairs ? 'งานแจ้งซ่อมทั้งหมด' : 'งานแจ้งซ่อมของฉัน';
  $('#allFilter').hidden = !allRepairs;
  await (allRepairs ? loadAll() : loadMine());
}

// ---------- ยื่นเรื่อง ----------

const kindsOfMine = () => Object.keys(rights.labels || {}).filter((k) => rights.grants.some((g) => g.kinds.includes(k)));

async function openRequests() {
  const box = $('#request');
  if (requestKind) return requestForm();
  box.innerHTML = '<div class="card"><p class="mute">กำลังโหลด…</p></div>';
  setRights(await call('getRequests', user.token).catch((e) => { box.innerHTML = ''; throw e; }));
  drawRequests();
}

function drawRequests() {
  if (!rights.grants.length) return show('home');
  $('#request').innerHTML = cols('c2', `<div class="card"><h2>เรื่องของกลุ่ม</h2><p class="mute">${esc([...new Set(rights.grants.map((g) => g.unit))].join(' · '))}</p>${rights.list.map((r) => `<div class="item"><div class="row"><b>${esc(rights.labels[r.kind])}</b>${requestTag(r.status)}</div>
      <div>${esc(r.subject)}</div><div class="mute">${esc([r.docNo, r.place, 'ยื่น ' + thaiDate(r.createdAt) + ' โดย ' + r.name].filter(Boolean).join(' · '))}${r.waiting ? ' · รอ ' + esc(r.waiting) : ''}</div>${r.note ? `<div>เหตุผล: ${esc(r.note)}</div>` : ''}
      ${r.mine && r.status === 'รอรับเรื่อง' ? `<button type="button" class="link danger" data-withdraw="${esc(r.id)}">ถอนเรื่อง</button>` : ''}</div>`).join('') || '<p class="mute">ยังไม่มีเรื่องที่ยื่น</p>'}</div>`,
  `<div class="card"><h2>ยื่นเรื่องใหม่</h2><div class="menu">${kindsOfMine().map((k) => `<button type="button" data-ask="${k}"><b>${esc(rights.labels[k])}</b><br><span class="mute">${REQUEST_HINTS[k] || ''}</span></button>`).join('')}</div></div>`);
}

const lineBox = (i) => `<input name="add" maxlength="300" placeholder="ข้อ ${i + 1}" aria-label="ข้อ ${i + 1}">`;
const goodsRow = (i) => `<div class="goods" data-goods><input data-k="name" maxlength="150" placeholder="${i + 1}. รายการ" aria-label="รายการที่ ${i + 1}"><input data-k="qty" placeholder="จำนวน" inputmode="decimal" aria-label="จำนวน"><input data-k="unit" maxlength="30" placeholder="หน่วย" aria-label="หน่วย"></div>`;
const placeRooms = (id) => places.rooms.filter((r) => r.buildingId === id).sort((a, b) => a.number.localeCompare(b.number, 'th', { numeric: true })).map((r) => [r.number, r.number + ' ' + r.name]);

async function requestForm() {
  const box = $('#request');
  const k = requestKind;
  box.innerHTML = '<div class="card"><p class="mute">กำลังโหลด…</p></div>';
  places = await call('getPlaces');
  const jobs = k === 'credit' ? (await call('getAllRepairs', user.token)).list.filter((r) => !['ไม่อนุมัติ', 'ยกเลิก'].includes(r.status)) : [];
  if (requestKind !== k) return;
  const buildings = places.buildings.map((b) => [b.id, b.name]);
  const units = rights.grants.filter((g) => g.kinds.includes(k)).map((g) => g.unit);
  const photos = (label) => `<label>${label}<input name="photos" type="file" accept="image/*" multiple></label>`;
  const from = `${select('buildingId', 'อาคาร', buildings, '', 'เลือกอาคาร', 'required data-rooms="room"')}${select('room', 'ห้อง', [], '', 'เลือกห้อง', 'required')}<p class="label">ครุภัณฑ์</p><div id="pickAssets" class="checks"><p class="mute">เลือกอาคารและห้องก่อน</p></div>`;
  const parts = {
    reno: [`<h2>1 · เรื่องและสถานที่</h2>${input('subject', 'ขอปรับปรุง', '', 'required maxlength="200" placeholder="เช่น พื้นกระเบื้องห้องเรียน"')}${select('buildingId', 'อาคาร', buildings, '', 'เลือกอาคาร', 'required')}${input('place', 'ห้องหรือสถานที่', '', 'required maxlength="150"')}<label>พบว่า (สรุปปัญหา)<textarea name="problem" rows="4" required maxlength="600"></textarea></label>`,
      `<h2>2 · สิ่งที่ขอให้ทำ</h2><div class="lines">${[0, 1].map(lineBox).join('')}</div><p><button type="button" data-more="line">+ เพิ่มข้อ</button></p>${input('estimate', 'ประมาณการ (บาท · ถ้ามี)', '', 'inputmode="decimal"')}${photos('ภาพก่อนปรับปรุง (ไม่เกิน 6 รูป)')}`],
    credit: [`<h2>1 · ใช้กับงานแจ้งซ่อมใด</h2>${select('repairNo', 'งานแจ้งซ่อม', jobs.map((r) => [r.no, r.no + ' ' + r.place + ' · ' + r.detail.slice(0, 60)]), '', 'เลือกงาน', 'required')}${input('supplier', 'ร้านที่ต้องการ (ถ้ามี)', '', 'maxlength="150"')}`,
      `<h2>2 · รายการวัสดุ</h2><div class="lines">${[0, 1].map(goodsRow).join('')}</div><p><button type="button" data-more="goods">+ เพิ่มรายการ</button></p>${photos('รูปประกอบ (ถ้ามี ไม่เกิน 6 รูป)')}`],
    dispose: [`<h2>1 · เลือกครุภัณฑ์</h2>${from}`, `<h2>2 · ภาพสภาพครุภัณฑ์</h2>${photos('รูปถ่าย (ไม่เกิน 6 รูป)')}`],
    move: [`<h2>1 · เลือกจากห้องเดิม</h2>${from}`, `<h2>2 · ไปที่ใด</h2>${select('toBuildingId', 'อาคารใหม่', buildings, '', 'เลือกอาคาร', 'required data-rooms="toRoom"')}${select('toRoom', 'ห้องใหม่', [], '', 'เลือกห้อง', 'required')}${input('purpose', 'เพื่อไปใช้ในงาน', '', 'required maxlength="200"')}`],
  }[k];
  box.innerHTML = `<div class="card row"><h1>${esc(rights.labels[k])}</h1><button type="button" data-ask="">กลับ</button></div><form id="ask">${cols('c3', ...parts.map((x) => `<div class="card">${x}</div>`), `<div class="card"><h2>ผู้ยื่นเรื่อง</h2><p><b>${esc(user.name)}</b><br>${esc(user.position)}<br><span class="mute">${esc(user.phone)}</span></p>${units.length > 1 ? select('unit', 'ยื่นในนาม', units, units[0]) : `<input type="hidden" name="unit" value="${esc(units[0])}"><p>ในนาม ${esc(units[0])}</p>`}
    <button class="primary block">ยื่นเรื่อง</button><p class="mute">เจ้าหน้าที่ตรวจแล้วจึงออกเลข อค. และเสนอลงนาม</p></div>`)}</form>`;
}

async function pickAssets(f) {
  const box = $('#pickAssets');
  const [buildingId, room] = [f.buildingId.value, f.room.value];
  box.innerHTML = '<p class="mute">เลือกอาคารและห้องก่อน</p>';
  if (!room) return;
  const list = await call('getRoomAssets', buildingId, room);
  if (f.buildingId.value !== buildingId || f.room.value !== room) return; // เปลี่ยนห้องระหว่างรอ
  box.innerHTML = list.map((a) => `<div class="pick"><label><input type="checkbox" value="${esc(a.id)}">${esc(a.name)} <span class="mute">${esc(a.code)}</span></label>${requestKind === 'dispose' ? `<input data-reason placeholder="สภาพ / เหตุผล" aria-label="เหตุผล ${esc(a.name)}" maxlength="200" hidden>` : ''}</div>`).join('') || '<p class="mute">ยังไม่มีครุภัณฑ์ในทะเบียนของห้องนี้</p>';
}

$('#request').onchange = (e) => {
  const f = e.target.form && e.target.form.elements;
  const to = e.target.dataset.rooms;
  if (to) f[to].innerHTML = options(placeRooms(e.target.value), '', 'เลือกห้อง');
  if (['buildingId', 'room'].includes(e.target.name) && $('#pickAssets')) busy(null, () => pickAssets(f));
  const reason = e.target.type === 'checkbox' && e.target.closest('.pick').querySelector('[data-reason]');
  if (reason) { reason.hidden = !e.target.checked; reason.required = e.target.checked; }
};
$('#request').onclick = (e) => {
  const ask = e.target.closest('[data-ask]');
  if (ask) { requestKind = ask.dataset.ask; return show('request'); }
  const more = e.target.closest('[data-more]');
  if (more) {
    const list = more.parentNode.previousElementSibling;
    const line = more.dataset.more === 'line';
    if (list.children.length < (line ? 15 : 30)) list.insertAdjacentHTML('beforeend', (line ? lineBox : goodsRow)(list.children.length));
  }
  const back = e.target.closest('[data-withdraw]');
  if (!back) return;
  if (!back.dataset.sure) { back.dataset.sure = '1'; back.textContent = 'กดอีกครั้งเพื่อยืนยันถอนเรื่อง'; return; }
  busy(back, async () => { setRights(await call('cancelRequest', user.token, back.dataset.withdraw)); drawRequests(); message('ถอนเรื่องแล้ว'); });
};
$('#request').onsubmit = (e) => {
  e.preventDefault();
  const el = e.target;
  busy(e.submitter, async () => {
    const f = readForm(el);
    const files = el.elements.photos ? [...el.elements.photos.files] : [];
    if (files.length > 6) throw new Error('แนบรูปได้ไม่เกิน 6 รูป');
    const values = (row) => Object.fromEntries([...row.querySelectorAll('input')].map((x) => [x.dataset.k, x.value.trim()]));
    const items = requestKind === 'credit' ? [...el.querySelectorAll('[data-goods]')].map(values)
      : [...el.querySelectorAll('#pickAssets .pick')].filter((p) => p.querySelector('input').checked).map((p) => ({ id: p.querySelector('input').value, reason: (p.querySelector('[data-reason]') || { value: '' }).value }));
    if ($('#pickAssets') && !items.length) throw new Error('กรุณาเลือกครุภัณฑ์');
    const add = [...el.querySelectorAll('[name=add]')].map((x) => x.value.trim()).filter(Boolean);
    const { name, position, phone } = user;
    const next = await call('submitRequest', user.token, { ...f, kind: requestKind, name, position, phone, items, add, photos: await Promise.all(files.map(shrink)) });
    const label = rights.labels[requestKind];
    requestKind = '';
    setRights(next);
    document.querySelectorAll('nav button').forEach((b) => b.blur());
    drawRequests();
    scrollTo(0, 0);
    message('ยื่น ' + label + ' แล้ว เจ้าหน้าที่ได้รับแจ้งทางอีเมล');
  });
};
