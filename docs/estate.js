// หน้าเจ้าหน้าที่: อค.02 ปรับปรุงอาคาร ตรวจสภาพอาคาร คำของบ และรายงานทะเบียนอาคาร
const RENO_TABS = [['', 'ทั้งหมด'], ['ร่าง', 'ร่าง'], ['รอลงนาม', 'รออนุมัติ'], ['กำลังดำเนินการ', 'กำลังดำเนินการ'], ['เสร็จสิ้น', 'ตรวจรับแล้ว']];
const renoState = (d) => (d.status === 'รอเสนอ' ? 'รอลงนาม' : d.status === 'ลงนามครบ' ? 'กำลังดำเนินการ' : d.status);

VIEWS.renos = () => {
  const list = db.docs.filter((d) => d.kind === 'reno' && (!page.state || renoState(d) === page.state));
  $('#view').innerHTML = `${pageHead('งานปรับปรุงอาคาร (อค.02)', act('go', 'คำของบประมาณ', { to: 'needs' }) + (db.me.editBuildings ? ' ' + act('go', 'สร้าง อค.02', { to: 'renoNew' }, 'primary') : ''))}
    <div class="card"><p>${RENO_TABS.map(([k, t]) => act('renoTab', t, { key: k }, (page.state || '') === k ? 'primary' : '')).join(' ')}</p><div class="stack">${table(['เลขที่', 'รายการ', 'กลุ่ม / งาน', 'วงเงิน (บาท)', 'สถานะ'], list.map((d) => `<tr><td class="nowrap">${act('open', d.no, { kind: 'doc', no: d.no }, 'link')}<br><span class="mute">${thaiDate(d.createdAt)}</span></td><td>ปรับปรุง${esc(d.subject)}<br><span class="mute">${esc(buildingName(d.buildingId))}</span></td><td>${esc(d.data.group)}</td><td>${money((d.data.work && d.data.work.amount) || d.data.estimate)}</td><td>${docTag(d.kind === 'reno' && d.status === 'เสร็จสิ้น' ? 'เสร็จสิ้น' : d.status)}</td></tr>`))}</div></div>`;
};
ACTS.renoTab = (b, d) => go({ name: 'renos', state: d.key });

const lineRow = (name, v, i) => `<input name="${name}" value="${esc(v)}" maxlength="300" placeholder="ข้อ ${i + 1}" aria-label="ข้อ ${i + 1}">`;
VIEWS.renoNew = () => {
  const d = page.doc;
  const q = page.request;
  const x = d ? d.data : q ? { ...q.data, remove: [''], clause: true, repairs: [], group: q.unit, division: 'กลุ่มบริหารทั่วไป', requester: q.name } : { remove: [''], add: [''], clause: true, repairs: page.repair ? [page.repair.no] : [], group: 'งานอาคารสถานที่', division: 'กลุ่มบริหารทั่วไป', requester: db.me.name, place: page.repair ? place(page.repair) : '', problem: page.repair ? page.repair.detail : page.need ? page.need.detail : '', estimate: page.need ? page.need.budget : '' };
  const bid = d || q ? (d || q).buildingId : page.repair ? page.repair.buildingId : page.need ? page.need.buildingId : '';
  const jobs = db.repairs.filter((r) => r.kind === 'building' && r.status !== 'ยกเลิก').slice(0, 40);
  $('#view').innerHTML = `${pageHead(d ? 'แก้ร่าง ' + d.no : 'สร้างบันทึก อค.02', act('go', 'กลับ', { to: 'renos' }))}${requestNote()}<form data-form="reno">${cols('c3', `<div class="card"><h2>1 · เรื่องและสถานที่</h2>
      ${input('subject', 'ขออนุญาตดำเนินการปรับปรุง', d || q ? (d || q).subject : page.need ? page.need.place : '', 'required placeholder="เช่น พื้นกระเบื้องโรงอาหาร"')}${select('buildingId', 'อาคาร', buildingList(), bid, 'เลือก', 'required')}${input('place', 'ห้องหรือสถานที่', x.place, 'required')}
      ${input('group', 'กลุ่ม / งาน', x.group, 'required')}${input('division', 'สังกัดกลุ่มบริหาร', x.division, 'required')}${area('problem', 'พบว่า (สรุปปัญหา)', x.problem, 'required maxlength="600"')}${input('requester', 'ผู้ขออนุญาต', x.requester, 'required')}</div>`,
  `<div class="card"><h2>2 · รายละเอียดงาน</h2><p class="label">รายการรื้อถอน</p><div class="lines">${(x.remove.length ? x.remove : ['']).map((v, i) => lineRow('remove', v, i)).join('')}</div><p>${act('lineAdd', '+ เพิ่มข้อรื้อถอน', { key: 'remove' })}</p>
      <p class="label">รายการปรับปรุง / ซ่อมแซมใหม่</p><div class="lines">${x.add.map((v, i) => lineRow('add', v, i)).join('')}</div><p>${act('lineAdd', '+ เพิ่มข้อปรับปรุง', { key: 'add' })}</p>
      <label class="pick"><input type="checkbox" name="clause" value="yes"${x.clause ? ' checked' : ''}><span>ใส่เงื่อนไขผู้รับจ้าง (มอก. และช่างชำนาญ)</span></label>${input('estimate', 'ประมาณการ (บาท · ถ้ามี)', x.estimate, 'inputmode="decimal"')}</div>`,
  `<div class="card"><h2>3 · ภาพถ่ายและส่ง</h2>${photoInput(`ภาพก่อนปรับปรุง (ไม่เกิน 6 รูป)${(d || q) && (d || q).files.length ? ` · มีแล้ว ${(d || q).files.length} รูป เลือกใหม่จะแทนที่` : ''}`, 6)}
      ${jobs.length ? `<details${x.repairs.length ? ' open' : ''}><summary>อ้างอิงงานแจ้งซ่อม (ถ้ามี)</summary>${jobs.map((r) => `<label class="pick"><input type="checkbox" name="repairs" value="${esc(r.no)}"${x.repairs.includes(r.no) ? ' checked' : ''}><span><b>${esc(r.no)}</b> ${esc(place(r))}<br><span class="mute">${esc(r.detail)}</span></span></label>`).join('')}</details>` : ''}
      <div class="choice"><button value="draft">บันทึกร่าง</button><button class="primary" value="submit">ส่งเสนอ</button></div></div>`)}</form>`;
};
ACTS.lineAdd = (b, d) => { const list = b.parentNode.previousElementSibling; if (list.children.length < 15) list.insertAdjacentHTML('beforeend', lineRow(d.key, '', list.children.length)); };
FORMS.reno = (form, f, b) => busy(b, async () => {
  const all = (name) => [...form.querySelectorAll(`[name=${name}]`)].map((x) => x.value.trim()).filter(Boolean);
  const res = await call_('saveReno', { ...f, no: page.doc ? page.doc.no : '', requestId: page.request ? page.request.id : '', remove: all('remove'), add: all('add'), clause: f.clause === 'yes', repairs: [...form.querySelectorAll('[name=repairs]:checked')].map((x) => x.value), photos: await takePhotos(form), submit: b.value === 'submit' });
  await openCreated(res);
  message(b.value === 'submit' ? 'เสนอ ' + res.created + ' แล้ว พิมพ์เพื่อลงนามได้เลย' : 'บันทึกร่าง ' + res.created + ' แล้ว');
});
ACTS.editReno = () => go({ name: 'renoNew', doc: page.data.doc });
ACTS.submitDoc = (b) => busy(b, async () => docDone(await call_('submitDoc', page.no), 'เสนอแล้ว พิมพ์เพื่อลงนามได้เลย'));

/** สิ่งที่ต้องทำต่อของเอกสารแต่ละชนิด */
function nextStep(d) {
  const x = d.data;
  const card = (title, html) => `<div class="card jobcard"><h2>${title}</h2>${html}</div>`;
  const dayBox = (name, label) => input(name, label, today(), 'type="date" required');
  if (d.kind === 'reno') {
    if (d.status === 'ร่าง') return card('ยังเป็นร่าง', `<p class="mute">ตรวจแล้วกดเสนอ จึงจะพิมพ์และลงนามได้</p>${act('editReno', 'แก้ไขร่าง')} ${act('submitDoc', 'ส่งเสนอ', {}, 'primary')}`);
    const w = x.work || {};
    if (d.status === 'ลงนามครบ') return card('การดำเนินการ', formOf('workReno', `${input('contractor', 'ผู้รับจ้าง', '', 'required')}${input('amount', 'วงเงิน (บาท)', x.estimate, 'inputmode="decimal"')}${input('source', 'แหล่งเงิน', '')}${dayBox('start', 'เริ่มงาน')}`, 'บันทึกเริ่มงาน'));
    if (d.status === 'กำลังดำเนินการ') return card('ตรวจรับงาน', formOf('acceptReno', `${dayBox('date', 'วันที่ตรวจรับ')}${input('amount', 'ค่าใช้จ่ายจริง (บาท)', w.amount, 'inputmode="decimal"')}${input('note', 'หมายเหตุ', '')}${photoInput('ภาพหลังทำ (ไม่เกิน 6 รูป)', 6)}`, 'บันทึกตรวจรับ') + `<details><summary>แก้ข้อมูลผู้รับจ้าง</summary>${formOf('workReno', `${input('contractor', 'ผู้รับจ้าง', w.contractor, 'required')}${input('amount', 'วงเงิน (บาท)', w.amount, 'inputmode="decimal"')}${input('source', 'แหล่งเงิน', w.source)}${input('start', 'เริ่มงาน', w.start, 'type="date" required')}`, 'บันทึก')}</details>`);
    if (d.status === 'เสร็จสิ้น') return card('ครุภัณฑ์จากงานนี้', `<p class="mute">ถ้าได้ครุภัณฑ์ใหม่ ให้ลงทะเบียนเพื่อออกเลข</p>${db.me.editAssets ? '<button type="button" data-go="receive">รับครุภัณฑ์</button>' : ''}`);
    return '';
  }
  if (d.status === 'เสร็จสิ้น' && x.sold && !x.sold.reported) return card('ลงจ่ายและแจ้ง สตง.', `<p>แจ้งภายใน <b>${thaiDate(x.sold.due)}</b> (30 วันนับจากวันที่จำหน่าย)</p>${formOf('reportDisposal', `${dayBox('date', 'วันที่แจ้ง')}${input('reportNo', 'เลขที่หนังสือแจ้ง', '')}`, 'บันทึกว่าแจ้งแล้ว')}`);
  if (d.status !== 'ลงนามครบ') return '';
  const people = () => `<div class="wide">${peopleFields()}</div>`;
  const ways = select('way', 'วิธีจำหน่าย', db.lists.disposeWays, x.way, 'เลือก', 'required');
  if ((d.kind === 'committee' || d.kind === 'sale') && !x.orderNo) return card('บันทึกคำสั่งแต่งตั้ง', `<p class="mute">พิมพ์คำสั่งให้ผู้อำนวยการลงนาม แล้วใส่เลขและวันที่ของคำสั่ง</p>${formOf('order', `${input('orderNo', 'คำสั่งเลขที่', '', `required placeholder="เช่น 12/${db.fy}"`)}${dayBox('date', 'ลงวันที่')}`, 'บันทึกคำสั่ง')}`);
  if (d.kind === 'committee') return card('ผลสอบของกรรมการ', formOf('nextDisposal', `${area('cause', 'สาเหตุ', '', 'required maxlength="600"')}${select('liable', 'ผู้ที่ต้องรับผิด', [['no', 'ไม่มี'], ['yes', 'มี']], 'no')}${input('liableName', 'ชื่อผู้ที่ต้องรับผิด (ถ้ามี)', '')}${select('opinion', 'ความเห็น', db.lists.factOpinions, '', 'เลือก', 'required')}${input('opinionNote', 'ความเห็นอื่น (ถ้ามี)', '')}${select('way', 'วิธีจำหน่าย (เมื่อควรจำหน่าย)', db.lists.disposeWays, '', 'เลือก')}${photoInput('ภาพสภาพครุภัณฑ์ (ไม่เกิน 6 รูป)', 6)}`, 'ออก อค.07.2 รายงานผลสอบ'));
  if (d.kind === 'fact') return x.opinion === 'ควรจำหน่าย' ? card('ขั้นต่อไป', formOf('nextDisposal', '', 'ออก อค.07 ขออนุญาตจำหน่าย')) : card('ขั้นต่อไป', `<p>กรรมการไม่ได้เสนอให้จำหน่าย เมื่อจบเรื่องครุภัณฑ์จะกลับเป็น "ชำรุด" เพื่อซ่อมใช้ต่อ</p>${formOf('finishDisposal', '', 'จบเรื่อง ไม่จำหน่าย')}`);
  if (d.kind === 'dispose') return card('ตั้งกรรมการจำหน่าย', formOf('nextDisposal', `${ways}${people()}`, 'ออก อค.07.3 และร่างคำสั่ง'));
  return card('บันทึกการจำหน่าย', formOf('finishDisposal', `${ways}${dayBox('date', 'วันที่จำหน่าย')}${input('amount', 'เงินที่ได้รับ (บาท)', '', 'inputmode="decimal"')}${input('to', 'ผู้ซื้อหรือผู้รับ', '')}`, 'จำหน่ายแล้ว'));
}
const docForm = (name, action, shape) => { FORMS[name] = (form, f, b) => busy(b, async () => docDone(await call_(action, page.no, await shape(form, f)))); };
docForm('workReno', 'workReno', async (form, f) => f);
docForm('acceptReno', 'acceptReno', async (form, f) => ({ ...f, photos: await takePhotos(form) }));
docForm('order', 'saveOrder', async (form, f) => f);
docForm('finishDisposal', 'finishDisposal', async (form, f) => f);
docForm('reportDisposal', 'reportDisposal', async (form, f) => f);
FORMS.nextDisposal = (form, f, b) => busy(b, async () => openCreated(await call_('nextDisposal', page.no, { ...f, people: takePeople(form), photos: form.elements.photos ? await takePhotos(form) : [] })));

// ---------- ตรวจสภาพอาคาร ----------

VIEWS.inspect = () => load((file) => {
  const b = building(page.id);
  const last = file.inspections;
  $('#view').innerHTML = `${pageHead('ตรวจสภาพ ' + b.name, `<button data-building="${esc(b.id)}">กลับไปทะเบียนอาคาร</button>`)}${cols('c2', file.canInspect ? `<form data-form="inspect">${cols('half', ...[0, 6].map((from) => `<div class="card"><h2>${esc(db.lists.inspect[from].group)}</h2>${db.lists.inspect.slice(from, from ? 11 : 6).map((x, k) => `<div class="checkrow"><b>${esc(x.name)}</b>${seg('r' + (from + k), ['ปกติ', 'ควรซ่อม', 'อันตราย'], '')}<input name="n${from + k}" class="why" maxlength="200" placeholder="จุดที่พบและรายละเอียด (จำเป็นเมื่อไม่ปกติ)" aria-label="รายละเอียด ${esc(x.name)}"></div>`).join('')}</div>`))}
      <div class="card"><h2>สรุปผลตรวจ</h2><p>${act('allFine', 'ที่เหลือปกติทั้งหมด')}</p><div class="fields">${select('term', 'ภาคเรียนที่', ['1', '2'], file.term.term)}${input('year', 'ปีการศึกษา', file.term.year, 'required')}${input('date', 'วันที่ตรวจ', today(), 'type="date" required')}${input('detail', 'สรุปเพิ่มเติม (ถ้ามี)', '')}</div>${photoInput('ภาพถ่ายจุดที่พบ (ไม่เกิน 6 รูป)', 6)}<button class="primary">บันทึกผลตรวจ</button><p class="mute">พบจุดอันตราย ระบบส่งอีเมลถึงหัวหน้างานอาคารสถานที่และผู้บริหารทันที</p></div></form>` : '<div class="card"><p class="mute">บันทึกได้เฉพาะเจ้าหน้าที่อาคารสถานที่หรือผู้รับผิดชอบอาคารนี้</p></div>',
  `<div class="card"><h2>ผลตรวจที่ผ่านมา</h2>${last.map((i) => inspectionItem(i, file.canInspect)).join('') || '<p class="mute">ยังไม่เคยตรวจ</p>'}</div>`)}`;
  page.file = file;
}, 'getBuildingFile', page.id);
const inspectionItem = (i, can) => {
  const bad = i.results.filter((x) => x.result !== 'ปกติ');
  return `<div class="item"><div class="row"><b>ภาคเรียน ${esc(i.term)}/${esc(i.year)}</b><span class="mute">${thaiDate(i.date)}</span></div>${bad.map((x) => `<div><span class="tag ${x.result === 'อันตราย' ? 'bad' : 'wait'}">${x.result}</span> ${esc(x.name)}: ${esc(x.note)}</div>`).join('') || '<div>ปกติทุกรายการ</div>'}
    <p>${act('printInspect', 'พิมพ์แบบตรวจ', { id: i.id })} ${i.repairNo ? `<button type="button" class="link" data-repair="${esc(i.repairNo)}">${esc(i.repairNo)}</button>` : can && bad.length ? act('inspectRepair', 'สร้าง อค.04.2 จากจุดที่พบ', { id: i.id }, 'primary') : ''}</p></div>`;
};
ACTS.allFine = () => document.querySelectorAll('.checkrow .seg').forEach((s) => { if (!s.querySelector('input:checked')) s.querySelector('input[value="ปกติ"]').checked = true; });
FORMS.inspect = (form, f, b) => busy(b, async () => { await call_('saveInspection', { buildingId: page.id, term: f.term, year: f.year, date: f.date, detail: f.detail, results: db.lists.inspect.map((x, i) => ({ result: f['r' + i] || '', note: f['n' + i] })), photos: await takePhotos(form) }); go({ name: 'inspect', id: page.id }); message('บันทึกผลตรวจแล้ว'); });
ACTS.printInspect = (b, d) => openPrint('บันทึกผลการตรวจสภาพอาคาร', inspectionSheet(building(page.id), page.file.inspections.find((i) => i.id === d.id)));
ACTS.inspectRepair = (b, d) => armed(b) && busy(b, async () => { const res = await call_('repairFromInspection', d.id); db = res; go({ name: 'repair', data: await call_('getRepair', res.created) }); message('ออก ' + res.created + ' แล้ว'); });

// ---------- รายงานทะเบียนอาคาร ----------

VIEWS.buildReport = () => {
  page.id = page.id || (db.buildings[0] || {}).id;
  if (!page.id) return go({ name: 'buildings' });
  load((file) => {
    page.file = file;
    const b = building(page.id);
    const fys = [...new Set(file.events.map((e) => e.fy).filter(Boolean))].sort().reverse();
    const rooms = [...new Set(file.assets.map((a) => a.room))].filter(Boolean);
    const item = (key, title, text, extra = '') => `<div class="item row"><div><b>${title}</b><br><span class="mute">${text}</span></div><div class="row">${extra}${act('buildPrint', 'พิมพ์', { key }, 'primary')}</div></div>`;
    $('#view').innerHTML = `${pageHead('รายงานทะเบียนอาคาร', `<button data-building="${esc(b.id)}">กลับไปทะเบียนอาคาร</button>`)}${cols('c2', `<div class="card"><p>${db.buildings.map((x) => act('buildPick', x.name, { id: x.id }, x.id === b.id ? 'primary' : '')).join(' ')}</p>
      ${item('card', 'ทะเบียนอาคาร (รายหลัง)', 'ข้อมูล แบบ โครงสร้าง ระบบ มูลค่า และรูปอาคาร')}
      ${item('history', 'ประวัติซ่อม บำรุง ปรับปรุง ต่อเติม', `จาก อค.02 05 06 07 รวม ${file.events.length} รายการ`, select('fy', 'ปีงบ', fys, '', 'ทุกปี'))}
      ${item('assets', 'ครุภัณฑ์ในอาคาร', `${file.assets.length} รายการ`, select('room', 'ห้อง', rooms, '', 'ทุกห้อง'))}
      ${file.inspections.length ? item('inspect', 'ผลตรวจสภาพอาคาร', 'ครั้งล่าสุด ' + thaiDate(file.inspections[0].date)) : '<div class="item"><b>ผลตรวจสภาพอาคาร</b><br><span class="mute">ยังไม่เคยตรวจ</span></div>'}
      ${canDocs() ? item('summary', 'สรุปอาคารทั้งโรงเรียน', 'ประจำปีงบประมาณ', input('sumFy', 'ปีงบ', db.fy, 'inputmode="numeric"')) : ''}
      <div class="item row"><div><b>ข้อมูลสำหรับกรอก OBEC Asset / ทร.04</b><br><span class="mute">ทุกอาคาร ไฟล์ CSV เจ้าหน้าที่นำไปกรอกในระบบต้นทาง</span></div>${act('obecCsv', 'ดาวน์โหลด')}</div></div>`,
    `<div class="card"><h2>รูปอาคาร</h2><div class="sides">${file.sides.map((s) => `<figure>${file.photos[s] ? photoTag('building', b.id, file.photos[s], s) : '<span class="nopic">ยังไม่มีรูป</span>'}<figcaption>${s}</figcaption></figure>`).join('')}</div>${db.me.editBuildings ? formOf('buildPhoto', `${select('side', 'ด้าน', file.sides, '')}<label>รูป<input name="photos" type="file" accept="image/*" required data-max="1"></label>`, 'บันทึกรูป') : ''}</div>`)}`;
    hydrate();
  }, 'getBuildingFile', page.id);
};
ACTS.buildPick = (b, d) => go({ name: 'buildReport', id: d.id });
ACTS.buildPrint = (b, d) => {
  const { file } = page;
  const x = building(page.id);
  const val = (n) => { const box = b.closest('.item').querySelector(`[name=${n}]`); return box ? box.value.trim() : ''; };
  if (d.key === 'card') return openPrint('ทะเบียนอาคาร', buildingSheet(x, file));
  if (d.key === 'history') return openPrint('ประวัติอาคาร', buildHistorySheet(x, file.events.filter((e) => !val('fy') || e.fy === val('fy'))));
  if (d.key === 'assets') return openPrint('ครุภัณฑ์ในอาคาร', buildAssetsSheets(x, file.assets, val('room')));
  if (d.key === 'inspect') return openPrint('ผลตรวจสภาพอาคาร', inspectionSheet(x, file.inspections[0]));
  busy(b, async () => openPrint('สรุปอาคารทั้งโรงเรียน', buildSummarySheet(await call_('getBuildingSummary', val('sumFy')))));
};
ACTS.obecCsv = () => saveCsv('ข้อมูลอาคาร', [['รหัส', 'อาคาร', 'ประเภท', 'แบบรูปรายการ', 'จำนวนชั้น', 'จำนวนห้อง', 'พื้นที่ (ตร.ม.)', 'กว้าง', 'ยาว', 'ปีที่สร้างเสร็จ', 'อายุ (ปี)', 'สภาพตามอายุ', 'ปีงบที่ได้รับ', 'งบก่อสร้าง', 'แหล่งเงิน', 'การใช้ประโยชน์', 'ทะเบียนราชพัสดุ', ...STRUCTURE, ...SYSTEMS],
  ...db.buildings.map((b) => [b.id, b.name, b.type, b.plan, b.floors, roomsOf(b.id).length, b.area, b.width, b.length, b.built, buildAge(b.built || b.fy), ageState(b.built || b.fy), b.fy, b.budget, b.source, b.use, b.treasuryNo, ...STRUCTURE.map((k) => json(b.structure)[k]), ...SYSTEMS.map((k) => json(b.systems)[k])])]);
FORMS.buildPhoto = (form, f, b) => busy(b, async () => { const [photo] = await takePhotos(form); await call_('saveBuildingPhoto', page.id, f.side, photo); go({ name: 'buildReport', id: page.id }); message('บันทึกรูปแล้ว'); });

// ---------- คำของบประมาณ ----------

VIEWS.needs = () => load((res) => { page.data = res; needView(); }, 'getNeeds');
function needView() {
  const { worn, needs, uses, canEdit } = page.data;
  const w = page.pick || {};
  $('#view').innerHTML = `${pageHead('คำของบประมาณและผลการปรับปรุง', act('go', 'กลับ', { to: 'renos' }))}${cols('c3', `<div class="card"><h2>รายการสภาพทรุดโทรม</h2>${worn.map((x, i) => `<div class="item"><div class="row"><b>${esc(x.place)} · ${esc(buildingName(x.buildingId))}</b><span class="tag ${x.result === 'อันตราย' ? 'bad' : 'wait'}">${esc(x.result)}</span></div><div>${esc(x.note)}</div><div class="mute">${esc(x.source)}</div>${canEdit ? act('needPick', 'บันทึกคำขอ', { i }) : ''}</div>`).join('') || '<p class="mute">ไม่มีรายการจากผลตรวจล่าสุด</p>'}</div>`,
  canEdit ? `<div class="card"><h2>บันทึกความต้องการงบประมาณ</h2>${formOf('need', `${select('buildingId', 'อาคาร', buildingList(), w.buildingId, 'เลือก', 'required')}${input('place', 'รายการ', w.place, 'required')}${select('use', 'ใช้สำหรับ', uses, uses[0])}${input('budget', 'ประมาณการงบประมาณ (บาท)', '', 'required inputmode="decimal"')}<input type="hidden" name="source" value="${esc(w.source)}">${area('detail', 'รายละเอียดงาน', w.note, 'maxlength="600"')}${photoInput('รูปก่อนปรับปรุง (ไม่เกิน 3 รูป)', 3)}`, 'บันทึก')}</div>` : '',
  `<div class="card"><h2>คำขอที่บันทึกแล้ว</h2>${needs.map((n) => `<div class="item"><div class="row"><b>${esc(n.place)} · ${esc(buildingName(n.buildingId))}</b><span>${money(n.budget)} บาท</span></div><div>${esc(n.use)}${n.detail ? ' · ' + esc(n.detail) : ''}</div>${n.improved ? `<div><span class="tag">ปรับปรุงแล้ว</span> ${esc(n.improved)}${n.stars ? ' · ' + '★'.repeat(n.stars) : ''}</div>` : ''}
      <div class="photos small">${[...n.files, ...n.afterFiles].map((id) => photoTag('need', n.id, id)).join('')}</div>${canEdit ? `<details><summary>${n.improved ? 'แก้' : 'บันทึก'}ผลการปรับปรุง</summary>${formOf('improve', `${area('improved', 'รายละเอียดการปรับปรุง', n.improved, 'required maxlength="600"')}${select('stars', 'ประเมินตนเอง (เฉพาะห้องน้ำ)', ['1', '2', '3', '4', '5'], n.stars, 'ไม่ระบุ')}${photoInput('รูปหลังปรับปรุง (ไม่เกิน 3 รูป)', 3)}`, 'บันทึกผล', { id: n.id })}</details>${act('needReno', 'สร้าง อค.02 จากคำขอนี้', { id: n.id }, 'link')}` : ''}</div>`).join('') || '<p class="mute">ยังไม่มี</p>'}${needs.length ? act('needCsv', 'ดาวน์โหลด CSV') : ''}</div>`)}`;
  hydrate();
}
ACTS.needPick = (b, d) => { page.pick = page.data.worn[d.i]; needView(); };
ACTS.needReno = (b, d) => go({ name: 'renoNew', need: page.data.needs.find((n) => n.id === d.id) });
ACTS.needCsv = () => saveCsv('คำของบประมาณ', [['อาคาร', 'รายการ', 'ใช้สำหรับ', 'ประมาณการ (บาท)', 'รายละเอียด', 'ที่มา', 'ผลการปรับปรุง', 'ดาว'], ...page.data.needs.map((n) => [buildingName(n.buildingId), n.place, n.use, n.budget, n.detail, n.source, n.improved, n.stars])]);
FORMS.need = (form, f, b) => busy(b, async () => { page.data = await call_('saveNeed', { ...f, photos: await takePhotos(form) }); page.pick = null; needView(); message('บันทึกคำขอแล้ว'); });
FORMS.improve = (form, f, b) => busy(b, async () => { page.data = await call_('saveImprovement', form.dataset.id, { ...f, photos: await takePhotos(form) }); needView(); message('บันทึกผลแล้ว'); });
