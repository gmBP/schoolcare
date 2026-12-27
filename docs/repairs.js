// หน้าเจ้าหน้าที่: งานแจ้งซ่อม บันทึก อค.04-1 / อค.05-1 และลำดับลงนาม ใช้ร่วมกับ staff.js
const KIND = { asset: { code: 'อค.04-1', area: 'พัสดุ', label: 'ครุภัณฑ์', group: 'กลุ่มบริหารงบประมาณ', unit: 'งานพัสดุ' }, building: { code: 'อค.05-1', area: 'อาคารสถานที่', label: 'อาคารสถานที่', group: 'กลุ่มบริหารทั่วไป', unit: 'งานอาคารสถานที่' } };
const OPEN = ['รอเสนอ', 'รอลงนาม'];
const PENDING = [...OPEN, 'อนุมัติแล้ว', 'กำลังซ่อม'];
let repairFilter = 'pending';
let allAreas = false;

/** หัวหน้างานและเจ้าหน้าที่เห็นคิวสายตัวเองก่อน */
const oneArea = () => ['หัวหน้างาน', 'เจ้าหน้าที่'].includes(db.me.role) && db.me.area !== 'ทุกสาย';
const inMyArea = (r) => db.me.area === 'ทุกสาย' || KIND[r.kind].area === db.me.area;
const queue = (list) => (oneArea() && !allAreas ? list.filter(inMyArea) : list);

const place = (r) => buildingName(r.buildingId) + (r.room ? ' ห้อง ' + r.room : '');
const repairRows = (list) => '<div class="stack">' + table(['เลขที่', 'สถานที่', 'อาการ', 'สถานะ'], list.map((r) => `<tr>
  <td class="nowrap"><button class="link" data-repair="${esc(r.no)}">${esc(r.no)}</button><br><span class="mute">${esc(thaiDate(r.createdAt))}</span></td>
  <td>${esc(place(r))}<br><span class="mute">${esc(r.name)}</span></td>
  <td>${r.urgency === 'เร่งด่วน' ? '<span class="tag bad">เร่งด่วน</span> ' : ''}${esc(r.detail)}</td>
  <td>${repairTag(r.status)}${OPEN.includes(r.status) && r.waiting ? `<br><span class="mute">รอ ${esc(r.waiting)}</span>` : ''}</td></tr>`)) + '</div>';

VIEWS.repairs = () => {
  const list = queue(repairFilter === 'pending' ? db.repairs.filter((r) => PENDING.includes(r.status)) : db.repairs);
  $('#view').innerHTML = `<div class="card"><div class="row"><h1>งานซ่อมแซม</h1><div>
      ${[['pending', 'ยังไม่เสร็จ'], ['all', 'ทั้งหมด']].map(([k, t]) => `<button data-filter="${k}" class="${repairFilter === k ? 'primary' : ''}">${t}</button>`).join(' ')}</div></div>
      ${oneArea() ? `<p>${[['', 'สาย' + db.me.area], ['1', 'ทุกสาย']].map(([k, t]) => `<button data-areas="${k}" class="${allAreas === !!k ? 'primary' : ''}">${esc(t)}</button>`).join(' ')}</p>` : ''}</div>
    <div class="card">${repairRows(list)}</div>`;
};

/** หนึ่งขั้นบนเส้นเวลา กดหัวข้อเพื่อย่อหรือขยาย */
const flowStep = (state, mark, expanded, title, status, body) => `<li class="${state}"><i aria-hidden="true">${{ done: '✓', no: '✕' }[state] || mark}</i>
  <details${expanded ? ' open' : ''}><summary><b>${esc(title)}</b><span>${esc(status)}</span></summary><div class="body">${body}</div></details></li>`;
const factList = (list) => {
  const shown = list.filter((f) => f[1]);
  return shown.length ? `<dl>${shown.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : '';
};

/** ลำดับลงนามทุกขั้น ตามด้วยงานช่าง ความเห็นและการบันทึกผลอยู่ในขั้นของตัวเอง */
function flow({ repair: r, canEdit, canWork }, form) {
  const open = OPEN.includes(r.status);
  const next = open ? r.steps.findIndex((s) => !s.result) : -1;
  const last = r.steps.filter((s) => s.result).length - 1;
  const canUndo = canEdit && !['กำลังซ่อม', 'ซ่อมเสร็จ', 'ยกเลิก'].includes(r.status);
  const baht = (n) => n && Number(n).toLocaleString('th-TH') + ' บาท';

  const signing = r.steps.map((s, i) => {
    // ความเห็นเจ้าหน้าที่อยู่ในขั้นถัดจากผู้แจ้ง ต้องกรอกก่อนพิมพ์บันทึก จึงเปิดไว้จนกว่าจะกรอก
    const officer = i === 1;
    const missing = officer && canEdit && open && !r.method;
    const state = s.result ? (s.result === 'yes' ? 'done' : 'no') : i === next ? 'now' : 'todo';
    const status = (s.result ? (i === 0 ? 'ส่งคำแจ้งแล้ว ' : s.result === 'yes' ? 'ลงนามแล้ว ' : 'ไม่อนุมัติ ') + thaiDate(s.date) : i === next ? 'รอขั้นนี้' : open ? 'รอขั้นก่อนหน้า' : 'ไม่ได้ดำเนินการ') + (missing ? ' · ยังไม่กรอกความเห็น' : '');
    const plan = () => form('planRepair', `${select('method', 'วิธีดำเนินการ', db.lists.methods, r.method, 'เลือก', 'required')}${input('estimate', 'ประมาณการค่าใช้จ่าย (บาท)', r.estimate, 'inputmode="decimal"')}${input('opinion', 'สาเหตุ', r.opinion)}`, 'บันทึกความเห็น');
    const body = [
      factList([['ผู้ลงนาม', s.name], ['ตำแหน่ง', s.title !== s.role && s.title], ['ความเห็น', s.note], ['บันทึกผลโดย', i > 0 && s.by && personName(s.by)]]),
      officer ? factList([['วิธีดำเนินการ', r.method], ['ประมาณการ', baht(r.estimate)], ['สาเหตุ', r.opinion]]) : '',
      officer && canEdit && open ? (r.method ? `<details><summary>แก้ไขความเห็นเจ้าหน้าที่</summary>${plan()}</details>` : `<h3>ความเห็นเจ้าหน้าที่ (พิมพ์ในบันทึก)</h3>${plan()}`) : '',
      i === next && canEdit ? `<h3>บันทึกผลจากกระดาษที่ลงนามแล้ว</h3>${form('signStep', `<input type="hidden" name="index" value="${i}">
        ${select('result', 'ผล', [['yes', i === r.steps.length - 1 ? 'อนุมัติ' : 'ลงนาม / เห็นชอบ'], ['no', 'ไม่อนุมัติ']], 'yes')}${input('date', 'วันที่ลงนามบนกระดาษ', today(), 'type="date" required')}${input('note', 'ความเห็นของผู้ลงนาม (จำเป็นเมื่อไม่อนุมัติ)', '')}`, 'บันทึกผล')}` : '',
      i === last && i > 0 && canUndo ? '<p><button class="link danger" data-undo>ยกเลิกผลขั้นนี้ (กดผิด)</button></p>' : '',
    ].join('');
    return flowStep(state, i + 1, i === next || (missing && i !== next), s.role, status, body || '<p class="mute">ยังไม่มีข้อมูล</p>');
  });

  const working = ['อนุมัติแล้ว', 'กำลังซ่อม'].includes(r.status);
  const done = r.status === 'ซ่อมเสร็จ';
  const work = flowStep(done ? 'done' : working ? 'now' : 'todo', r.steps.length + 1, working, 'ดำเนินการซ่อม',
    done ? 'ซ่อมเสร็จ ' + thaiDate(r.doneAt) : working ? r.status : open ? 'รออนุมัติ' : 'ไม่ได้ดำเนินการ',
    factList([['บันทึกการซ่อม', r.workNote], ['ค่าใช้จ่ายจริง', baht(r.cost)]]) + (canWork && working ? form('workRepair', `
      ${select('done', 'สถานะงาน', [['no', 'กำลังซ่อม'], ['yes', 'ซ่อมเสร็จ']], 'no')}${input('workNote', 'บันทึกการซ่อม', r.workNote)}${input('cost', 'ค่าใช้จ่ายจริง (บาท)', r.cost, 'inputmode="decimal"')}`, 'บันทึกงาน') : '<p class="mute">บันทึกได้หลังอนุมัติแล้ว</p>'.repeat(working || done ? 0 : 1)));
  return signing.join('') + work;
}

VIEWS.repair = () => {
  const { repair: r, canEdit, canWork, history } = page.data;
  const open = OPEN.includes(r.status);
  const facts = [['ประเภท', KIND[r.kind].label], ['สถานที่', place(r)], ['หมวดงาน', r.category], ['ความเร่งด่วน', r.urgency],
    ['ผู้แจ้ง', r.name + ' ' + r.position + ' ' + r.department], ['เบอร์ติดต่อ', r.phone]];
  const form = (action, html, button) => `<form data-action="${action}" data-no="${esc(r.no)}"><div class="fields">${html}</div><button class="primary">${button}</button></form>`;
  $('#view').innerHTML = `
    <div class="card row"><div><h1>${esc(r.no)}</h1><p>${repairTag(r.status)}</p></div><div><button data-go="repairs">กลับไปรายการ</button> <button class="primary" data-memo>ดูและพิมพ์บันทึก ${KIND[r.kind].code}</button></div></div>
    ${cols('c3', `<div class="card"><h2>ข้อมูลที่แจ้ง</h2><table><tbody>${facts.filter((f) => f[1]).map((f) => `<tr><th>${f[0]}</th><td>${esc(f[1])}</td></tr>`).join('')}</tbody></table>
      ${table(['รายการ', 'อาการ / ความเสียหาย'], r.items.map((x) => `<tr><td>${esc(x.name)}<br>${x.id ? `<button class="link" data-asset="${esc(x.id)}">${esc(x.code)}</button>` : `<span class="mute">${esc(x.point || 'ยังไม่มีในทะเบียน')}</span>`}</td><td>${esc(x.symptom)}</td></tr>`))}
      <div id="photos" class="photos"></div></div>`, `
    <div class="card"><h2>ลำดับการดำเนินการ</h2><ol class="flow">${flow(page.data, form)}</ol>
      ${canEdit && open ? `<details><summary>ยกเลิกคำแจ้งนี้</summary>${form('cancelRepair', input('reason', 'เหตุผล', '', 'required'), 'ยกเลิกคำแจ้ง')}</details>` : ''}</div>`, `
    <div class="card"><h2>ประวัติ</h2>${timeline(history)}</div>`)}`;
  loadPhotos(r);
};

async function loadPhotos(r) {
  for (const id of r.files) {
    try {
      const url = await call_('getRepairPhoto', r.no, id);
      if (page.data.repair !== r || !$('#photos')) return;
      $('#photos').insertAdjacentHTML('beforeend', `<img src="${esc(url)}" alt="ภาพถ่ายความชำรุด">`);
    } catch (e) { message(e.message, true); }
  }
}

const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

/** บันทึกข้อความ A4 ตามแบบที่ออกแบบ: เว้นช่องลงนามไว้เซ็นจริง ไม่ประทับลายเซ็น */
function memoHtml(r, stats) {
  const k = KIND[r.kind];
  const dots = (n) => '.'.repeat(n);
  const money = (n) => Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  const asset = r.kind === 'asset';
  const floor = (db.rooms.find((x) => x.buildingId === r.buildingId && x.number === r.room) || {}).floor;
  const where = buildingName(r.buildingId) + (floor ? ' ชั้น ' + floor : '') + (r.room ? ' ห้อง ' + r.room : '');
  const line = (label, value) => `<span class="lb">${label}</span><span class="fill">${esc(value)}</span>`;
  const box = (on) => `<span class="box">${on ? '✓' : ''}</span>`;
  const title = (s) => (s.title === 'ผู้อำนวยการโรงเรียน' ? 'ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง' : s.title || s.role);
  const sign = (name, position) => `<div class="sg">ลงชื่อ ${dots(47)}<br>(${name ? esc(name) : dots(46)})<br>${esc(position)}</div>`;
  const steps = r.steps.slice(1);
  const cell = (s, i) => {
    const last = i === steps.length - 1;
    const body = i === 0
      ? `สาเหตุ ${r.opinion ? esc(r.opinion) : dots(74)}<br>${box(r.method === db.lists.methods[0])}ซ่อมเองได้ &nbsp;${box(r.method === db.lists.methods[1])}ซื้อวัสดุ/อะไหล่ &nbsp;${box(r.method === db.lists.methods[2])}จ้างช่างภายนอก<br>
        ประมาณการ ${r.estimate ? money(r.estimate) : dots(32)} บาท<br>
        ${asset ? `ซ่อมครั้งที่ ${stats.times} · ค่าซ่อมสะสม ${money(stats.cost)} บาท${stats.net ? `<br>มูลค่าสุทธิ ${money(stats.net)} บาท` : ''}` : `ซ่อมในปีงบนี้ ${stats.times} ครั้ง · ค่าใช้จ่ายสะสม ${money(stats.cost)} บาท`}`
      : `${box()}${last ? 'อนุมัติ' : 'เห็นควรอนุมัติ'}<br>${box()}${last ? 'ไม่อนุมัติ' : 'ไม่ควรอนุมัติ'} เพราะ ${dots(22)}`;
    return `<div class="cell"><b>${last ? 'ความเห็นชอบของ' : 'ความเห็น'}${esc(s.role)}</b><div>${body}</div>${sign(s.name, title(s))}</div>`;
  };
  const rows = r.items.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td>${esc(asset ? x.code : x.point)}</td><td>${esc(x.symptom)}</td></tr>`).join('');
  const qr = qrcode(0, 'M');
  qr.addData(new URL('staff.html#repair=' + encodeURIComponent(r.no), location.href).href);
  qr.make();
  return `
    <div class="sheet">
      <div class="mh"><img src="garuda.png" alt="ตราครุฑ"><h1>บันทึกข้อความ</h1><b>${k.code}</b></div>
      <div class="ln">${line('<b>ส่วนราชการ</b>', k.group + ' โรงเรียนบางพลีราษฎร์บำรุง')}</div>
      <div class="ln">${line('<b>ที่</b>', r.no)}${line('<b>วันที่</b>', thaiDate(r.createdAt))}</div>
      <div class="ln">${line('<b>เรื่อง</b>', 'ขออนุมัติซ่อมแซม' + k.label)}</div>
      <hr>
      <div><b>เรียน</b> ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง</div>
      ${r.files.length ? '<div><b>สิ่งที่ส่งมาด้วย</b> ภาพถ่ายความเสียหาย จำนวน 1 แผ่น</div>' : ''}
      <div class="ln first">${line('ข้าพเจ้า', r.name)}${line('ตำแหน่ง', r.position)}</div>
      <div class="ln">${line('สังกัด', r.department)}${line('ติดต่อ', r.phone)}</div>
      <div class="ln">${line('มีความประสงค์แจ้งซ่อม ณ', where)}<span class="lb">ดังนี้</span></div>
      <table><thead><tr><th>ที่</th><th>รายการ</th><th>${asset ? 'เลขครุภัณฑ์' : 'จุดที่ชำรุด'}</th><th>อาการ / ความเสียหาย</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="indent">จึงเรียนมาเพื่อโปรดพิจารณา</div>
      <div class="own">${sign(r.name, 'ผู้แจ้งซ่อม')}</div>
      <div class="opinions">${steps.map(cell).join('')}</div>
      <div class="foot"><div>รหัสบันทึกข้อความ<br><b>${esc(r.no)}</b><br>เจ้าหน้าที่สแกนเพื่อเปิดงาน</div><div class="qr" role="img" aria-label="QR เปิดงาน ${esc(r.no)}">${qr.createSvgTag({ cellSize: 2, margin: 0, scalable: true })}</div></div>
    </div>
    ${r.files.length ? '<div class="sheet"><p><b>สิ่งที่ส่งมาด้วย</b> ภาพถ่ายความเสียหาย ' + esc(r.no) + '</p><div id="attach"></div></div>' : ''}`;
}

VIEWS.memo = () => {
  const { repair: r, canEdit } = page.data;
  $('#view').innerHTML = `<div class="card row noprint"><button data-repair="${esc(r.no)}">กลับ</button><button class="primary" data-print>${canEdit ? 'พิมพ์เพื่อเสนอลงนาม' : 'พิมพ์'}</button></div>
    <div class="paper">${memoHtml(r, page.data.stats)}</div>`;
  const sheet = $('.sheet');
  document.fonts.ready.then(() => { if (sheet.offsetHeight > 1125) sheet.classList.add('tight'); });
  if (!r.files.length) return;
  Promise.all(r.files.map((id) => call_('getRepairPhoto', r.no, id))).then((urls) => {
    if ($('#attach')) $('#attach').innerHTML = urls.map((u) => `<img src="${esc(u)}" alt="ภาพถ่ายความชำรุด">`).join('');
  }).catch((e) => message(e.message, true));
};

// ---------- ตั้งค่าลำดับลงนาม ----------

const signerRow = (s) => `<div class="signer fields">${input('role', 'ขั้น', s.role, 'required')}${input('name', 'ชื่อ-สกุลที่พิมพ์ใต้ลายเซ็น', s.name)}${input('title', 'ตำแหน่ง', s.title)}
  <div><button type="button" data-up>เลื่อนขึ้น</button> <button type="button" class="danger" data-drop>เอาออก</button></div></div>`;
/** ปกติแสดงอย่างเดียว ต้องกดแก้ไขก่อนจึงเปลี่ยนได้ กันพลาด */
function signerCard(kind, editing) {
  const k = KIND[kind];
  return `<div class="card" data-card="${kind}"><div class="row"><h2>ลำดับลงนาม ${k.code} ${k.label}</h2>${editing ? '' : `<button class="primary" data-editsigners="${kind}">แก้ไข</button>`}</div>
    <p class="mute">ผู้แจ้งเป็นขั้นแรกเสมอ การแก้มีผลกับคำแจ้งใหม่</p>${editing
    ? `<form data-signers="${kind}"><div>${db.signers[kind].map(signerRow).join('')}</div><p><button type="button" data-addstep>เพิ่มขั้น</button></p><button class="primary">บันทึกลำดับ</button> <button type="button" data-locksigners="${kind}">ยกเลิก</button></form>`
    : `<ol class="steps">${db.signers[kind].map((s) => `<li><b>${esc(s.role)}</b><br>${esc(s.name || 'ยังไม่ใส่ชื่อ')}<br><span class="mute">${esc(s.title)}</span></li>`).join('')}</ol>`}</div>`;
}
const signerCards = () => Object.keys(KIND).filter((kind) => db.me.manageSigners[kind]).map((kind) => signerCard(kind, false));

/** ปุ่มของหน้างานซ่อม คืน true ถ้าจัดการแล้ว */
function repairClick(b, d) {
  if (d.filter) { repairFilter = d.filter; go(page); return true; }
  if ('areas' in d) { allAreas = !!d.areas; go(page); return true; }
  if (d.repair) { busy(b, async () => go({ name: 'repair', data: await call_('getRepair', d.repair) })); return true; }
  if ('memo' in d) { go({ name: 'memo', data: page.data }); return true; }
  if ('print' in d) {
    busy(b, async () => {
      const r = page.data.repair;
      if (page.data.canEdit && OPEN.includes(r.status)) { page.data = await call_('markPrinted', r.no); db = await call_('staffLoad'); }
      window.print();
    });
    return true;
  }
  if ('undo' in d) {
    if (!d.armed) { d.armed = '1'; b.textContent = 'กดอีกครั้งเพื่อยืนยัน'; return true; }
    busy(b, async () => { const data = await call_('undoStep', page.data.repair.no); db = await call_('staffLoad'); go({ name: 'repair', data }); });
    return true;
  }
  const kind = d.editsigners || d.locksigners;
  if (kind) { b.closest('[data-card]').outerHTML = signerCard(kind, !!d.editsigners); return true; }
  const row = b.closest('.signer');
  if ('addstep' in d) { b.closest('form').firstElementChild.insertAdjacentHTML('beforeend', signerRow({})); return true; }
  if ('drop' in d) { row.remove(); return true; }
  if ('up' in d) { if (row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling); return true; }
  return false;
}

/** แบบฟอร์มของงานซ่อม คืน true ถ้าจัดการแล้ว */
function repairSubmit(form, f, button) {
  if (form.dataset.signers) {
    const list = [...form.querySelectorAll('.signer')].map((row) => Object.fromEntries([...row.querySelectorAll('input')].map((x) => [x.name, x.value.trim()])));
    busy(button, async () => { db = await call_('saveSigners', form.dataset.signers, list); go(page); message('บันทึกลำดับลงนามแล้ว'); });
    return true;
  }
  const { no, action } = form.dataset;
  if (!no) return false;
  const args = action === 'signStep' ? [f.index, f] : action === 'cancelRepair' ? [f.reason] : [f];
  busy(button, async () => {
    const data = await call_(action, no, ...args);
    db = await call_('staffLoad');
    go({ name: 'repair', data });
    message('บันทึกแล้ว');
  });
  return true;
}
