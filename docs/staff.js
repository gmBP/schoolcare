// หน้าเจ้าหน้าที่: เข้าใช้งาน ภาพรวม อาคารและห้อง ครุภัณฑ์ และตั้งค่าผู้ใช้
const KEY = 'schoolcare-session';
let session = store.get(KEY);
let db, page = { name: 'home' };
let filter = { q: '', buildingId: '', status: '', page: 1 };

const call_ = (action, ...args) => call(action, session.token, ...args).catch((e) => {
  if (e.signIn) signedOut();
  throw e;
});

// กันกดซ้ำระหว่างรอ และแสดงข้อผิดพลาดที่เดียวกันทุกหน้า
async function busy(button, work) {
  if (button) button.disabled = true;
  message('');
  try { await work(); } catch (e) { message(e.message, true); } finally { if (button) button.disabled = false; }
}

/** แปลงรหัสผ่านก่อนส่ง เพื่อไม่ให้รหัสผ่านจริงออกจากเครื่อง และเดาย้อนกลับได้ยาก */
async function passwordKey(email, password) {
  const bytes = (s) => new TextEncoder().encode(s);
  const base = await crypto.subtle.importKey('raw', bytes(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('schoolcare|' + email.trim().toLowerCase()), iterations: 600000 }, base, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const weak = (f) => (f.password.length < 8 || !/\p{L}/u.test(f.password) || !/\d/.test(f.password) ? 'รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว และมีทั้งตัวอักษรกับตัวเลข'
  : f.confirm !== f.password ? 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน' : '');

// ---------- เข้าใช้งาน ----------

function setSession(next) {
  session = next;
  store.set(KEY, next && next.remember ? next : null);
  try { if (next && !next.remember) sessionStorage.setItem(KEY, JSON.stringify(next)); else sessionStorage.removeItem(KEY); } catch (e) { /* ไม่จำ */ }
}
if (!session) { try { session = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { session = null; } }

function signedOut() {
  setSession(null);
  db = null;
  $('#view').innerHTML = '';
  $('nav').hidden = $('#signout').hidden = $('#verify').hidden = true;
  $('#back').hidden = false;
  $('.hero').hidden = true;
  $('#ask').hidden = !!demo;
  $('#demoLogin').hidden = !demo;
  showWho('');
}

async function start() {
  db = await call_('staffLoad');
  $('#ask').hidden = $('#verify').hidden = $('#back').hidden = $('#demoLogin').hidden = true;
  $('nav').hidden = $('#signout').hidden = false;
  setWho();
  repairFilter = 'pending';
  allAreas = false;
  setMenu();
  go({ name: 'home' });
  const scanned = location.hash.match(/^#repair=(.+)$/); // มาจาก QR ท้ายบันทึกข้อความ
  if (scanned) {
    history.replaceState(null, '', location.pathname);
    go({ name: 'repair', data: await call_('getRepair', decodeURIComponent(scanned[1])) });
  }
  const doc = location.hash.match(/^#doc=(.+)$/); // มาจาก QR บนเอกสารอื่น
  if (doc) {
    history.replaceState(null, '', location.pathname);
    await openDoc(decodeURIComponent(doc[1]));
  }
  const credit = location.hash.match(/^#credit=(.+)$/); // มาจาก QR บนใบขอเครดิต
  if (credit) {
    history.replaceState(null, '', location.pathname);
    go({ name: 'credit', no: decodeURIComponent(credit[1]) });
  }
  const tagged = location.hash.match(/^#asset=(.+)$/); // มาจาก QR บนสติกเกอร์ครุภัณฑ์
  if (tagged) {
    history.replaceState(null, '', location.pathname);
    await openAsset(decodeURIComponent(tagged[1]));
  }
  if (db.me.password === 'given') message('รหัสผ่านนี้ผู้ดูแลระบบตั้งให้ กรุณาเปลี่ยนที่เมนูตั้งค่า');
}

$('#ask').onsubmit = (e) => {
  e.preventDefault();
  const f = readForm(e.target);
  const remember = f.remember === 'yes';
  busy(e.submitter, async () => {
    const res = await call('staffSignIn', f.email, await passwordKey(f.email, f.password), remember);
    setSession({ ...res, remember });
    e.target.reset();
    await start();
  });
};

let challenge, askedBy;
$('#forgot').onclick = (e) => {
  const input = $('#ask').elements.email;
  if (!input.reportValidity()) return;
  askedBy = input.value.trim();
  busy(e.target, async () => {
    challenge = await call('staffRequestCode', askedBy);
    $('#ask').hidden = true;
    $('#verify').reset();
    $('#verify').hidden = false;
    message('ส่งรหัสไปที่ ' + askedBy + ' แล้ว ถ้าไม่พบใน 1-2 นาที ให้ดูในจดหมายขยะ');
  });
};
$('#again').onclick = () => { message(''); signedOut(); };
$('#verify').onsubmit = (e) => {
  e.preventDefault();
  const f = readForm(e.target);
  if (weak(f)) return message(weak(f), true);
  busy(e.submitter, async () => {
    const res = await call('staffVerifyCode', challenge, f.code, await passwordKey(askedBy, f.password));
    setSession({ email: res.email, token: res.token });
    await start();
  });
};
$('#signout').onclick = () => { message(''); signedOut(); };

// ---------- ส่วนประกอบ ----------

const option = (value, label, chosen) => `<option value="${esc(value)}"${String(value) === String(chosen) ? ' selected' : ''}>${esc(label)}</option>`;
const options = (list, chosen, blank) => (blank === undefined ? '' : option('', blank, chosen)) + list.map((x) => (Array.isArray(x) ? option(x[0], x[1], chosen) : option(x, x, chosen))).join('');
const input = (name, label, value, extra) => `<label>${esc(label)}<input name="${name}" value="${esc(value)}" ${extra || ''}></label>`;
const select = (name, label, list, chosen, blank, extra) => `<label>${esc(label)}<select name="${name}" ${extra || ''}>${options(list, chosen, blank)}</select></label>`;
/** เลือกจากรายชื่อ หรือเลือก "เพิ่มใหม่" แล้วพิมพ์ */
const NEW = '__new';
const orNew = (name, label, list, value, noun, blank, extra) => `<div><label>${esc(label)}<select name="${name}" data-ornew ${extra || ''}>${options([...(value && !list.includes(value) ? [value] : []), ...list, [NEW, '+ เพิ่ม' + noun + 'ใหม่']], value, blank)}</select></label>
  <label hidden>ชื่อ${esc(noun)}ใหม่<input name="${name}New" maxlength="100" required disabled></label></div>`;
const takeNew = (f) => Object.keys(f).forEach((k) => {
  if (!k.endsWith('New')) return;
  f[k.slice(0, -3)] = f[k];
  delete f[k];
});
const tag = (status) => `<span class="tag${status === 'ปกติ' ? '' : ' bad'}">${esc(status)}</span>`;
const table = (head, rows) => (rows.length ? `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<p class="mute">ยังไม่มีข้อมูล</p>');

const building = (id) => db.buildings.find((b) => b.id === id);
const buildingName = (id) => (building(id) || { name: '-' }).name;
const buildingList = () => db.buildings.map((b) => [b.id, b.name]);
const roomsOf = (id) => db.rooms.filter((r) => r.buildingId === id).sort((a, b) => a.number.localeCompare(b.number, 'th', { numeric: true }));
const roomList = (id) => roomsOf(id).map((r) => [r.number, r.number + ' ' + r.name]);
const personName = (email) => (db.people.find((p) => p.email === email) || { name: email }).name;
/** คอลัมน์บนจอกว้างตามต้นแบบ จอแคบเรียงลงมา */
const cols = (kind, ...list) => `<div class="cols ${kind}">${list.map((x) => `<div class="col">${x}</div>`).join('')}</div>`;
/** ประวัติแบบรายการ อ่านได้ในคอลัมน์แคบ */
/** วันที่ในข้อความประวัติเก็บเป็น 2026-12-29 */
const thaiDays = (text) => String(text || '').replace(/\d{4}-\d\d-\d\d/g, thaiDate);
const timeline = (history) => history.map((h) => `<div class="item"><div class="row"><b>${esc(allowText(h.action))}</b><span class="mute">${thaiDate(h.at.slice(0, 10))} ${esc(h.at.slice(11, 16))}</span></div>
  <div>${esc(thaiDays(allowText(h.detail)))}</div><div class="mute">${esc(personName(h.who))}</div></div>`).join('') || '<p class="mute">ยังไม่มีข้อมูล</p>';
const json = (s) => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } };

const STRUCTURE = ['ฐานราก', 'เสาและคาน', 'พื้น', 'ผนัง', 'โครงหลังคา', 'วัสดุมุง', 'ฝ้าเพดาน', 'บันได'];
const SYSTEMS = ['ไฟฟ้า', 'ประปาและสุขาภิบาล', 'ป้องกันอัคคีภัย', 'ปรับอากาศ', 'เครือข่ายและกล้อง', 'สายล่อฟ้า'];

const TITLES = { home: 'ภาพรวม', repairs: 'งานซ่อมแซม', repair: 'งานซ่อมแซม', memo: 'บันทึกข้อความ', buildings: 'ทะเบียนอาคาร', building: 'ทะเบียนอาคาร', assets: 'ทะเบียนครุภัณฑ์', asset: 'ทะเบียนครุภัณฑ์', receive: 'รับครุภัณฑ์', stickers: 'สติกเกอร์ QR', credits: 'ขอเครดิตสินค้า', credit: 'ขอเครดิตสินค้า', creditNew: 'ขอเครดิตสินค้า', creditMemo: 'ขอเครดิตสินค้า', settings: 'ตั้งค่า',
  docs: 'เอกสาร', doc: 'เอกสาร', approve: 'ลงความเห็น', papers: 'แฟ้มเอกสาร', notices: 'การแจ้งเตือน', print: 'พิมพ์เอกสาร', plan: 'แผนบำรุงรักษา', check: 'บันทึกบำรุงรักษา', maintReport: 'รายงาน อค.06', template: 'รายการตรวจ', renos: 'ปรับปรุงอาคาร', renoNew: 'อค.02', needs: 'คำของบประมาณ',
  inspect: 'ตรวจสภาพอาคาร', buildReport: 'รายงานอาคาร', dispose: 'จำหน่ายครุภัณฑ์', replace: 'เปลี่ยนตัวใหม่', move: 'เคลื่อนย้ายครุภัณฑ์', survey: 'ตรวจพัสดุประจำปี', surveyRoom: 'ตรวจพัสดุประจำปี', reports: 'รายงาน' };
// ปุ่ม data-act และแบบฟอร์ม data-form ของหน้าใหม่ลงทะเบียนไว้ที่นี่ แต่ละไฟล์เพิ่มของตัวเอง
const ACTS = {};
const FORMS = {};
const TABS = { credits: 'repairs', credit: 'repairs', creditNew: 'repairs', creditMemo: 'repairs', building: 'buildings', inspect: 'buildings', buildReport: 'buildings', asset: 'assets', receive: 'assets', stickers: 'assets', dispose: 'assets', replace: 'assets', move: 'assets', survey: 'assets', surveyRoom: 'assets',
  doc: 'docs', approve: 'docs', papers: 'docs', notices: 'docs', check: 'plan', maintReport: 'plan', template: 'plan', renoNew: 'renos', needs: 'renos' };

// เมนูของแต่ละตำแหน่ง สิทธิ์จริงตรวจที่ระบบหลังบ้านเสมอ
const isTech = () => db.me.role === 'ช่าง';
const canSetUp = () => db.me.owner || ['หัวหน้างาน', 'เจ้าหน้าที่'].includes(db.me.role);

const assetExtras = (a) => [['brand', 'ยี่ห้อ/รุ่น'], ['spec', 'ลักษณะ/คุณสมบัติ (เช่น BTU)'], ['machineNo', 'รหัสเครื่อง (แอร์)'], ['seller', 'ผู้ขาย'], ['sellerAddress', 'ที่อยู่ผู้ขาย'], ['sellerPhone', 'โทรผู้ขาย'], ['budget', 'ประเภทงบประมาณ'], ['method', 'วิธีการที่ได้มา'], ['docNo', 'เลขที่เอกสารจัดซื้อ']].map(([k, t]) => input(k, t, a[k])).join('');
const templateOf = (a) => db.templates.find((t) => t.key === 'asset:' + a.id || t.key === a.typeCode);
/** หน้าเว็บอัปเดตเองได้ แต่ระบบหลังบ้านต้องให้เจ้าของวางโค้ดใหม่ */
const oldBackend = () => (db.version || !db.me.owner ? '' : '<div class="card"><h2>เมนูใหม่พร้อมแล้ว รออัปเดตระบบหลังบ้าน</h2><p>วางไฟล์ SchoolCare.gs ชุดใหม่ใน Apps Script รัน setup หนึ่งครั้ง แล้วทำให้ใช้งานได้เวอร์ชันใหม่ เมนูบำรุงรักษา ปรับปรุง เอกสาร และรายงานจะขึ้นเอง</p></div>');

/** อาคารหรือห้องที่ได้รับมอบหมายในปีงบนี้ */
const myDuties = () => db.duties.filter((d) => d.email === db.me.email && d.fy === String(db.fy))
  .map((d) => buildingName(d.buildingId) + (d.room ? ' ห้อง ' + d.room : ''));

function setWho() {
  const list = myDuties();
  const duty = list.length ? 'ดูแล ' + list[0] + (list.length > 1 ? ' และอีก ' + (list.length - 1) + ' แห่ง' : '') : '';
  showWho(db.me.name, db.me.role + ' · ' + db.me.area, { อาคารสถานที่: 'tone-building', พัสดุ: 'tone-asset' }[db.me.area] || 'tone-all', duty);
}

function setMenu() {
  document.querySelectorAll('nav button').forEach((b) => {
    const k = b.dataset.go;
    if (!k) return;
    // ระบบหลังบ้านรุ่นเก่ายังไม่มีหน้าใหม่ จึงซ่อนไว้จนกว่าจะอัปเดต
    b.hidden = (k === 'repairs' && isTech()) || (['renos', 'docs', 'reports'].includes(k) && !canDocs()) || (k === 'plan' && (!db.version || db.me.role === 'ผู้รับผิดชอบ'));
    if (k === 'home') b.lastChild.textContent = isTech() ? 'งานช่าง' : 'ภาพรวม';
    if (k === 'settings') b.lastChild.textContent = canSetUp() ? 'ตั้งค่า' : 'บัญชี';
  });
  // จอแคบมีที่ 4 เมนู ที่เหลืออยู่ใต้ปุ่มเมนู
  const shown = [...document.querySelectorAll('nav button[data-go]')].filter((b) => !b.hidden);
  shown.forEach((b, i) => b.classList.toggle('extra', shown.length > 5 && i > 3));
  $('nav .more').hidden = shown.length <= 5;
  $('.hero [data-go=repairs]').hidden = isTech();
}

function go(next) {
  page = isTech() && next.name === 'repairs' ? { name: 'home' } : next;
  message('');
  setWho();
  // แบนเนอร์ผสานเมนูเฉพาะหน้าภาพรวม หน้าอื่นใช้แถบเมนูทึบ
  $('.hero').hidden = page.name !== 'home';
  $('#heroTitle').textContent = 'สวัสดี ' + db.me.name;
  $('#heroText').textContent = [db.me.role + ' · ' + db.me.area, myDuties().length && 'ดูแล ' + myDuties().join(', '), 'ปีงบ ' + db.fy].filter(Boolean).join(' · ');
  const from = page.name === 'print' && page.back ? page.back.name : page.name;
  const tab = { repair: isTech() ? 'home' : 'repairs', memo: isTech() ? 'home' : 'repairs' }[from] || TABS[from] || from;
  $('nav').classList.remove('open');
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === tab || (b.classList.contains('more') && !!document.querySelector(`nav .extra[data-go="${tab}"]`))));
  document.title = TITLES[page.name] + ' · School Care';
  VIEWS[page.name]();
  scrollTo(0, 0);
}

// ---------- หน้าต่าง ๆ ----------

ACTS.menu = () => $('nav').classList.toggle('open');
ACTS.goBuilding = (b, d) => go({ name: d.to, id: d.id });

const VIEWS = {
  home() {
    const total = Object.values(db.counts).reduce((s, c) => ({ total: s.total + c.total, bad: s.bad + c.bad }), { total: 0, bad: 0 });
    const mine = db.duties.filter((d) => d.email === db.me.email && d.fy === String(db.fy));
    const pending = db.repairs.filter(isPending);
    const urgent = (list) => list.filter((r) => r.urgency === 'เร่งด่วน').length;
    const kpis = (list) => { $('#kpis').innerHTML = list.map(([n, label, kind]) => `<div class="kpi ${kind || ''}"><b>${n.toLocaleString('th-TH')}</b><span>${label}</span></div>`).join(''); };
    const listCard = (title, list, all) => `<div class="card"><div class="row"><h2>${esc(title)}</h2>${all ? '<button data-go="repairs">ดูทั้งหมด</button>' : ''}</div>${repairRows(list)}</div>`;
    const waiting = pending.filter((r) => OPEN.includes(r.status));

    if (isTech()) {
      // ช่างเห็นเฉพาะงานที่ต้องลงมือ งานด่วนขึ้นก่อน การ์ดใหญ่กดง่าย
      const jobs = db.repairs.filter((r) => [...OPEN, 'อนุมัติแล้ว', 'กำลังซ่อม'].includes(r.status))
        .sort((a, b) => (b.urgency === 'เร่งด่วน') - (a.urgency === 'เร่งด่วน'));
      const step = (r) => (r.status === 'กำลังซ่อม' ? 'กำลังซ่อม' : r.status === 'อนุมัติแล้ว' ? 'เริ่มซ่อมได้' : r.checked ? 'ตรวจแล้ว รออนุญาต' : 'ไปตรวจหน้างาน');
      kpis([[jobs.filter((r) => step(r) === 'ไปตรวจหน้างาน').length, 'ต้องไปตรวจ'], [jobs.filter((r) => r.status === 'อนุมัติแล้ว' || r.status === 'กำลังซ่อม').length, 'ต้องซ่อม'], [urgent(jobs), 'เร่งด่วน', 'warn']]);
      $('#view').innerHTML = `<h2>งานของฉัน</h2>${jobs.map((r) => `<button class="card jobtile" data-repair="${esc(r.no)}">
        ${r.urgency === 'เร่งด่วน' ? '<span class="tag bad">เร่งด่วน</span>' : ''}<b>${esc(place(r))}</b><span>${esc(r.detail)}</span><span class="step">${step(r)}</span><span class="mute">${esc(r.no)}${r.assignee ? '' : ' · ยังไม่ระบุช่าง'}</span></button>`).join('') || (db.rounds && db.rounds.length ? '' : '<div class="card"><p class="mute">ไม่มีงานค้าง</p></div>')}${db.version && db.rounds.length ? `<h2>บำรุงรักษาตามรอบ</h2>${roundTiles()}` : ''}`;
      return;
    }
    if (db.me.role === 'ผู้บริหาร') {
      kpis([[pending.length, 'งานซ่อมค้าง'], [waiting.length, 'รอลงนาม'], [urgent(pending), 'เร่งด่วน', 'warn'], [total.bad, 'สภาพไม่ปกติ', 'warn']]);
      const byArea = Object.values(KIND).map((k) => {
        const list = pending.filter((r) => KIND[r.kind] === k);
        return `<tr><td>${esc(k.area)}</td><td>${list.length}</td><td>${list.filter((r) => OPEN.includes(r.status)).length}</td><td>${urgent(list)}</td></tr>`;
      });
      $('#view').innerHTML = cols('c2', listCard('งานที่รอลงนาม', waiting, true), `${queueCard()}<div class="card"><h2>สรุปตามสายงาน</h2>${table(['สาย', 'ค้าง', 'รอลงนาม', 'เร่งด่วน'], byArea)}</div>`);
      return;
    }
    const jobs = queue(pending);
    kpis([[jobs.length, 'งานซ่อมค้าง'], [urgent(jobs), 'เร่งด่วน', 'warn'], [total.total, db.me.role === 'ผู้รับผิดชอบ' ? 'ครุภัณฑ์ที่ดูแล' : 'ครุภัณฑ์'], [total.bad, 'สภาพไม่ปกติ', 'warn']]);
    const title = db.me.role === 'ผู้รับผิดชอบ' ? 'งานซ่อมในที่ที่ฉันดูแล' : 'งานซ่อมที่รอดำเนินการ' + (oneArea() && !allAreas ? ' สาย' + db.me.area : '');
    $('#view').innerHTML = oldBackend() + cols('c2', listCard(title, jobs.slice(0, 5), true), `${queueCard()}
      <div class="card"><h2>ความรับผิดชอบของฉัน ปีงบ ${db.fy}</h2>
      ${table(['อาคาร', 'ห้อง', 'รับผิดชอบตาม'], mine.map((d) => `<tr><td><button class="link" data-building="${esc(d.buildingId)}">${esc(buildingName(d.buildingId))}</button></td><td>${esc(d.room || 'ทั้งอาคาร')}</td><td>${esc(d.basis + ' ' + d.unit)}</td></tr>`))}</div>`);
  },

  buildings() {
    $('#view').innerHTML = `
      <div class="row card"><h1>ทะเบียนอาคาร</h1>${db.me.editBuildings ? '<button class="primary" data-edit="building">เพิ่มอาคาร</button>' : ''}</div>
      <div class="grid">${db.buildings.map((b) => {
    const c = db.counts[b.id] || { total: 0, bad: 0 };
    return `<button class="card tile" data-building="${esc(b.id)}"><h3>${esc(b.name)}</h3><span class="mute">${esc(b.id)} · ${roomsOf(b.id).length} ห้อง · ครุภัณฑ์ ${c.total}${c.bad ? ' · ไม่ปกติ ' + c.bad : ''}</span></button>`;
  }).join('') || '<p class="mute">ยังไม่มีอาคาร</p>'}</div><div id="form"></div>`;
  },

  building() {
    const b = building(page.id);
    if (!b) return go({ name: 'buildings' });
    const facts = [['ประเภท', b.type], ['แบบรูปรายการ', b.plan], ['จำนวนชั้น', b.floors], ['พื้นที่ใช้สอย (ตร.ม.)', b.area],
      ['ขนาด (ม.)', b.width && b.length ? b.width + ' × ' + b.length : ''], ['ปีงบที่ได้รับ', b.fy], ['ปีที่สร้างเสร็จ', b.built],
      ['งบก่อสร้าง (บาท)', b.budget && Number(b.budget).toLocaleString('th-TH')], ['แหล่งเงิน', b.source], ['การใช้ประโยชน์', b.use],
      ['ทะเบียนราชพัสดุ', b.treasuryNo], ['หมายเหตุ', b.note]];
    const rows = (o) => Object.entries(json(o)).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`);
    const duties = db.duties.filter((d) => d.buildingId === b.id && d.fy === String(db.fy));
    $('#view').innerHTML = `
      <div class="card row"><h1>${esc(b.name)}</h1><div>
        <button data-assets="${esc(b.id)}">ครุภัณฑ์ในอาคาร</button> ${db.version && !isTech() ? `${act('goBuilding', 'ตรวจสภาพ', { to: 'inspect', id: b.id })} ${act('goBuilding', 'รายงานและพิมพ์', { to: 'buildReport', id: b.id })}` : ''} ${db.me.editBuildings ? '<button class="primary" data-edit="building">แก้ไข</button>' : ''}</div></div>
      <div id="form"></div>
      ${cols('c3', `<div class="card"><h2>ข้อมูลอาคาร</h2>
        <div class="scroll"><table><tbody>${facts.filter((f) => f[1]).map((f) => `<tr><th>${f[0]}</th><td>${esc(f[1])}</td></tr>`).join('')}</tbody></table></div></div>`, `
      ${['structure', 'systems'].map((k) => (rows(b[k]).length ? `<div class="card"><h2>${k === 'structure' ? 'โครงสร้างและวัสดุ' : 'ระบบประกอบอาคาร'}</h2><table><tbody>${rows(b[k]).join('')}</tbody></table></div>` : '')).join('')}
      <div class="card"><h2>ผู้รับผิดชอบ ปีงบ ${db.fy}</h2>
        ${table(['ห้อง', 'ผู้รับผิดชอบ', ''], duties.map((d) => `<tr><td>${esc(d.room || 'ทั้งอาคาร')}</td><td>${esc(personName(d.email))}<br><span class="mute">${esc(d.basis + ' ' + d.unit)}</span></td><td>${db.me.manageDuties ? `<button class="link danger" data-unduty="${esc(d.id)}">ยกเลิก</button>` : ''}</td></tr>`))}
        ${db.me.manageDuties ? `<details><summary>มอบหมายผู้รับผิดชอบ</summary><form data-action="saveDuty"><input type="hidden" name="buildingId" value="${esc(b.id)}"><div class="fields">
          ${input('fy', 'ปีงบประมาณ', db.fy, 'required')}${select('room', 'ห้อง', roomList(b.id), '', 'ทั้งอาคาร')}${select('email', 'ผู้รับผิดชอบ', db.people.map((p) => [p.email, p.name]), '', 'เลือก', 'required')}
          ${select('basis', 'รับผิดชอบตาม', db.lists.basis, '', 'เลือก', 'required')}${input('unit', 'ชื่อกลุ่มสาระหรือกลุ่มงาน', '')}</div>
          <p class="mute">เลือกได้เฉพาะคนที่เพิ่มไว้ในเมนูตั้งค่า</p><button class="primary">มอบหมาย</button></form></details>` : ''}</div>`, `
      <div class="card"><div class="row"><h2>ห้อง</h2>${db.me.editBuildings ? '<button data-edit="room">เพิ่มห้อง</button>' : ''}</div>
        ${table(['ห้อง', 'ชื่อห้อง', ''], roomsOf(b.id).map((r) => `<tr><td><button class="link" data-assets="${esc(b.id)}" data-room="${esc(r.number)}">${esc(r.number)}</button></td><td>${esc(r.name)}<br><span class="mute">${esc([r.floor && 'ชั้น ' + r.floor, r.unit].filter(Boolean).join(' · '))}</span></td><td><button class="link" data-label="room" data-id="${esc(r.id)}">สติกเกอร์ห้อง</button> <button class="link" data-label="roomAssets" data-id="${esc(r.id)}">สติกเกอร์ครุภัณฑ์</button> ${db.me.editBuildings ? `<button class="link" data-edit="room" data-id="${esc(r.id)}">แก้ไข</button>` : ''}</td></tr>`))}</div>`)}`;
  },

  assets() {
    $('#view').innerHTML = `
      <div class="card"><div class="row"><h1>ทะเบียนครุภัณฑ์</h1><div>${canSurvey() ? act('go', 'ตรวจประจำปี', { to: 'survey' }) + ' ' : ''}${canMove() ? act('go', 'เคลื่อนย้าย', { to: 'move' }) + ' ' : ''}${canDocs() ? act('go', 'จำหน่าย', { to: 'dispose' }) + ' ' : ''}${db.me.editAssets ? '<button class="primary" data-go="receive">รับครุภัณฑ์</button>' : ''}</div></div>
        <form id="search" data-search><div class="fields">
          ${input('q', 'ค้นด้วยเลขหรือชื่อ', filter.q, 'type="search"')}${select('buildingId', 'อาคาร', buildingList(), filter.buildingId, 'ทุกอาคาร')}
          ${select('status', 'สภาพ', db.lists.statuses, filter.status, 'ทุกสภาพ')}</div><button class="primary">ค้นหา</button>
          ${filter.room ? ` <span class="mute">เฉพาะห้อง ${esc(filter.room)}</span>` : ''}</form></div>
      <div class="card" id="results"><p class="mute">กำลังโหลด…</p></div>`;
    busy(null, async () => {
      const res = await call_('findAssets', filter);
      if (page.name !== 'assets') return;
      $('#results').innerHTML = `<p class="mute">พบ ${res.total.toLocaleString('th-TH')} รายการ</p>
        ${table(['เลขครุภัณฑ์', 'ชื่อ', 'อาคาร', 'ห้อง', 'สภาพ'], res.items.map((a) => `<tr><td><button class="link" data-asset="${esc(a.id)}">${esc(a.code || '(ไม่มีเลข)')}</button></td><td>${esc(a.name)}</td><td>${esc(buildingName(a.buildingId))}</td><td>${esc(a.room)}</td><td>${tag(a.status)}</td></tr>`))}
        ${res.pages > 1 ? `<div class="row"><button data-page="${res.page - 1}"${res.page === 1 ? ' disabled' : ''}>ก่อนหน้า</button><span class="mute">หน้า ${res.page} จาก ${res.pages}</span><button data-page="${res.page + 1}"${res.page === res.pages ? ' disabled' : ''}>ถัดไป</button></div>` : ''}`;
    });
  },

  asset() {
    const { asset: a, history } = page.data;
    const facts = [['เลขเดิม', a.oldCode], ['ปีงบประมาณ', a.fy || 'ไม่ทราบ'], ['อาคาร', buildingName(a.buildingId)], ['ห้อง', a.room], ['หน่วยนับ', a.unit],
      ['ราคา (บาท)', a.price && Number(a.price).toLocaleString('th-TH')], ['วันที่ได้มา', a.acquired], ['อายุใช้งาน (ปี)', a.life],
      ['มูลค่าสุทธิโดยประมาณ (บาท)', a.net && Number(a.net).toLocaleString('th-TH')], ['หน่วยงาน', a.department], ['ผู้ใช้', a.keeper], ['ยี่ห้อ/รุ่น', a.brand], ['ลักษณะ/คุณสมบัติ', a.spec], ['รหัสเครื่อง', a.machineNo], ['ผู้ขาย', a.seller], ['ประเภทงบประมาณ', a.budget], ['วิธีการที่ได้มา', a.method], ['เลขที่เอกสาร', a.docNo], ['หมายเหตุ', a.note]];
    const forms = db.version && !isTech() ? `<div class="card"><h2>เอกสารและงานต่อ</h2><div class="menu">${act('assetForm', 'ทะเบียนคุม พ.8-1', { key: 'p8' })}${act('assetForm', 'ประวัติซ่อม พ.9', { key: 'p9' })}${act('assetForm', 'ทะเบียนเคลื่อนย้าย', { key: 'move' })}${canMove() ? act('moveOne', 'ขอเคลื่อนย้าย') : ''}${db.me.editAssets && templateOf(a) ? act('check', 'บันทึกบำรุงรักษา', { id: a.id }) : ''}${db.me.editAssets ? act('tplAsset', 'ตั้งรายการตรวจเฉพาะตัวนี้') : ''}${db.me.editAssets && !['รอจำหน่าย', 'จำหน่ายแล้ว'].includes(a.status) ? act('replace', 'เปลี่ยนตัวใหม่และเสนอจำหน่าย', { id: a.id }) : ''}</div></div>` : '';
    $('#view').innerHTML = `
      <div class="card row"><div><h1>${esc(a.name)}</h1><p>${esc(a.code || '(ไม่มีเลข)')} ${tag(a.status)}</p></div><div><button class="primary" data-label="asset">สติกเกอร์ QR</button> <button data-go="assets">กลับไปรายการ</button></div></div>
      ${cols(db.me.editAssets ? 'c3' : 'half', `<div class="card"><h2>ข้อมูลครุภัณฑ์</h2><table><tbody>${facts.filter((f) => f[1]).map((f) => `<tr><th>${f[0]}</th><td>${esc(f[1])}</td></tr>`).join('')}</tbody></table></div>`,
      ...(db.me.editAssets ? [`<div class="card"><h2>จัดการ</h2><details><summary>แก้ข้อมูลและสภาพ</summary><form data-action="saveAsset"><input type="hidden" name="id" value="${esc(a.id)}"><div class="fields">
          ${input('name', 'ชื่อครุภัณฑ์', a.name, 'required')}${select('status', 'สภาพ', db.lists.statuses, a.status)}${input('unit', 'หน่วยนับ', a.unit)}${input('price', 'ราคา (บาท)', a.price, 'inputmode="decimal"')}
          ${input('acquired', 'วันที่ได้มา', a.acquired, 'type="date"')}${input('life', 'อายุใช้งาน (ปี)', a.life, 'inputmode="numeric"')}${input('department', 'หน่วยงาน', a.department)}${input('keeper', 'ผู้ใช้', a.keeper)}${db.version ? assetExtras(a) : ''}${input('note', 'หมายเหตุ', a.note)}
        </div><button class="primary">บันทึก</button></form></details>
        <details><summary>ย้ายห้อง (เลขครุภัณฑ์คงเดิม)</summary><form data-action="moveAsset"><input type="hidden" name="id" value="${esc(a.id)}"><div class="fields">
          ${select('buildingId', 'อาคาร', buildingList(), a.buildingId, 'เลือก', 'required data-rooms')}${select('room', 'ห้อง', roomList(a.buildingId), '', 'เลือก', 'required')}${input('reason', 'เหตุผลการย้าย', '', 'required')}
        </div><button class="primary">ย้าย</button></form></details></div>${forms}`] : []), `${db.me.editAssets ? '' : forms}
      <div class="card"><h2>ประวัติประจำครุภัณฑ์</h2>${timeline(history)}</div>`)}`;
  },

  receive() {
    $('#view').innerHTML = `
      <form data-action="receiveAssets"><div class="card"><h1>รับครุภัณฑ์</h1><p class="mute">ระบบออกเลขต่อจากเลขล่าสุดของชนิดเดียวกันในปีงบประมาณเดียวกัน</p></div>
        ${cols('c3', `<div class="card"><h2>1 · ของอะไร</h2>
          ${select('typeCode', 'ชนิดครุภัณฑ์', db.types.map((t) => [t.code, t.code + ' ' + t.name]), '', 'เลือก', 'required')}${input('name', 'ชื่อครุภัณฑ์ (เว้นว่างใช้ชื่อชนิด)', '')}
          ${input('count', 'จำนวน', '1', 'required inputmode="numeric"')}${input('fy', 'ปีงบประมาณ', db.fy, 'required')}</div>`, `<div class="card"><h2>2 · ราคาและการได้มา</h2>
          ${input('price', 'ราคาต่อหน่วย (บาท)', '', 'inputmode="decimal"')}${input('acquired', 'วันที่ได้มา', '', 'type="date"')}${input('life', 'อายุใช้งาน (ปี)', '', 'inputmode="numeric"')}${db.version ? `<details><summary>รายละเอียดสำหรับแบบ พ.8-1</summary>${assetExtras({})}</details>` : ''}${input('note', 'หมายเหตุ', '')}</div>`, `<div class="card"><h2>3 · ห้องและผู้ใช้</h2>
          ${select('buildingId', 'อาคาร', buildingList(), '', 'เลือก', 'required data-rooms')}${select('room', 'ห้อง', [], '', 'เลือก', 'required')}
          ${input('department', 'หน่วยงาน', '')}${input('keeper', 'ผู้ใช้', '')}<button class="primary">บันทึกและออกเลข</button></div>`)}</form><div id="done"></div>`;
  },

  settings() {
    const account = canSetUp() ? '' : `<div class="card"><h2>บัญชีของฉัน</h2><table><tbody>${[['ชื่อ', db.me.name], ['ตำแหน่งในระบบ', db.me.role], ['สายงาน', db.me.area], ['ที่ได้รับมอบหมาย', myDuties().join(', ') || '-'], ['อีเมล', db.me.email]]
      .map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>`;
    const password = `
      <div class="card"${demo ? ' hidden' : ''}><div class="row"><h2>รหัสผ่านของฉัน</h2><button class="primary" data-pw>แก้ไข</button></div><form data-password hidden><div class="fields">
        ${input('current', 'รหัสผ่านเดิม', '', 'type="password" required autocomplete="current-password"')}
        ${input('password', 'รหัสผ่านใหม่', '', 'type="password" required autocomplete="new-password"')}
        ${input('confirm', 'รหัสผ่านใหม่อีกครั้ง', '', 'type="password" required autocomplete="new-password"')}</div><button class="primary">เปลี่ยนรหัสผ่าน</button> <button type="button" data-pwcancel>ยกเลิก</button></form></div>`;
    $('#view').innerHTML = `
      ${db.staff ? `<div class="card"><h2>ผู้ใช้และสิทธิ์</h2>
        ${table(['ชื่อ', 'อีเมล', 'ระดับ', 'สายงาน', ''], db.staff.map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.email)}</td><td>${esc(s.role)}</td><td>${esc(s.area)}</td><td><button class="link" data-staff="${esc(s.email)}">แก้ไข</button></td></tr>`))}
        <div id="form"></div><p><button data-staff="">เพิ่มผู้ใช้</button></p></div>` : ''}
      ${cols(canSetUp() ? (demo ? 'half' : 'c3') : 'half', ...[account, demo ? '' : password, ...signerCards(), ...(canCredit() ? [techCard(false)] : []), ...(db.version ? [onlineCard(false), canDocs() ? signatureCard() : `<div class="card"><h2>การแจ้งเตือน</h2>${act('go', 'ดูการแจ้งเตือนและตั้งค่าอีเมล', { to: 'notices' })}</div>`, canCredit() ? importCard() : ''] : [])].filter(Boolean))}`;
  },
};

// ---------- แบบฟอร์มเพิ่มและแก้ไข ----------

function showForm(html) {
  $('#form').innerHTML = html;
  $('#form').scrollIntoView({ block: 'nearest' });
}

function buildingForm() {
  const b = page.name === 'building' ? building(page.id) : {};
  const group = (title, key, list) => `<h3 class="wide">${title}</h3>${list.map((k) => input(key + '.' + k, k, json(b[key])[k])).join('')}`;
  showForm(`<form class="card" data-action="saveBuilding"><h2>${b.id ? 'แก้ไขอาคาร' : 'เพิ่มอาคาร'}</h2><input type="hidden" name="id" value="${esc(b.id)}"><div class="fields">
    ${input('name', 'ชื่ออาคาร', b.name, 'required')}${input('type', 'ประเภท', b.type)}${input('plan', 'แบบรูปรายการ', b.plan)}${input('floors', 'จำนวนชั้น', b.floors, 'inputmode="numeric"')}
    ${input('area', 'พื้นที่ใช้สอย (ตร.ม.)', b.area, 'inputmode="decimal"')}${input('width', 'กว้าง (ม.)', b.width, 'inputmode="decimal"')}${input('length', 'ยาว (ม.)', b.length, 'inputmode="decimal"')}
    ${input('fy', 'ปีงบที่ได้รับ', b.fy, 'inputmode="numeric"')}${input('built', 'ปีที่สร้างเสร็จ', b.built, 'inputmode="numeric"')}${input('budget', 'งบก่อสร้าง (บาท)', b.budget, 'inputmode="decimal"')}
    ${input('source', 'แหล่งเงิน', b.source)}${input('use', 'การใช้ประโยชน์', b.use)}${input('treasuryNo', 'ทะเบียนราชพัสดุ', b.treasuryNo)}${input('note', 'หมายเหตุ', b.note)}
    ${group('โครงสร้างและวัสดุ', 'structure', STRUCTURE)}${group('ระบบประกอบอาคาร', 'systems', SYSTEMS)}</div><button class="primary">บันทึก</button></form>`);
}

function roomForm(id) {
  const r = db.rooms.find((x) => x.id === id) || {};
  showForm(`<form class="card" data-action="saveRoom"><h2>${r.id ? 'แก้ไขห้อง ' + esc(r.number) : 'เพิ่มห้อง'}</h2><input type="hidden" name="id" value="${esc(r.id)}"><input type="hidden" name="buildingId" value="${esc(page.id)}"><div class="fields">
    ${r.id ? '' : input('number', 'เลขห้อง', '', 'required')}${input('name', 'ชื่อห้อง', r.name)}${input('floor', 'ชั้น', r.floor)}${input('unit', 'หน่วยงานที่ใช้', r.unit)}${input('kind', 'ประเภทห้อง', r.kind)}
    </div><button class="primary">บันทึก</button></form>`);
}

function staffForm(email) {
  const s = db.staff.find((x) => x.email.toLowerCase() === email.toLowerCase()) || {};
  showForm(`<form data-action="saveStaff"><h3>${s.email ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้'}</h3><div class="fields">
    ${input('email', 'อีเมลโรงเรียน', s.email, 'type="email" required' + (s.email ? ' readonly' : ''))}${input('name', 'ชื่อ-สกุล', s.name, 'required')}${pickField('position', 'ตำแหน่ง', s.position)}
    ${select('role', 'ระดับ', db.lists.roles, s.role, 'เลือก', 'required')}${select('area', 'สายงาน', db.lists.areas, s.area, 'เลือก', 'required')}
    </div><button class="primary">บันทึก</button> <button type="button" data-closeform>ยกเลิก</button>
    ${s.email ? `<p><button type="button" class="link danger" data-remove="${esc(s.email)}">ลบผู้ใช้นี้</button></p>` : ''}</form>`);
}

// ---------- การกดและการส่งแบบฟอร์ม ----------

async function openAsset(id) { go({ name: 'asset', data: await call_('getAsset', id) }); }

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !db || b.type === 'submit' && b.form) return;
  const d = b.dataset;
  if (d.act) return ACTS[d.act](b, d);
  if (creditClick(b, d) || repairClick(b, d) || stickerClick(b, d)) return;
  if (d.go) { if (d.go === 'assets' && b.closest('nav, .hero')) filter = { q: '', buildingId: '', status: '', page: 1 }; return go({ name: d.go }); }
  if (d.building) return go({ name: 'building', id: d.building });
  if (d.assets) { filter = { q: '', buildingId: d.assets, room: d.room || '', status: '', page: 1 }; return go({ name: 'assets' }); }
  if (d.asset) return busy(b, () => openAsset(d.asset));
  if (d.page) { filter.page = Number(d.page); return go({ name: 'assets' }); }
  if (d.edit === 'building') return buildingForm();
  if (d.edit === 'room') return roomForm(d.id);
  if (d.staff !== undefined) return staffForm(d.staff);
  if ('pw' in d || 'pwcancel' in d) {
    const card = b.closest('.card');
    card.querySelector('form').reset();
    card.querySelector('form').hidden = 'pwcancel' in d;
    card.querySelector('[data-pw]').hidden = 'pw' in d;
    return;
  }
  if ('closeform' in d) { $('#form').innerHTML = ''; return; }
  const remove = d.unduty ? ['removeDuty', d.unduty] : d.remove ? ['removeStaff', d.remove] : null;
  if (!remove) return;
  if (!d.armed) { d.armed = '1'; b.textContent = 'กดอีกครั้งเพื่อยืนยัน'; return; }
  busy(b, async () => { db = await call_(...remove); go(page); });
});

// อาคารเปลี่ยน รายการห้องเปลี่ยนตาม
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-ornew]')) {
    const box = e.target.form.elements[e.target.name + 'New'];
    box.parentNode.hidden = box.disabled = e.target.value !== NEW;
  }
  if (e.target.matches('[data-rooms]')) e.target.form.elements.room.innerHTML = options(roomList(e.target.value), '', 'เลือก');
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  if (!form.closest('#view')) return;
  e.preventDefault();
  const f = readForm(form);
  takeNew(f); // ช่องพิมพ์ชื่อใหม่ถูกเปิดเฉพาะเมื่อเลือกเพิ่มใหม่
  if (form.dataset.form) return FORMS[form.dataset.form](form, f, e.submitter);
  if (creditSubmit(form, f, e.submitter)) return;
  if (repairSubmit(form, f, e.submitter)) return;
  if ('search' in form.dataset) { filter = { ...f, room: f.buildingId === filter.buildingId ? filter.room : '', page: 1 }; return go({ name: 'assets' }); }
  if ('password' in form.dataset) {
    if (weak(f)) return message(weak(f), true);
    return busy(e.submitter, async () => {
      const res = await call_('staffChangePassword', await passwordKey(db.me.email, f.current), await passwordKey(db.me.email, f.password), !!session.remember);
      setSession({ ...res, remember: session.remember });
      go(page);
      message('เปลี่ยนรหัสผ่านแล้ว');
    });
  }
  // ช่องชื่อ structure.ฐานราก รวมเป็น object
  const input_ = {};
  Object.entries(f).forEach(([k, v]) => {
    const [a, b] = k.split('.');
    if (b) (input_[a] || (input_[a] = {}))[b] = v; else input_[a] = v;
  });
  const action = form.dataset.action;
  busy(e.submitter, async () => {
    const res = await call_(action, input_);
    if (action === 'receiveAssets') {
      db = await call_('staffLoad');
      form.reset();
      $('#done').innerHTML = `<div class="card"><h2>ออกเลขแล้ว ${res.length} รายการ</h2><ul>${res.map((a) => `<li><button class="link" data-asset="${esc(a.id)}">${esc(a.code)}</button></li>`).join('')}</ul></div>`;
      return message('บันทึกครุภัณฑ์แล้ว');
    }
    if (action === 'saveAsset' || action === 'moveAsset') {
      db = await call_('staffLoad');
      go({ name: 'asset', data: res });
    } else {
      db = res;
      go(page);
    }
    message('บันทึกแล้ว');
  });
});

