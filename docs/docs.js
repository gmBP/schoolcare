// หน้าเจ้าหน้าที่: ทะเบียนเอกสาร หน้าเอกสาร ลงนามออนไลน์ แฟ้มกระดาษ และการแจ้งเตือน
const docTag = (s) => `<span class="tag ${{ เสร็จสิ้น: '', ลงนามครบ: '', ไม่อนุมัติ: 'bad', ยกเลิก: 'off', ร่าง: 'off' }[s] ?? 'wait'}">${esc(s)}</span>`;
const findDoc = (no) => db.docs.find((d) => d.no === no);
const canDocs = () => !!db.version && !isTech() && db.me.role !== 'ผู้รับผิดชอบ';
const canEditArea = (area) => (area === 'พัสดุ' ? db.me.editAssets : db.me.editBuildings);
const reload = async () => { db = await call_('staffLoad'); };

// ---------- ส่วนประกอบร่วมของหน้าใหม่ ----------

/** ปุ่มเลือกหนึ่งค่า หรือหลายค่าเมื่อ many */
const seg = (name, list, value, many) => `<span class="seg">${list.map((x) => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<label><input type="${many ? 'checkbox' : 'radio'}" name="${esc(name)}" value="${esc(v)}"${(many ? (value || []).includes(v) : String(value) === String(v)) ? ' checked' : ''}><span>${esc(t)}</span></label>`; }).join('')}</span>`;
const tiles = (list) => `<div class="tiles">${list.map(([n, label, kind, act]) => `<${act ? `button data-act="${act[0]}" data-key="${esc(act[1])}"` : 'div'} class="stat ${kind || ''}"><b>${typeof n === 'number' ? n.toLocaleString('th-TH') : esc(n)}</b><span>${esc(label)}</span></${act ? 'button' : 'div'}>`).join('')}</div>`;
const photoInput = (label, max, required) => `<label>${esc(label)}<input name="photos" type="file" accept="image/*" multiple data-max="${max}"${required ? ' required' : ''}></label>`;
const area = (name, label, value, extra) => `<label class="wide">${esc(label)}<textarea name="${name}" rows="3" ${extra || ''}>${esc(value)}</textarea></label>`;
async function takePhotos(form, name = 'photos') {
  const box = form.elements[name];
  const files = [...box.files];
  const max = Number(box.dataset.max) || 3;
  if (files.length > max) throw new Error(`แนบรูปได้ไม่เกิน ${max} รูป`);
  return Promise.all(files.map(shrink));
}
/** โหลดข้อมูลของหน้า ถ้าผู้ใช้เปลี่ยนหน้าไปแล้วไม่ต้องแสดง */
function load(render, action, ...args) {
  const shown = page;
  $('#view').innerHTML = '<div class="card"><p class="mute">กำลังโหลด…</p></div>';
  busy(null, async () => { const res = await call_(action, ...args); if (page === shown) render(res); });
}
/** กดสองครั้งจึงทำ */
const armed = (b) => { if (b.dataset.armed) return true; b.dataset.armed = '1'; b.textContent = 'กดอีกครั้งเพื่อยืนยัน'; return false; };
const pageHead = (title, buttons, sub) => `<div class="card"><div class="row"><div><h1>${esc(title)}</h1>${sub ? `<p class="mute">${esc(sub)}</p>` : ''}</div><div>${buttons || ''}</div></div></div>`;
const act = (name, text, data = {}, cls = '') => `<button type="button" class="${cls}" data-act="${name}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}>${esc(text)}</button>`;
const formOf = (name, html, button, data = {}) => `<form data-form="${name}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}><div class="fields">${html}</div><button class="primary">${esc(button)}</button></form>`;
/** ดาวน์โหลด CSV เปิดใน Excel ภาษาไทยไม่เพี้ยน */
function saveCsv(name, rows) {
  // ค่าที่ขึ้นต้นด้วยเครื่องหมายสูตรให้โปรแกรมตารางอ่านเป็นข้อความ
  const cell = (v) => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'; };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
ACTS.go = (b, d) => go({ name: d.to, back: page });

// ---------- ทะเบียนเอกสารทั้งหมด ----------

/** เอกสารทุกชนิดในรูปเดียวกัน */
function allDocs() {
  const list = [];
  const filed = Object.fromEntries((db.papers || []).map((p) => [p.no, p]));
  const add = (x) => list.push({ ...x, paper: filed[x.no] || {} });
  db.repairs.forEach((r) => {
    if (r.status === 'ยกเลิก') return;
    const signed = ['อนุมัติแล้ว', 'กำลังซ่อม', 'ซ่อมเสร็จ'].includes(r.status);
    add({ no: r.no, type: 'แจ้งซ่อม' + KIND[r.kind].label, subject: r.detail, area: KIND[r.kind].area, at: r.createdAt, waiting: signed ? '' : r.waiting, status: signed ? 'ลงนามครบ' : allowText(r.status), signed, printedAt: r.printedAt, open: ['repair', r.no] });
    if (r.reportNo) add({ no: r.reportNo, type: 'รายงานผลซ่อม' + KIND[r.kind].label, subject: r.detail, area: KIND[r.kind].area, at: r.reportAt || r.createdAt, waiting: r.reportWaiting, status: r.reportWaiting ? 'รอลงนาม' : 'ลงนามครบ', signed: !r.reportWaiting, open: ['repair', r.no] });
  });
  db.credits.filter((c) => c.status !== 'ยกเลิก').forEach((c) => { const signed = ['อนุญาตแล้ว', 'ได้รับของแล้ว', 'ชำระแล้ว'].includes(c.status); add({ no: c.no, type: 'ขอเครดิตสินค้า', subject: c.supplier, area: KIND[c.kind].area, at: c.createdAt, waiting: signed ? '' : (c.steps.find((s) => !s.result) || {}).role, status: signed ? 'ลงนามครบ' : c.status, signed, printedAt: c.printedAt, open: ['credit', c.no] }); });
  db.docs.filter((d) => d.status !== 'ยกเลิก').forEach((d) => { const signed = ['ลงนามครบ', 'กำลังดำเนินการ', 'เสร็จสิ้น'].includes(d.status); add({ no: d.no, type: DOC_META[d.kind].label, subject: d.subject, area: DOC_META[d.kind].area, at: d.createdAt, waiting: signed || d.status === 'ร่าง' ? '' : (d.steps.find((s) => !s.result) || {}).role, status: signed ? 'ลงนามครบ' : d.status, signed, printedAt: d.printedAt, open: ['doc', d.no] }); });
  return list.sort((a, b) => b.at.localeCompare(a.at));
}
const openTo = (no) => { const x = allDocs().find((v) => v.no === no); return x ? act('open', no, { kind: x.open[0], no: x.open[1] }, 'link') : esc(no); };
async function openDoc(no) { go({ name: 'doc', no, data: await call_('getDoc', no) }); }
ACTS.open = (b, d) => busy(b, async () => {
  if (d.kind === 'repair') return go({ name: 'repair', data: await call_('getRepair', d.no) });
  if (d.kind === 'credit') return go({ name: 'credit', no: d.no });
  return openDoc(d.no);
});

let docFilter = { area: '', q: '' };
VIEWS.docs = () => {
  const list = allDocs().filter((x) => (!docFilter.area || x.area === docFilter.area) && (!docFilter.q || (x.no + x.subject + x.type).includes(docFilter.q)));
  const areas = [['', 'ทุกสาย'], ['พัสดุ', 'บริหารงบประมาณ'], ['อาคารสถานที่', 'บริหารทั่วไป']];
  $('#view').innerHTML = `${pageHead('บันทึกข้อความและเอกสาร', act('go', 'แฟ้มฉบับกระดาษ', { to: 'papers' }) + ' ' + act('go', 'การแจ้งเตือน', { to: 'notices' }))}
    ${cols('c2', `<div class="card"><div class="row"><p>${areas.map(([k, t]) => act('docArea', t, { key: k }, docFilter.area === k ? 'primary' : '')).join(' ')}</p><form data-form="docFind" class="inline"><input name="q" type="search" value="${esc(docFilter.q)}" placeholder="ค้นเลขที่หรือเรื่อง" aria-label="ค้นเลขที่หรือเรื่อง"><button>ค้นหา</button></form></div>
      <div class="stack">${table(['เลขที่', 'ประเภท / เรื่อง', 'อยู่ที่', 'สถานะ'], list.slice(0, 200).map((x) => `<tr><td class="nowrap">${act('open', x.no, { kind: x.open[0], no: x.open[1] }, 'link')}<br><span class="mute">${thaiDate(x.at)}</span></td><td>${esc(x.type)}<br><span class="mute">${esc(x.subject)}</span></td><td>${esc(x.waiting || '-')}</td><td>${docTag(x.status)}</td></tr>`))}</div>${list.length > 200 ? '<p class="mute">แสดง 200 ฉบับล่าสุด ใช้ช่องค้นหาเพื่อหาฉบับเก่า</p>' : ''}</div>`,
    `${queueCard()}${requestCard()}<div class="card"><h2>สร้างเอกสารใหม่</h2><div class="menu">${[
      db.me.editBuildings && ['renoNew', 'อค.02 ขอปรับปรุงอาคาร'], canCredit() && ['creditNew', 'อค.03 ขอเครดิตสินค้า'], db.me.editAssets && ['maintReport', 'อค.06 รายงานบำรุงรักษา'], db.me.editAssets && ['dispose', 'อค.07 จำหน่ายครุภัณฑ์'], db.me.editAssets && ['move', 'แบบเคลื่อนย้ายครุภัณฑ์']].filter(Boolean).map(([to, t]) => act('go', t, { to })).join('')}</div>
      <p class="mute">อค.04 ออกเมื่อมีผู้แจ้งซ่อม และ อค.05 ออกเมื่อบันทึกว่าซ่อมเสร็จ</p></div>`)}`;
};
ACTS.docArea = (b, d) => { docFilter.area = d.key; go(page); };
FORMS.docFind = (form, f) => { docFilter.q = f.q; go(page); };

/** เอกสารที่ถึงคิวของผู้ใช้คนนี้ */
const queueCard = () => (db.queue && db.queue.length ? `<div class="card"><h2>รอฉันลงความเห็น ${db.queue.length} ฉบับ</h2>${db.queue.map((q) => `<div class="item"><b>${esc(q.no)}</b><div>${esc(q.title)}</div><div class="mute">${esc(q.detail)}</div>${q.online ? act('approve', 'เปิดเพื่อลงความเห็น', { no: q.no }, 'primary') : '<span class="mute">เซ็นบนกระดาษ แล้วเจ้าหน้าที่บันทึกผล</span>'}</div>`).join('')}</div>` : '');

// ---------- หน้าเอกสารหนึ่งฉบับ ----------

const stepWho = (s) => factList([['ผู้ลงนาม', s.name], ['ความเห็น', s.note], ['บันทึกผลโดย', s.by && !s.online && personName(s.by)], ['ลงนามในระบบ', s.online && thaiDate(s.at.slice(0, 10)) + ' ' + s.at.slice(11, 16)]]);
function docFlow({ doc: d, canEdit }) {
  const open = ['รอเสนอ', 'รอลงนาม'].includes(d.status);
  const next = open ? d.steps.findIndex((s) => !s.result) : -1;
  const last = d.steps.filter((s) => s.result).length - 1;
  const ack = d.kind === 'maint';
  return d.steps.map((s, i) => flowStep(s.result ? (s.result === 'yes' ? 'done' : 'no') : i === next ? 'now' : 'todo', i + 1, i === next, s.role,
    s.result ? (s.result === 'yes' ? (ack ? 'ทราบแล้ว ' : 'ลงนามแล้ว ') : 'ไม่อนุมัติ ') + thaiDate(s.date) : i === next ? 'รอขั้นนี้' : open ? 'รอขั้นก่อนหน้า' : d.status === 'ร่าง' ? 'ยังไม่เสนอ' : 'ไม่ได้ดำเนินการ',
    stepWho(s) + (i === next && canEdit ? formOf('signDoc', `<input type="hidden" name="index" value="${i}">${ack ? '' : select('result', 'ผล', [['yes', 'อนุมัติ / เห็นชอบ'], ['no', 'ไม่อนุมัติ']], 'yes')}${input('date', 'วันที่ลงนามบนกระดาษ', today(), 'type="date" required')}${input('note', ack ? 'ความเห็น' : 'ความเห็น (จำเป็นเมื่อไม่อนุมัติ)', '')}`, ack ? 'บันทึกว่าทราบแล้ว' : 'บันทึกผล') : '')
      + (i === last && canEdit && (open || d.status === 'ลงนามครบ') ? `<p>${act('undoDoc', 'ยกเลิกผลขั้นนี้ (กดผิด)', {}, 'link danger')}</p>` : ''))).join('');
}

VIEWS.doc = () => {
  const { doc: d, canEdit, history, linked, checks } = page.data;
  const open = ['รอเสนอ', 'รอลงนาม'].includes(d.status);
  const mine = (db.queue || []).find((q) => q.no === d.no && q.online);
  const back = { reno: 'renos', maint: 'plan', move: 'assets' }[d.kind] || 'dispose';
  $('#view').innerHTML = `<div class="card row"><div><h1>${esc(d.no)}</h1><p>${docTag(d.status)} ${esc(DOC_META[d.kind].label)}</p></div><div>${act('go', 'กลับไปรายการ', { to: back })} ${mine ? act('approve', 'ลงความเห็น', { no: d.no }, 'primary') : ''} ${d.status === 'ร่าง' ? '' : act('viewDoc', 'ดูและพิมพ์', {}, 'primary')}</div></div>
    ${cols('c3', `<div class="card"><h2>${esc((d.kind === 'reno' ? 'ปรับปรุง' : '') + d.subject)}</h2>${docFacts(d, checks)}${d.files.length ? `<div class="photos">${d.files.map((id) => photoTag('doc', d.no, id)).join('')}</div>` : ''}${d.afterFiles.length ? `<h3>หลังดำเนินการ</h3><div class="photos">${d.afterFiles.map((id) => photoTag('doc', d.no, id)).join('')}</div>` : ''}</div>`,
    `<div class="card"><h2>ลำดับการดำเนินการ</h2><ol class="flow">${docFlow(page.data)}</ol>${canEdit && (open || d.status === 'ร่าง') ? `<details><summary>ยกเลิกเอกสารนี้</summary>${formOf('cancelDoc', input('reason', 'เหตุผล', '', 'required'), 'ยกเลิกเอกสาร')}</details>` : ''}${d.note ? `<p class="mute">เหตุผลยกเลิก: ${esc(d.note)}</p>` : ''}</div>`,
    `${canEdit ? nextStep(d, linked) : ''}${linked.length || d.data.from ? `<div class="card"><h2>เอกสารในชุดเดียวกัน</h2><ul class="plain">${d.data.from ? `<li>ก่อนหน้า ${openTo(d.data.from)}</li>` : ''}${linked.map((x) => `<li>ถัดไป ${openTo(x.no)} ${docTag(x.status)}</li>`).join('')}</ul></div>` : ''}<div class="card"><h2>ประวัติ</h2>${timeline(history)}</div>`)}`;
  hydrate();
};

/** ข้อมูลสำคัญของแต่ละชนิด */
function docFacts(d, checks) {
  const x = d.data;
  const items = (list, extra) => table(['ครุภัณฑ์', extra], list.map((v) => `<tr><td><button class="link" data-asset="${esc(v.id)}">${esc(v.code)}</button><br>${esc(v.name)}</td><td>${esc(v.reason || v.from)}${v.newCode ? `<br><span class="mute">ตัวใหม่ ${esc(v.newCode)}</span>` : ''}</td></tr>`));
  if (d.kind === 'reno') {
    const list = (t, a) => (a.length ? `<h3>${t}</h3><ol class="steps">${a.map((v) => `<li>${esc(v)}</li>`).join('')}</ol>` : '');
    return factTable([['อาคาร', buildingName(d.buildingId)], ['สถานที่', x.place], ['พบว่า', x.problem], ['กลุ่ม/งาน', x.group], ['สังกัด', x.division], ['ประมาณการ (บาท)', money(x.estimate)], ['ผู้ขออนุญาต', x.requester]]) + list('รายการรื้อถอน', x.remove) + list('รายการปรับปรุง', x.add)
      + (x.repairs.length ? `<p>งานซ่อมที่อ้างถึง ${x.repairs.map((n) => `<button class="link" data-repair="${esc(n)}">${esc(n)}</button>`).join(' ')}</p>` : '')
      + (x.work ? `<h3>การดำเนินการ</h3>${factTable([['ผู้รับจ้าง', x.work.contractor], ['วงเงิน (บาท)', money(x.work.amount)], ['แหล่งเงิน', x.work.source], ['เริ่มงาน', thaiDate(x.work.start)], ['ตรวจรับ', thaiDate(d.doneAt)], ['หมายเหตุ', x.work.note]])}` : '');
  }
  if (d.kind === 'maint') return factTable([['ครุภัณฑ์', x.typeName], ['ภาคเรียน', x.term + '/' + x.year], ['ดำเนินการโดย', x.doneBy], ['ค่าใช้จ่าย (บาท)', money(x.cost)], ['สภาพปกติ', String(x.sums[0])], ['มีอุปกรณ์ต้องแก้ไข', String(x.sums[1])], ['ใช้งานไม่ได้', String(x.sums[2])]]) + table(['เลขครุภัณฑ์', 'ห้อง', 'ผล'], checks.map((c) => `<tr><td>${esc(c.asset.code)}</td><td>${esc(c.room)}</td><td>${summaryTag(c)}</td></tr>`));
  if (d.kind === 'move') return factTable([['ผู้ขอ', x.requester], ['กลุ่มสาระ/ฝ่ายงาน', x.department], ['เพื่อใช้ในงาน', x.purpose], ['ย้ายไป', x.to.building + ' ห้อง ' + x.to.room]]) + items(x.items, 'จาก') + '<p class="mute">เมื่อลงนามครบ ระบบย้ายครุภัณฑ์ให้ เลขครุภัณฑ์คงเดิม</p>';
  return items(x.items, 'สภาพ / เหตุผล') + factTable([['งานซ่อม', x.repairNo], ['สาเหตุ', x.cause], ['ผู้ที่ต้องรับผิด', x.liable], ['ความเห็นกรรมการ', [x.opinion, x.opinionNote].filter(Boolean).join(' ')], ['วิธีจำหน่าย', x.way], ['คำสั่งเลขที่', x.orderNo && x.orderNo + ' ลงวันที่ ' + thaiDate(x.orderDate)], ['จำหน่ายเมื่อ', x.sold && thaiDate(x.sold.date)], ['เงินที่ได้รับ (บาท)', x.sold && money(x.sold.amount)], ['แจ้ง สตง.', x.sold && (x.sold.reported ? thaiDate(x.sold.reported) + ' ' + x.sold.reportNo : 'ภายใน ' + thaiDate(x.sold.due))]])
    + (x.people ? `<h3>คณะกรรมการ</h3><ol class="steps">${x.people.map((p, i) => `<li>${esc(p.name)} <span class="mute">${esc(p.title)} · ${PEOPLE_ROLE(i)}</span></li>`).join('')}</ol>` : '');
}
const factTable = (list) => { const has = list.filter((f) => f[1]); return has.length ? `<table><tbody>${has.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>` : ''; };

const docHtml = (d, checks) => DOC_SHEETS[d.kind](d, checks);
ACTS.viewDoc = () => {
  const { doc: d, checks, canEdit } = page.data;
  const no = d.no;
  openPrint(no, docHtml(d, checks), { no, onprint: canEdit && ['รอเสนอ', 'รอลงนาม'].includes(d.status) ? async () => { const data = await call_('markDocPrinted', no); page.back = { name: 'doc', no, data }; await reload(); } : null });
};
ACTS.undoDoc = (b) => armed(b) && busy(b, async () => { const data = await call_('undoDoc', page.no); await reload(); go({ name: 'doc', no: page.no, data }); });
const docDone = async (data, text) => { await reload(); go({ name: 'doc', no: data.doc.no, data }); message(text || 'บันทึกแล้ว'); };
FORMS.signDoc = (form, f, b) => busy(b, async () => docDone(await call_('signDoc', page.no, f.index, f)));
FORMS.cancelDoc = (form, f, b) => busy(b, async () => docDone(await call_('cancelDoc', page.no, f.reason), 'ยกเลิกเอกสารแล้ว'));
/** หลังออกเอกสารใหม่ เปิดเอกสารนั้นทันที */
async function openCreated(res) { db = res; await openDoc(res.created); message('ออกเอกสาร ' + res.created + ' แล้ว'); }

// ---------- ลงนามออนไลน์ ----------

ACTS.approve = (b, d) => busy(b, async () => {
  const q = db.queue.find((x) => x.no === d.no);
  if (!q) throw new Error('ไม่อยู่ในคิวของท่านแล้ว');
  let html;
  let facts;
  if (q.type === 'doc') { const data = await call_('getDoc', q.no); html = docHtml(data.doc, data.checks); facts = docFacts(data.doc, data.checks); }
  else if (q.type === 'credit') { const c = findCredit(q.no); html = creditHtml(c, false); facts = factTable([['ผู้ให้เครดิต', c.supplier], ['รวม (บาท)', c.total ? money2(c.total) : 'รอราคา'], ['งานแจ้งซ่อม', c.repairs.join(', ')]]); }
  else {
    const r = db.repairs.find((x) => x.no === q.no || x.reportNo === q.no);
    const data = await call_('getRepair', r.no);
    html = q.type === 'report' ? reportHtml(data.repair) : memoHtml(data.repair, data.stats);
    const x = data.repair;
    facts = factTable([['สถานที่', place(x)], ['วิธีซ่อมที่เสนอ', x.method], ['ช่าง', x.assignee], ['ประมาณการ (บาท)', money(x.estimate)], ['ซ่อมครั้งที่', String(data.stats.times)], ['ค่าซ่อมสะสม (บาท)', money(data.stats.cost)], ['มูลค่าสุทธิ (บาท)', data.stats.net && money2(data.stats.net)], ['ผลการซ่อม', q.type === 'report' ? x.items.map((i) => `${i.action} (${i.result})`).join(', ') : ''], ['ค่าใช้จ่ายจริง (บาท)', q.type === 'report' ? money(x.cost) : '']]);
  }
  go({ name: 'approve', q, html, facts, back: page });
});
VIEWS.approve = () => {
  const { q } = page;
  const ack = q.type === 'report' || q.no.startsWith('อค.06');
  $('#view').innerHTML = `<div class="card row"><div><h1>ลงความเห็น ${esc(q.no)}</h1><p>${esc(q.title)}</p></div><button data-act="back">กลับ</button></div>
    ${cols('approve', `<div class="card"><h2>${esc(q.detail)}</h2>${page.facts}</div><div class="card"><h2>ลำดับ</h2><ol class="flow">${q.steps.map((s, i) => flowStep(s.result ? 'done' : i === q.index ? 'now' : 'todo', i + 1, false, s.role, s.result ? thaiDate(s.date) : i === q.index ? 'ถึงคิวคุณ' : 'รอลำดับ', stepWho(s))).join('')}</ol></div><div class="card"><h2>ความเห็นของคุณ</h2><form data-form="approve"><label>หมายเหตุ / เหตุผล<textarea name="note" rows="3" maxlength="300"></textarea></label><div class="choice">
      <button class="primary" value="yes">${ack ? 'ทราบ' : 'เห็นชอบ / อนุญาต'}</button><button value="back">ส่งกลับให้แก้</button>${ack ? '' : '<button class="danger" value="no">ไม่เห็นชอบ</button>'}</div></form>
      <p class="mute">ระบบบันทึกชื่อและเวลา${db.hasSignature ? ' และแสดงลายเซ็นของคุณเมื่อพิมพ์' : ' ยังไม่มีลายเซ็นของคุณ อัปโหลดได้ที่เมนูตั้งค่า'}</p></div>`,
    `<div class="paper">${page.html}</div>`)}`;
  fitSheets();
  hydrate();
  stamp(q.no);
};
FORMS.approve = (form, f, b) => {
  if (b.value !== 'yes' && !f.note) return message('กรุณากรอกเหตุผลก่อนส่งกลับหรือไม่เห็นชอบ', true);
  busy(b, async () => { const q = page.q; db = await call_('approveStep', q.no, q.index, { result: b.value, note: f.note }); go({ name: db.queue.length ? 'docs' : 'home' }); message(b.value === 'back' ? 'ส่งกลับแล้ว' : 'บันทึกความเห็นแล้ว'); });
};

// ---------- แฟ้มฉบับกระดาษ ----------

const paperState = (x) => (x.paper.cabinet ? 'เก็บแฟ้มแล้ว' : x.printedAt || x.paper.printedAt ? 'พิมพ์แล้ว รอเก็บแฟ้ม' : 'รอพิมพ์');
VIEWS.papers = () => {
  const list = allDocs().filter((x) => x.signed && (!page.state || paperState(x) === page.state));
  const count = (s) => allDocs().filter((x) => x.signed && paperState(x) === s).length;
  const x = page.no && allDocs().find((v) => v.no === page.no);
  $('#view').innerHTML = `${pageHead('ทะเบียนเอกสารฉบับกระดาษ', act('go', 'กลับ', { to: 'docs' }), 'เฉพาะเอกสารที่ลงนามครบแล้ว')}
    ${tiles(['รอพิมพ์', 'พิมพ์แล้ว รอเก็บแฟ้ม', 'เก็บแฟ้มแล้ว'].map((s) => [count(s), s, page.state === s ? 'on' : '', ['paperState', s]]))}
    ${cols('c2', `<div class="card"><div class="stack">${table(['เลขที่', 'เรื่อง', 'ฉบับกระดาษ', ''], list.slice(0, 200).map((v) => `<tr><td class="nowrap">${openTo(v.no)}</td><td>${esc(v.type)}<br><span class="mute">${esc(v.subject)}</span></td><td><span class="tag ${v.paper.cabinet ? '' : 'wait'}">${paperState(v)}</span>${v.paper.cabinet ? `<br><span class="mute">${esc(v.paper.cabinet)} · ${thaiDate(v.paper.date)}</span>` : ''}</td><td>${canEditArea(v.area) ? act('paper', v.paper.cabinet ? 'แก้ไข' : 'เก็บแฟ้ม', { no: v.no }, 'link') : ''}</td></tr>`))}</div></div>`,
    `<div class="card"><h2>บันทึกการเก็บแฟ้ม</h2>${x ? `<p><b>${esc(x.no)}</b> ${esc(x.type)}</p>${formOf('paper', `${select('sign', 'ลายเซ็นบนฉบับกระดาษ', ['ลงนามสด', 'ลงนามในระบบ'], x.paper.sign || 'ลงนามสด')}${input('cabinet', 'แฟ้ม / ตู้เก็บ', x.paper.cabinet, 'required')}${input('date', 'วันที่เก็บ', x.paper.date || today(), 'type="date" required')}<label>สแกนหรือถ่ายรูปฉบับลงนาม (ถ้ามี)<input name="photos" type="file" accept="image/*" data-max="1"></label>`, 'บันทึกว่าเก็บแล้ว')}${x.paper.file ? `<div class="photos">${photoTag('paper', x.no, x.paper.file, 'ฉบับลงนาม')}</div>` : ''}` : '<p class="mute">กด "เก็บแฟ้ม" ที่เอกสารในรายการก่อน</p>'}</div>`)}`;
  hydrate();
};
ACTS.paperState = (b, d) => go({ ...page, state: page.state === d.key ? '' : d.key });
ACTS.paper = (b, d) => { go({ ...page, no: d.no }); };
FORMS.paper = (form, f, b) => busy(b, async () => { const [photo] = await takePhotos(form); db = await call_('savePaper', { no: page.no, sign: f.sign, cabinet: f.cabinet, date: f.date, photo }); go({ ...page, no: '' }); message('บันทึกการเก็บแฟ้มแล้ว'); });

// ---------- การแจ้งเตือน ----------

const MAILS = [['queue', 'อีเมลเมื่อถึงคิวลงนาม'], ['job', 'อีเมลเมื่อมีงานใหม่ในสายงาน'], ['digest', 'อีเมลสรุปงานค้างทุกเช้า'], ['result', 'อีเมลเมื่อเอกสารของฉันมีผล']];
VIEWS.notices = () => load((res) => {
  $('#view').innerHTML = `${pageHead('การแจ้งเตือน', act('readAll', 'อ่านทั้งหมดแล้ว'))}${cols('c2', `<div class="card">${res.queue.map((q) => `<div class="item"><div class="row"><b>${esc(q.no)} ${esc(q.title)}</b><span class="tag wait">รอคุณลงนาม</span></div><div class="mute">${esc(q.detail)}</div>${q.online ? act('approve', 'ลงความเห็น', { no: q.no }, 'primary') : ''}</div>`).join('')}
      ${res.list.map((n) => `<div class="item"><div class="row"><b>${n.no.startsWith('BD-') ? esc(buildingName(n.no.split('/')[0])) : openTo(n.no)}</b><span><span class="tag ${/ไม่|อันตราย|ส่งกลับ/.test(n.action) ? 'bad' : 'wait'}">${esc(allowText(n.action))}</span>${n.unread ? ' <span class="tag bad">ใหม่</span>' : ''}</span></div><div>${esc(thaiDays(n.detail))}</div><div class="mute">${thaiDate(n.at.slice(0, 10))} ${esc(n.at.slice(11, 16))}</div></div>`).join('')}${res.queue.length + res.list.length ? '' : '<p class="mute">ยังไม่มีการแจ้งเตือน</p>'}</div>`,
    `<div class="card"><h2>อีเมลถึงฉัน</h2><form data-form="mailPrefs"><div class="checks">${MAILS.map(([k, t]) => `<label><input type="checkbox" name="${k}" value="yes"${res.mail[k] ? ' checked' : ''}>${t}</label>`).join('')}</div><button class="primary">บันทึก</button></form></div>`)}`;
}, 'getNotices');
ACTS.readAll = (b) => busy(b, async () => { await call_('readNotices'); go(page); });
FORMS.mailPrefs = (form, f, b) => busy(b, async () => { db = await call_('saveMailPrefs', Object.fromEntries(MAILS.map(([k]) => [k, f[k] === 'yes']))); message('บันทึกแล้ว'); });

// ---------- ตั้งค่า: วิธีลงนามและลายเซ็น ----------

function onlineCard(editing) {
  const mine = db.onlineKinds.filter((k) => k.edit);
  if (!mine.length) return '';
  return `<div class="card" data-online><div class="row"><h2>วิธีลงนามของเอกสาร</h2>${act('editOnline', editing ? 'เสร็จ' : 'แก้ไข', { on: editing ? '' : '1' }, editing ? '' : 'primary')}</div><p class="mute">ปกติใช้กระดาษเป็นหลักฐาน เปิดออนไลน์ได้เมื่อระบุผู้ใช้ในลำดับลงนามแล้ว ผู้ลงนามจะกดในระบบได้ทันที</p>
    ${table(['เอกสาร', 'วิธีลงนาม'], mine.map((k) => `<tr><td>${esc(k.label)}</td><td>${editing ? seg('on-' + k.key, [['', 'กระดาษ'], ['1', 'ออนไลน์']], db.online[k.key] ? '1' : '') : db.online[k.key] ? '<span class="tag">ออนไลน์</span>' : '<span class="tag off">กระดาษ</span>'}</td></tr>`))}</div>`;
}
ACTS.editOnline = (b, d) => { $('[data-online]').outerHTML = onlineCard(!!d.on); };
document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-online] input')) return;
  busy(null, async () => { db = await call_('saveOnline', e.target.name.slice(3), e.target.value === '1'); message('บันทึกแล้ว'); });
});
const signatureCard = () => `<div class="card"><h2>ลายเซ็นของฉัน</h2><p class="mute">แสดงบนเอกสารเฉพาะขั้นที่คุณกดลงนามในระบบเอง ${db.hasSignature ? 'มีลายเซ็นแล้ว' : 'ยังไม่มีลายเซ็น'}</p>
  <form data-form="signature"><label>รูปลายเซ็นบนพื้นขาว<input name="photos" type="file" accept="image/*" required data-max="1"></label><button class="primary">อัปโหลด</button> ${db.hasSignature ? act('dropSignature', 'ลบลายเซ็น', {}, 'link danger') : ''}</form></div>`;
FORMS.signature = (form, f, b) => busy(b, async () => { const [photo] = await takePhotos(form); await call_('saveSignature', photo); await reload(); go(page); message('บันทึกลายเซ็นแล้ว'); });
ACTS.dropSignature = (b) => armed(b) && busy(b, async () => { await call_('saveSignature', ''); await reload(); go(page); });
