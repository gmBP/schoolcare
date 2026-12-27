// หน้าเจ้าหน้าที่: งานแจ้งซ่อม บันทึก อค.04.1 / อค.04.2 และลำดับลงนาม ใช้ร่วมกับ staff.js
const KIND = { asset: { code: 'อค.04.1', area: 'พัสดุ', label: 'ครุภัณฑ์', group: 'กลุ่มบริหารงบประมาณ', unit: 'งานพัสดุ' }, building: { code: 'อค.04.2', area: 'อาคารสถานที่', label: 'อาคารสถานที่', group: 'กลุ่มบริหารทั่วไป', unit: 'งานอาคารสถานที่' } };
const OPEN = ['รอเสนอ', 'รอลงนาม'];
const PENDING = [...OPEN, 'อนุมัติแล้ว', 'กำลังซ่อม'];
const REPORT_CODE = { asset: 'อค.05.1', building: 'อค.05.2' };
const isPending = (r) => PENDING.includes(r.status) || !!r.reportWaiting; // รายงานผลยังไม่ครบก็ยังไม่จบงาน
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
  <td>${repairTag(r.status)}${OPEN.includes(r.status) && r.waiting ? `<br><span class="mute">รอ ${esc(r.waiting)}</span>` : ''}${r.reportWaiting ? `<br><span class="mute">รายงานผลรอ ${esc(r.reportWaiting)}</span>` : ''}</td></tr>`)) + '</div>';

VIEWS.repairs = () => {
  const list = queue(repairFilter === 'pending' ? db.repairs.filter(isPending) : db.repairs);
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
    const status = (s.result ? (i === 0 ? 'ส่งคำแจ้งแล้ว ' : s.result === 'yes' ? 'ลงนามแล้ว ' : 'ไม่อนุมัติ ') + thaiDate(s.date) : i === next ? 'รอขั้นนี้' : open ? 'รอขั้นก่อนหน้า' : 'ไม่ได้ดำเนินการ') + (missing ? ' · ยังไม่เสนอวิธีซ่อม' : '');
    const plan = () => form('planRepair', `${select('method', 'มอบหมาย / วิธีซ่อม', db.lists.methods.filter((m, k) => r.kind === 'asset' || k < 3), r.method, 'เลือก', 'required')}${input('assignee', 'ช่างที่มอบหมาย (เมื่อช่างโรงเรียนซ่อม)', r.assignee)}${input('estimate', 'ประมาณการค่าใช้จ่าย (บาท)', r.estimate, 'inputmode="decimal"')}${input('opinion', 'รายละเอียดเพิ่มเติม', r.opinion)}`, 'บันทึกวิธีซ่อม');
    const body = [
      factList([['ผู้ลงนาม', s.name], ['ตำแหน่ง', s.title !== s.role && s.title], ['ความเห็น', s.note], ['บันทึกผลโดย', i > 0 && s.by && personName(s.by)]]),
      officer ? factList([['วิธีดำเนินการ', r.method], ['ช่างที่มอบหมาย', r.assignee], ['ประมาณการ', baht(r.estimate)], ['รายละเอียด', r.opinion]]) : '',
      officer && canEdit && open ? (r.method ? `<details><summary>แก้ไขการมอบหมาย / วิธีซ่อม</summary>${plan()}</details>` : `<h3>มอบหมาย / เสนอวิธีซ่อม (พิมพ์ในบันทึก)</h3>${plan()}`) : '',
      i === next && canEdit ? `<h3>บันทึกผลจากกระดาษที่ลงนามแล้ว</h3>${form('signStep', `<input type="hidden" name="index" value="${i}">
        ${select('result', 'ผล', [['yes', i === r.steps.length - 1 ? 'อนุญาต' : 'ลงนาม / เห็นชอบ'], ['no', 'ไม่อนุญาต']], 'yes')}${input('date', 'วันที่ลงนามบนกระดาษ', today(), 'type="date" required')}${input('note', 'ความเห็นของผู้ลงนาม (จำเป็นเมื่อไม่อนุมัติ)', '')}`, 'บันทึกผล')}` : '',
      i === last && i > 0 && canUndo ? '<p><button class="link danger" data-undo>ยกเลิกผลขั้นนี้ (กดผิด)</button></p>' : '',
    ].join('');
    return flowStep(state, i + 1, i === next || (missing && i !== next), s.role, status, body || '<p class="mute">ยังไม่มีข้อมูล</p>');
  });

  const working = ['อนุมัติแล้ว', 'กำลังซ่อม'].includes(r.status);
  const done = r.status === 'ซ่อมเสร็จ';
  const editable = canWork && (working || (done && !r.reportSteps.some((x) => x.result)));
  const results = done || r.status === 'กำลังซ่อม' ? `<ul class="plain">${r.items.map((x) => `<li><b>${esc(itemName(r, x))}</b> ${esc(x.action || '')}${x.result ? ' · ' + esc(x.result) : ''}${x.cost ? ' · ' + esc(baht(x.cost)) : ''}</li>`).join('')}</ul>` : '';
  const work = flowStep(done ? 'done' : working ? 'now' : 'todo', r.steps.length + 1, working, 'ดำเนินการซ่อม',
    done ? 'ซ่อมเสร็จ ' + thaiDate(r.doneAt) : working ? r.status : open ? 'รออนุมัติ' : 'ไม่ได้ดำเนินการ',
    results + factList([['ดำเนินการโดย', r.doneBy], ['ค่าใช้จ่ายรวม', baht(r.cost)], ['หมายเหตุ', r.workNote]])
      + (editable ? (done ? `<details><summary>แก้ไขผลการซ่อม</summary>${workForm(r, form)}</details>` : workForm(r, form)) : done ? '' : '<p class="mute">บันทึกได้หลังอนุมัติแล้ว</p>'.repeat(working ? 0 : 1)));
  return signing.join('') + work + reportFlow(r, canEdit, form);
}

const itemName = (r, x) => (r.kind === 'building' ? x.name + ' ' + x.point : x.name);

function workForm(r, form) {
  const items = r.items.map((x, i) => `<fieldset class="work" data-item="${i}"><legend>${i + 1}. ${esc(itemName(r, x))}</legend>
    <p class="mute">${esc(x.symptom)}</p>${input('action', 'การดำเนินการ', x.action)}${select('result', 'ผล', ['ใช้งานได้', 'ใช้งานไม่ได้'], x.result || 'ใช้งานได้')}${input('cost', 'ค่าใช้จ่าย (บาท)', x.cost, 'inputmode="decimal"')}</fieldset>`).join('');
  return form('workRepair', `${select('done', 'สถานะงาน', [['no', 'กำลังซ่อม'], ['yes', 'ซ่อมเสร็จ']], r.status === 'ซ่อมเสร็จ' ? 'yes' : 'no')}${items}
    ${input('doneBy', 'ดำเนินการโดย (ช่างหรือร้าน)', r.doneBy)}${input('date', 'แล้วเสร็จวันที่', r.doneAt || today(), 'type="date"')}${input('workNote', 'หมายเหตุ', r.workNote)}
    <label>รูปหลังซ่อม (ไม่เกิน 3 รูป)<input name="photos" type="file" accept="image/*" multiple></label>`, 'บันทึกงาน');
}

/** ลำดับลงนามรายงานผล มีหลังบันทึกว่าซ่อมเสร็จ */
function reportFlow(r, canEdit, form) {
  if (r.status !== 'ซ่อมเสร็จ' || !r.reportNo) return '';
  const next = r.reportSteps.findIndex((s) => !s.result);
  const last = r.reportSteps.filter((s) => s.result).length - 1;
  return `<li class="part"><h3>รายงานผล ${esc(r.reportNo)}</h3><button type="button" class="primary" data-memo="report">ดูและพิมพ์รายงาน ${REPORT_CODE[r.kind]}</button></li>` + r.reportSteps.map((s, i) => flowStep(
    s.result ? 'done' : i === next ? 'now' : 'todo', i + 1, i === next, s.role, s.result ? 'ทราบแล้ว ' + thaiDate(s.date) : i === next ? 'รอขั้นนี้' : 'รอขั้นก่อนหน้า',
    factList([['ผู้ลงนาม', s.name], ['ความเห็น', s.note], ['บันทึกผลโดย', s.by && personName(s.by)]])
      + (i === next && canEdit ? form('signReport', `<input type="hidden" name="index" value="${i}">${input('date', 'วันที่ลงนามบนกระดาษ', today(), 'type="date" required')}${input('note', 'ความเห็นของผู้ลงนาม', '')}`, 'บันทึกว่าทราบแล้ว') : '')
      + (i === last && canEdit ? '<p><button class="link danger" data-undoreport>ยกเลิกผลขั้นนี้ (กดผิด)</button></p>' : ''))).join('');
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
const dots = (n) => '.'.repeat(n);
const memoLine = (label, value) => `<span class="lb">${label}</span><span class="fill">${esc(value)}</span>`;
const memoTitle = (s) => (s.title === 'ผู้อำนวยการโรงเรียน' ? 'ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง' : s.title || s.role);
const memoSign = (name, position) => `<div class="sg">ลงชื่อ ${dots(47)}<br>(${name ? esc(name) : dots(46)})<br>${esc(position)}</div>`;
const memoBox = (on) => `<span class="box">${on ? '✓' : ''}</span>`;
const memoWhere = (r) => {
  const floor = (db.rooms.find((x) => x.buildingId === r.buildingId && x.number === r.room) || {}).floor;
  return buildingName(r.buildingId) + (floor ? ' ชั้น ' + floor : '') + (r.room ? ' ห้อง ' + r.room : '');
};

function memoHead(code, group, no, date, subject) {
  return `<div class="mh"><img src="garuda.png" alt="ตราครุฑ"><h1>บันทึกข้อความ</h1><b>${code}</b></div>
      <div class="ln">${memoLine('<b>ส่วนราชการ</b>', group + ' โรงเรียนบางพลีราษฎร์บำรุง')}</div>
      <div class="ln">${memoLine('<b>ที่</b>', no)}${memoLine('<b>วันที่</b>', thaiDate(date))}</div>
      <div class="ln">${memoLine('<b>เรื่อง</b>', subject)}</div>
      <hr>
      <div><b>เรียน</b> ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง</div>`;
}

/** QR ท้ายบันทึก เจ้าหน้าที่สแกนเพื่อเปิดงาน */
function memoFoot(r, no) {
  const qr = qrcode(0, 'M');
  qr.addData(new URL('staff.html#repair=' + encodeURIComponent(r.no), location.href).href);
  qr.make();
  return `<div class="foot"><div>รหัสบันทึกข้อความ<br><b>${esc(no)}</b><br>เจ้าหน้าที่สแกนเพื่อเปิดงาน</div><div class="qr" role="img" aria-label="QR เปิดงาน ${esc(r.no)}">${qr.createSvgTag({ cellSize: 2, margin: 0, scalable: true })}</div></div>`;
}

/** รายงานผลการซ่อม อค.05.1 / อค.05.2 ตามแบบ MemoResult แสดงเฉพาะส่วนที่มีข้อมูล */
function reportHtml(r) {
  const k = KIND[r.kind];
  const code = REPORT_CODE[r.kind];
  const money = (n) => Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  const rows = r.items.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(itemName(r, x))}</td><td>${esc(x.action)}</td><td class="mid">${esc(x.result)}</td><td class="mid">${x.cost ? money(x.cost) : ''}</td></tr>`).join('');
  const cell = (s, i) => {
    const last = i === r.reportSteps.length - 1;
    return `<div class="cell"><b>${last ? 'ความเห็นของ' : 'ความเห็น'}${esc(s.role)}</b><div>${memoBox()}ทราบ<br>ความเห็น ${dots(42)}</div>${memoSign(s.name, memoTitle(s))}</div>`;
  };
  return `
    <div class="sheet report">
      ${memoHead(code, k.group, r.reportNo, r.reportAt, 'รายงานผลการซ่อมแซม' + k.label)}
      <div class="just">ตามบันทึกข้อความที่ ${esc(r.no)} ซึ่งได้รับอนุญาตให้ซ่อมแซมนั้น บัดนี้ได้ดำเนินการแล้ว ดังนี้</div>
      <table class="results"><thead><tr><th>ที่</th><th>รายการ</th><th>การดำเนินการ</th><th>ผล</th><th>ค่าใช้จ่าย (บาท)</th></tr></thead><tbody>${rows}${r.cost ? `<tr><td></td><td>รวม</td><td></td><td></td><td class="mid"><b>${money(r.cost)}</b></td></tr>` : ''}</tbody></table>
      <div class="ln">${memoLine('ดำเนินการโดย', r.doneBy)}${memoLine('แล้วเสร็จวันที่', thaiDate(r.doneAt))}</div>
      <div id="pictures" hidden><b>ภาพประกอบ</b><div class="shots"></div></div>
      <div class="indent">จึงเรียนมาเพื่อโปรดทราบ</div>
      <div class="own">${memoSign(r.name, 'ผู้แจ้ง')}</div>
      <div class="opinions">${r.reportSteps.map(cell).join('')}</div>
      ${memoFoot(r, r.reportNo)}
    </div>`;
}

function memoHtml(r, stats) {
  const k = KIND[r.kind];
  const money = (n) => Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 });
  const asset = r.kind === 'asset';
  const where = memoWhere(r);
  const line = memoLine;
  const box = memoBox;
  const title = memoTitle;
  const sign = memoSign;
  const steps = r.steps.slice(1);
  const cell = (s, i) => {
    const last = i === steps.length - 1;
    const body = i === 0
      ? `${box(r.method === db.lists.methods[0])}มอบหมายช่าง ${r.assignee ? esc(r.assignee) : dots(36)}<br>${box(r.method === db.lists.methods[1])}ซื้อวัสดุ/อะไหล่ &nbsp;${box(r.method === db.lists.methods[2])}จ้างช่างภายนอก<br>${asset ? `${box(r.method === db.lists.methods[3])}ไม่คุ้มซ่อม เสนอจำหน่าย<br>` : ''}
        ประมาณการ ${r.estimate ? money(r.estimate) : dots(32)} บาท<br>${r.opinion ? `รายละเอียด ${esc(r.opinion)}<br>` : ''}
        ${asset ? `ซ่อมครั้งที่ ${stats.times} · ค่าซ่อมสะสม ${money(stats.cost)} บาท${stats.net ? `<br>มูลค่าสุทธิ ${money(stats.net)} บาท` : ''}` : `ซ่อมในปีงบนี้ ${stats.times} ครั้ง · ค่าใช้จ่ายสะสม ${money(stats.cost)} บาท`}`
      : `${box()}${last ? 'อนุญาต' : 'เห็นควรอนุญาต'}<br>${box()}${last ? 'ไม่อนุญาต' : 'ไม่ควรอนุญาต'} เพราะ ${dots(22)}`;
    return `<div class="cell"><b>${i === 0 ? 'มอบหมาย / เสนอวิธีซ่อม' : `${last ? 'ความเห็นชอบของ' : 'ความเห็น'}${esc(s.role)}`}</b><div>${body}</div>${sign(s.name, title(s))}</div>`;
  };
  const rows = r.items.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td>${esc(asset ? x.code : x.point)}</td><td>${esc(x.symptom)}</td></tr>`).join('');
  return `
    <div class="sheet">
      ${memoHead(k.code, k.group, r.no, r.createdAt, 'ขอแจ้งซ่อมแซม' + k.label)}
      <div class="ln first">${line('ข้าพเจ้า', r.name)}${line('ตำแหน่ง', r.position)}</div>
      <div class="ln">${line('สังกัด', r.department)}${line('ติดต่อ', r.phone)}</div>
      <div class="ln">${line('มีความประสงค์แจ้งซ่อม ณ', where)}<span class="lb">ดังนี้</span></div>
      <table><thead><tr><th>ที่</th><th>รายการ</th><th>${asset ? 'เลขครุภัณฑ์' : 'จุดที่ชำรุด'}</th><th>อาการ / ความเสียหาย</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="indent">จึงเรียนมาเพื่อโปรดพิจารณา</div>
      <div class="own">${r.files.length ? '<div class="shots request"></div>' : ''}${sign(r.name, 'ผู้แจ้งซ่อม')}</div>
      <div class="opinions">${steps.map(cell).join('')}</div>
      ${memoFoot(r, r.no)}
    </div>`;
}

VIEWS.memo = () => {
  const { repair: r, canEdit } = page.data;
  const report = page.report;
  $('#view').innerHTML = `<div class="card row noprint"><button data-repair="${esc(r.no)}">กลับ</button><button class="primary" data-print>${canEdit ? 'พิมพ์เพื่อเสนอลงนาม' : 'พิมพ์'}</button></div>
    <div class="paper">${report ? reportHtml(r) : memoHtml(r, page.data.stats)}</div>`;
  const sheet = $('.sheet');
  const fit = () => document.fonts.ready.then(() => { if (sheet.offsetHeight > 1125) sheet.classList.add('tight'); });
  fit();
  const fetch_ = (ids) => Promise.all(ids.map((id) => call_('getRepairPhoto', r.no, id)));
  const img = (url, caption) => `<figure><img src="${esc(url)}" alt="${caption}">${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
  if (report) {
    // ก่อนและหลังซ่อมอย่างละไม่เกิน 2 รูป ให้อยู่ในหน้าเดียว
    Promise.all([fetch_(r.files.slice(0, 2)), fetch_(r.afterFiles.slice(0, 2))]).then(([before, after]) => {
      if (!sheet.isConnected || (!before.length && !after.length)) return;
      const shots = [];
      for (let i = 0; i < 2; i++) {
        if (before[i]) shots.push(img(before[i], 'ก่อนซ่อม (' + (i + 1) + ')'));
        if (after[i]) shots.push(img(after[i], 'หลังซ่อม (' + (i + 1) + ')'));
      }
      $('#pictures').hidden = false;
      $('.shots').innerHTML = shots.join('');
      fit();
    }).catch((e) => message(e.message, true));
  } else if (r.files.length) {
    // รูปอยู่ที่ว่างด้านซ้ายของลายเซ็นผู้แจ้ง จึงไม่ดันบันทึกเกินหน้า
    fetch_(r.files).then((urls) => {
      if (!sheet.isConnected) return;
      $('.shots').innerHTML = urls.map((u) => `<img src="${esc(u)}" alt="ภาพถ่ายความเสียหาย">`).join('');
      fit();
    }).catch((e) => message(e.message, true));
  }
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
  if ('memo' in d) { go({ name: 'memo', data: page.data, report: d.memo === 'report' }); return true; }
  if ('print' in d) {
    busy(b, async () => {
      const r = page.data.repair;
      if (!page.report && page.data.canEdit && OPEN.includes(r.status)) { page.data = await call_('markPrinted', r.no); db = await call_('staffLoad'); }
      window.print();
    });
    return true;
  }
  if ('undoreport' in d) {
    if (!d.armed) { d.armed = '1'; b.textContent = 'กดอีกครั้งเพื่อยืนยัน'; return true; }
    busy(b, async () => { const data = await call_('undoReport', page.data.repair.no); db = await call_('staffLoad'); go({ name: 'repair', data }); });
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
  busy(button, async () => {
    if (action === 'workRepair') {
      f.items = [...form.querySelectorAll('[data-item]')].map((box) => Object.fromEntries([...box.querySelectorAll('[name]')].map((x) => [x.name, x.value.trim()])));
      const files = [...form.elements.photos.files];
      if (files.length > 3) throw new Error('แนบรูปได้ไม่เกิน 3 รูป');
      f.photos = await Promise.all(files.map(shrink));
      ['action', 'result', 'cost'].forEach((k) => delete f[k]);
    }
    const args = action === 'signStep' || action === 'signReport' ? [f.index, f] : action === 'cancelRepair' ? [f.reason] : [f];
    const data = await call_(action, no, ...args);
    db = await call_('staffLoad');
    go({ name: 'repair', data });
    message('บันทึกแล้ว');
  });
  return true;
}
