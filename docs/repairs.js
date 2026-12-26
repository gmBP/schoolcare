// หน้าเจ้าหน้าที่: งานแจ้งซ่อม บันทึก อค.04-1 / อค.05-1 และลำดับลงนาม ใช้ร่วมกับ staff.js
const KIND = { asset: { code: 'อค.04-1', label: 'ครุภัณฑ์', group: 'กลุ่มบริหารงบประมาณ', unit: 'งานพัสดุ' }, building: { code: 'อค.05-1', label: 'อาคารสถานที่', group: 'กลุ่มบริหารทั่วไป', unit: 'งานอาคารสถานที่' } };
const OPEN = ['รอเสนอ', 'รอลงนาม'];
const PENDING = [...OPEN, 'อนุมัติแล้ว', 'กำลังซ่อม'];
let repairFilter = 'pending';

const place = (r) => buildingName(r.buildingId) + (r.room ? ' ห้อง ' + r.room : '');
const repairRows = (list) => '<div class="stack">' + table(['เลขที่', 'สถานที่', 'อาการ', 'สถานะ'], list.map((r) => `<tr>
  <td class="nowrap"><button class="link" data-repair="${esc(r.no)}">${esc(r.no)}</button><br><span class="mute">${esc(thaiDate(r.createdAt))}</span></td>
  <td>${esc(place(r))}<br><span class="mute">${esc(r.name)}</span></td>
  <td>${r.urgency === 'เร่งด่วน' ? '<span class="tag bad">เร่งด่วน</span> ' : ''}${esc(r.detail)}</td>
  <td>${repairTag(r.status)}${OPEN.includes(r.status) && r.waiting ? `<br><span class="mute">รอ ${esc(r.waiting)}</span>` : ''}</td></tr>`)) + '</div>';

VIEWS.repairs = () => {
  const list = repairFilter === 'pending' ? db.repairs.filter((r) => PENDING.includes(r.status)) : db.repairs;
  $('#view').innerHTML = `<div class="card"><div class="row"><h1>งานซ่อมแซม</h1><div>
      ${[['pending', 'ยังไม่เสร็จ'], ['all', 'ทั้งหมด']].map(([k, t]) => `<button data-filter="${k}" class="${repairFilter === k ? 'primary' : ''}">${t}</button>`).join(' ')}</div></div></div>
    <div class="card">${repairRows(list)}</div>`;
};

VIEWS.repair = () => {
  const { repair: r, canEdit, canWork, history } = page.data;
  const open = OPEN.includes(r.status);
  const next = open ? r.steps.findIndex((s) => !s.result) : -1;
  const facts = [['ประเภท', KIND[r.kind].label], ['สถานที่', place(r)], ['หมวดหรือชื่อของ', r.category], ['อาการ', r.detail], ['ความเร่งด่วน', r.urgency],
    ['ผู้แจ้ง', r.name + ' ' + r.position + ' ' + r.department], ['เบอร์ติดต่อ', r.phone], ['วิธีดำเนินการ', r.method], ['ประมาณการ (บาท)', r.estimate && Number(r.estimate).toLocaleString('th-TH')],
    ['ความเห็นเจ้าหน้าที่', r.opinion], ['บันทึกการซ่อม', r.workNote], ['ค่าใช้จ่ายจริง (บาท)', r.cost && Number(r.cost).toLocaleString('th-TH')]];
  const form = (action, html, button) => `<form data-action="${action}" data-no="${esc(r.no)}"><div class="fields">${html}</div><button class="primary">${button}</button></form>`;
  $('#view').innerHTML = `
    <div class="card"><div class="row"><div><h1>${esc(r.no)}</h1><p>${repairTag(r.status)}</p></div><div><button data-go="repairs">กลับไปรายการ</button> <button class="primary" data-memo>ดูและพิมพ์บันทึก ${KIND[r.kind].code}</button></div></div>
      <table><tbody>${facts.filter((f) => f[1]).map((f) => `<tr><th>${f[0]}</th><td>${esc(f[1])}</td></tr>`).join('')}</tbody></table>
      ${r.assets.length ? `<h3>ครุภัณฑ์</h3><ul>${r.assets.map((a) => `<li><button class="link" data-asset="${esc(a.id)}">${esc(a.code)}</button> ${esc(a.name)}</li>`).join('')}</ul>` : ''}
      <div id="photos" class="photos"></div></div>
    ${canEdit && open ? `<div class="card"><h2>ความเห็นเจ้าหน้าที่ (พิมพ์ในบันทึก)</h2>${form('planRepair', `
        ${select('method', 'วิธีดำเนินการ', db.lists.methods, r.method, 'เลือก', 'required')}${input('estimate', 'ประมาณการค่าใช้จ่าย (บาท)', r.estimate, 'inputmode="decimal"')}${input('opinion', 'ความเห็นเพิ่มเติม', r.opinion)}`, 'บันทึกความเห็น')}</div>` : ''}
    <div class="card"><h2>ลำดับลงนาม</h2><ol class="steps">${r.steps.map((s, i) => `<li class="${s.result || (i === next ? 'now' : '')}"><b>${esc(s.role)}</b> ${esc(s.name)}
        <span class="mute">${s.result ? (s.result === 'yes' ? 'ลงนามแล้ว ' : 'ไม่อนุมัติ ') + esc(thaiDate(s.date)) + (s.note ? ' · ' + esc(s.note) : '') : i === next ? 'รอขั้นนี้' : ''}</span></li>`).join('')}</ol>
      ${canEdit && next >= 0 ? `<p class="mute">เมื่อได้บันทึกที่ลงนามจริงกลับมา ให้รายงานผลของขั้น "${esc(r.steps[next].role)}"</p>${form('signStep', `<input type="hidden" name="index" value="${next}">
        ${select('result', 'ผล', [['yes', next === r.steps.length - 1 ? 'อนุมัติ' : 'ลงนาม / เห็นชอบ'], ['no', 'ไม่อนุมัติ']], 'yes')}${input('date', 'วันที่ลงนามบนกระดาษ', today(), 'type="date" required')}${input('note', 'หมายเหตุ (จำเป็นเมื่อไม่อนุมัติ)', '')}`, 'บันทึกผล')}` : ''}
      ${canEdit && r.steps.some((s) => s.result) && !['กำลังซ่อม', 'ซ่อมเสร็จ', 'ยกเลิก'].includes(r.status) ? '<p><button class="link danger" data-undo>ยกเลิกผลขั้นล่าสุด (กดผิด)</button></p>' : ''}
      ${canEdit && open ? `<details><summary>ยกเลิกคำแจ้งนี้</summary>${form('cancelRepair', input('reason', 'เหตุผล', '', 'required'), 'ยกเลิกคำแจ้ง')}</details>` : ''}</div>
    ${canWork && ['อนุมัติแล้ว', 'กำลังซ่อม'].includes(r.status) ? `<div class="card"><h2>บันทึกงานช่าง</h2>${form('workRepair', `
        ${select('done', 'สถานะงาน', [['no', 'กำลังซ่อม'], ['yes', 'ซ่อมเสร็จ']], 'no')}${input('workNote', 'บันทึกการซ่อม', r.workNote)}${input('cost', 'ค่าใช้จ่ายจริง (บาท)', r.cost, 'inputmode="decimal"')}`, 'บันทึกงาน')}</div>` : ''}
    <div class="card"><h2>ประวัติ</h2>${table(['เวลา', 'รายการ', 'รายละเอียด', 'ผู้ทำรายการ'], history.map((h) => `<tr><td>${esc(h.at)}</td><td>${esc(h.action)}</td><td>${esc(h.detail)}</td><td>${esc(personName(h.who))}</td></tr>`))}</div>`;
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

/** บันทึกข้อความ A4 เว้นช่องลงนามไว้เซ็นจริง ขั้นที่บันทึกผลแล้วไม่ประทับลายเซ็น */
function memoHtml(r) {
  const k = KIND[r.kind];
  const dots = (n) => '.'.repeat(n);
  const b = buildingName(r.buildingId);
  const roomName = (db.rooms.find((x) => x.buildingId === r.buildingId && x.number === r.room) || {}).name || '';
  const where = esc(b + (r.room ? ' ห้อง ' + r.room + ' ' + roomName : ''));
  const thing = r.kind === 'asset' ? 'ครุภัณฑ์' : 'อาคารสถานที่ (' + esc(r.category) + ')';
  const sign = (s) => `<div class="sg"><div>ลงชื่อ${dots(44)}</div><div>(${s.name ? esc(s.name) : dots(40)})</div><div>${esc(s.title || s.role)}</div><div>${dots(8)}/${dots(14)}/${dots(10)}</div></div>`;
  const box = (text) => `<span class="box"></span>${text}`;
  const steps = r.steps.slice(1);
  const opinion = (s, i) => {
    const last = i === steps.length - 1;
    const body = i === 0 ? `ได้ตรวจสอบแล้ว ${r.method ? (r.method === db.lists.methods[0] ? 'เห็นควรให้' : 'เห็นควร') + esc(r.method) : box('ช่างของโรงเรียนซ่อม') + ' ' + box('จัดซื้อวัสดุ') + ' ' + box('จ้างเหมา')}
        ประมาณการค่าใช้จ่าย ${r.estimate ? Number(r.estimate).toLocaleString('th-TH') : dots(20)} บาท${r.opinion ? '<br>' + esc(r.opinion) : ''}`
      : last ? `${box('อนุมัติ')} &nbsp; ${box('ไม่อนุมัติ')} เพราะ ${dots(40)}` : `${box('เห็นควรอนุมัติ')} &nbsp; ${box('ไม่เห็นควร')} เพราะ ${dots(34)}`;
    return `<div class="op"><div><b>${last ? 'คำสั่งของ' : 'ความเห็นของ'}${esc(s.role)}</b><div>${body}</div></div>${sign(s)}</div>`;
  };
  return `
    <div class="sheet">
      <div class="mh"><img src="garuda.png" alt="ตราครุฑ"><h1>บันทึกข้อความ</h1><span>${k.code}</span></div>
      <p><b>ส่วนราชการ</b> ${k.unit} ${k.group} โรงเรียนบางพลีราษฎร์บำรุง</p>
      <div class="two"><p><b>ที่</b> ${esc(r.no)}</p><p><b>วันที่</b> ${esc(thaiDate(r.createdAt))}</p></div>
      <p><b>เรื่อง</b> ขออนุญาตซ่อมแซม${r.kind === 'asset' ? 'ครุภัณฑ์' : 'อาคารสถานที่'}</p>
      <hr>
      <p><b>เรียน</b> ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง</p>
      ${r.files.length ? `<p><b>สิ่งที่ส่งมาด้วย</b> ภาพถ่ายความชำรุด จำนวน ${r.files.length} ภาพ</p>` : ''}
      <p class="indent">ด้วยข้าพเจ้า ${esc(r.name)} ตำแหน่ง ${esc(r.position)} สังกัด ${esc(r.department)} พบว่า${thing}ที่ ${where} ชำรุด อาการ ${esc(r.detail)} จึงขออนุญาตซ่อมแซมเพื่อให้ใช้งานได้ตามปกติ${r.urgency === 'เร่งด่วน' ? ' เป็นกรณีเร่งด่วน' : ''}</p>
      ${r.kind === 'asset' ? `<table><thead><tr><th>ที่</th><th>รายการ</th><th>เลขครุภัณฑ์</th></tr></thead><tbody>${(r.assets.length ? r.assets : [{ name: r.category, code: '' }]).map((a, i) => `<tr><td>${i + 1}</td><td>${esc(a.name)}</td><td>${esc(a.code)}</td></tr>`).join('')}</tbody></table>` : ''}
      <p class="indent">จึงเรียนมาเพื่อโปรดพิจารณา</p>
      <div class="own">${sign({ ...r.steps[0], title: 'ผู้แจ้งซ่อม' })}</div>
      ${steps.map(opinion).join('')}
    </div>
    ${r.files.length ? '<div class="sheet"><p><b>สิ่งที่ส่งมาด้วย</b> ภาพถ่ายความชำรุด ' + esc(r.no) + '</p><div id="attach"></div></div>' : ''}`;
}

VIEWS.memo = () => {
  const { repair: r, canEdit } = page.data;
  $('#view').innerHTML = `<div class="card row noprint"><button data-repair="${esc(r.no)}">กลับ</button><button class="primary" data-print>${canEdit ? 'พิมพ์เพื่อเสนอลงนาม' : 'พิมพ์'}</button></div>
    <div class="paper">${memoHtml(r)}</div>`;
  if (!r.files.length) return;
  Promise.all(r.files.map((id) => call_('getRepairPhoto', r.no, id))).then((urls) => {
    if ($('#attach')) $('#attach').innerHTML = urls.map((u) => `<img src="${esc(u)}" alt="ภาพถ่ายความชำรุด">`).join('');
  }).catch((e) => message(e.message, true));
};

// ---------- ตั้งค่าลำดับลงนาม ----------

const signerRow = (s) => `<div class="signer fields">${input('role', 'ขั้น', s.role, 'required')}${input('name', 'ชื่อ-สกุลที่พิมพ์ใต้ลายเซ็น', s.name)}${input('title', 'ตำแหน่ง', s.title)}
  <div><button type="button" data-up>เลื่อนขึ้น</button> <button type="button" class="danger" data-drop>เอาออก</button></div></div>`;
const signerCards = () => Object.keys(KIND).filter((kind) => db.me.manageSigners[kind]).map((kind) => `<div class="card"><h2>ลำดับลงนาม ${KIND[kind].code} ${KIND[kind].label}</h2>
  <p class="mute">ผู้แจ้งเป็นขั้นแรกเสมอ การแก้มีผลกับคำแจ้งใหม่</p><form data-signers="${kind}"><div>${db.signers[kind].map(signerRow).join('')}</div><p><button type="button" data-addstep>เพิ่มขั้น</button></p><button class="primary">บันทึกลำดับ</button></form></div>`).join('');

/** ปุ่มของหน้างานซ่อม คืน true ถ้าจัดการแล้ว */
function repairClick(b, d) {
  if (d.filter) { repairFilter = d.filter; go(page); return true; }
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
