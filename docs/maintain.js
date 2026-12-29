// หน้าเจ้าหน้าที่: แผนบำรุงรักษา แบบบันทึก อค.06.1 / อค.06.2 รายงาน อค.06 และรายการตรวจ
const SUMMARY = { ac: ['เครื่องอยู่ในสภาพปกติ', 'เครื่องสามารถใช้งานได้และมีอุปกรณ์ที่ต้องแก้ไข', 'เครื่องไม่สามารถใช้งานได้ ปิดชั่วคราว'], general: ['ใช้งานได้ตามปกติ', 'ใช้งานได้ มีจุดที่ต้องแก้ไข', 'ใช้งานไม่ได้'] };
const CHECK_OPTIONS = { ok: ['ปกติ', 'ผิดปกติ'], change: ['ปกติ', 'ผิดปกติ', 'เปลี่ยน'], clean: ['เป่าฝุ่น', 'ดูดฝุ่น', 'ล้างทำความสะอาด', 'อื่นๆ'] };
const MODES = [['ok', 'ปกติ / ผิดปกติ'], ['change', 'ปกติ / ผิดปกติ / เปลี่ยน'], ['clean', 'เป่าฝุ่น / ดูดฝุ่น / ล้าง / อื่นๆ'], ['number', 'กรอกตัวเลข']];
const PLAN_STATE = { late: ['เกินรอบ', 'bad'], none: ['ยังไม่เคยบันทึก', 'bad'], soon: ['ใกล้ครบ', 'wait'], ok: ['อยู่ในรอบ', ''] };
const summaryTag = (c) => `<span class="tag ${['', 'wait', 'bad'][c.summary]}">${['ปกติ', 'ต้องแก้ไข', 'ใช้งานไม่ได้'][c.summary]}</span>`;
const typeOf = (code) => db.types.find((t) => t.code === code) || { code, name: code, unit: 'รายการ' };
const planTypes = () => db.templates.filter((t) => !t.key.startsWith('asset:')).map((t) => typeOf(t.key));
const canRound = () => db.me.editAssets || db.me.editBuildings;

VIEWS.plan = () => {
  const types = planTypes();
  if (!types.length) { $('#view').innerHTML = pageHead('แผนบำรุงรักษา', db.me.editAssets ? act('go', 'ตั้งรายการตรวจ', { to: 'template' }, 'primary') : '') + '<div class="card"><p class="mute">ยังไม่มีชนิดครุภัณฑ์ที่ตั้งรายการตรวจไว้</p></div>'; return; }
  page.type = page.type || types[0].code;
  load((list) => { page.list = list; planView(types); }, 'getPlan', page.type);
};
function planView(types = planTypes()) {
  const { list, state } = page;
  const n = (s) => list.filter((x) => x.state === s).length;
  const shown = list.filter((x) => !state || x.state === state).sort((a, b) => 'late none soon ok'.indexOf(a.state) - 'late none soon ok'.indexOf(b.state) || a.due.localeCompare(b.due));
  const t = db.templates.find((x) => x.key === page.type);
  $('#view').innerHTML = `${pageHead('แผนบำรุงรักษา', (db.me.editAssets ? act('go', 'ตั้งรายการตรวจ', { to: 'template' }) + ' ' + act('go', 'ออกรายงาน อค.06', { to: 'maintReport' }, 'primary') : ''), `รอบทุก ${t.months} เดือน`)}
    <p>${types.map((x) => act('planType', x.name, { key: x.code }, x.code === page.type ? 'primary' : '')).join(' ')}</p>
    ${tiles([[list.length, 'อยู่ในแผน', state ? '' : 'on', ['planState', '']], [n('late'), 'เกินรอบ', state === 'late' ? 'on warn' : 'warn', ['planState', 'late']], [n('none'), 'ยังไม่เคยบันทึก', state === 'none' ? 'on' : '', ['planState', 'none']], [n('soon'), 'ครบใน 30 วัน', state === 'soon' ? 'on' : '', ['planState', 'soon']], [n('ok'), 'อยู่ในรอบ', state === 'ok' ? 'on' : '', ['planState', 'ok']]])}
    <form data-form="assign">${canRound() ? `<div class="card"><h2>มอบหมายที่เลือก</h2><div class="fields">${orNew('assignee', 'ช่าง', db.techs, '', 'ช่าง', 'เลือก', 'required')}${input('date', 'นัดวันที่', '', 'type="date"')}</div><button class="primary">มอบหมาย</button> <label class="inline"><input type="checkbox" data-all>เลือกทั้งหมดที่แสดง</label></div>` : ''}
    <div class="card"><div class="stack">${table([canRound() ? 'เลือก' : '', 'ครุภัณฑ์', 'ห้อง', 'ครั้งล่าสุด / ครบรอบ', 'สถานะ', ''], shown.map((x) => `<tr><td>${canRound() ? `<input type="checkbox" name="ids" value="${esc(x.id)}" aria-label="เลือก ${esc(x.code)}">` : ''}</td><td><button type="button" class="link" data-asset="${esc(x.id)}">${esc(x.code)}</button><br><span class="mute">${esc([x.machineNo, x.name].filter(Boolean).join(' · '))}</span></td><td>${esc(buildingName(x.buildingId))} ${esc(x.room)}</td><td>${x.last ? thaiDate(x.last) : '-'}${x.due ? `<br><span class="mute">ครบ ${thaiDate(x.due)}</span>` : ''}</td>
      <td><span class="tag ${PLAN_STATE[x.state][1]}">${PLAN_STATE[x.state][0]}</span>${x.assignee ? `<br><span class="mute">${esc(x.assignee)}${x.date ? ' ' + shortDate(x.date) : ''}</span>` : ''}</td><td>${canRound() || isTech() ? act('check', 'บันทึก', { id: x.id }, 'link') : ''}</td></tr>`))}</div></div></form>`;
}
ACTS.planType = (b, d) => go({ name: 'plan', type: d.key });
ACTS.planState = (b, d) => { page.state = d.key; planView(); };
document.addEventListener('change', (e) => { if (e.target.matches('[data-all]')) e.target.form.querySelectorAll('[name=ids]').forEach((x) => { x.checked = e.target.checked; }); });
FORMS.assign = (form, f, b) => {
  const ids = [...form.querySelectorAll('[name=ids]:checked')].map((x) => x.value);
  if (!ids.length) return message('เลือกครุภัณฑ์ในตารางก่อน', true);
  busy(b, async () => { page.list = await call_('assignPlan', { typeCode: page.type, ids, assignee: f.assignee, date: f.date }); await reload(); planView(); message('มอบหมายแล้ว ' + ids.length + ' รายการ'); });
};

/** งานบำรุงที่มอบหมายไว้ แสดงในหน้าแรกของช่าง */
const roundTiles = () => (db.rounds || []).map((r) => `<button class="card jobtile" data-act="check" data-id="${esc(r.id)}"><b>${esc(buildingName(r.buildingId))} ห้อง ${esc(r.room)}</b><span>${esc(r.name)}</span><span class="step">บำรุงรักษาตามรอบ</span><span class="mute">${esc(r.code)}${r.date ? ' · นัด ' + thaiDate(r.date) : ''}</span></button>`).join('');

// ---------- แบบบันทึก ----------

/** คิวต่อเนื่อง: เครื่องที่มอบหมายไว้ในชุดเดียวกัน */
ACTS.check = (b, d) => busy(b, async () => {
  const queue = db.rounds.map((r) => r.id);
  const list = queue.includes(d.id) ? queue : [d.id];
  go({ name: 'check', data: await call_('getCheckForm', d.id), queue: list, at: list.indexOf(d.id), back: page.name === 'check' ? page.back : page });
});
VIEWS.check = () => {
  const { asset: a, template: t, before } = page.data;
  const ac = t.form === 'ac';
  const many = page.queue.length > 1;
  const rows = t.items.map((x, i) => `${x.group ? `<h3>${esc(x.group)}</h3>` : ''}<div class="checkrow" data-check="${i}" data-mode="${x.mode}"><b>${esc(x.name)}</b>${x.mode === 'number' ? `<input name="v${i}" inputmode="decimal" required aria-label="${esc(x.name)}" placeholder="${esc(x.unit)}">` : seg('v' + i, CHECK_OPTIONS[x.mode], x.mode === 'clean' ? [] : '', x.mode === 'clean')}<input name="n${i}" class="why" placeholder="สาเหตุหรือหมายเหตุ" aria-label="หมายเหตุ ${esc(x.name)}" maxlength="150"></div>`);
  $('#view').innerHTML = `${pageHead(`${ac ? 'ล้าง' : 'บำรุงรักษา'}${typeOf(a.typeCode).name}${many ? ` · เครื่องที่ ${page.at + 1} จาก ${page.queue.length}` : ''}`, '<button data-act="back">กลับ</button>', `${a.code} · ${buildingName(a.buildingId)} ห้อง ${a.room}${a.machineNo ? ' · ' + a.machineNo : ''} · รอบทุก ${t.months} เดือน`)}
    <form data-form="check">${cols('c2', `<div class="card"><p>${act('allGood', 'ปกติทั้งหมด (แล้วแก้เฉพาะข้อที่พบ)', {}, 'primary')}</p>${rows.join('')}</div>`, `<div class="card"><h2>สรุปผลการทำงาน</h2><div class="stacked">${seg('summary', SUMMARY[t.form].map((s, i) => [String(i), s]), '')}</div>
      ${ac ? `<div class="fields">${input('model', 'รุ่นคอมเพรสเซอร์', '')}${input('volt', 'แรงดัน (V)', '', 'inputmode="decimal"')}${input('amp', 'กระแส (A)', '', 'inputmode="decimal"')}</div>` : ''}
      ${input('result', 'ผลการทำงาน', 'เสร็จสมบูรณ์')}${input('note', 'หมายเหตุ (ถ้ามี)', '')}${input('doneBy', 'ช่างหรือบริษัทผู้ดำเนินการ', isTech() ? db.me.name : page.doneBy || '', 'required list="doers"')}<datalist id="doers">${db.techs.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>${input('date', 'วันที่ดำเนินการ', page.date || today(), 'type="date" required')}${input('cost', 'ค่าใช้จ่าย (บาท)', '', 'inputmode="decimal"')}
      ${photoInput(ac ? 'ภาพหลักฐาน (ต้องมี ไม่เกิน 3 รูป)' : 'ภาพหลักฐาน (ไม่เกิน 3 รูป)', 3, ac)}<button class="primary">${many && page.at < page.queue.length - 1 ? 'บันทึกและไปเครื่องถัดไป' : 'บันทึก'}</button></div>
      <div class="card"><h2>ครั้งก่อน</h2>${table(['วันที่', 'ผล', ''], before.map((c) => `<tr><td>${thaiDate(c.date)}<br><span class="mute">${esc(c.doneBy)}</span></td><td>${summaryTag(c)}</td><td>${c.docNo ? esc(c.docNo) : act('dropCheck', 'ลบ', { id: c.id }, 'link danger')}</td></tr>`))}</div>`)}</form>`;
};
ACTS.allGood = () => {
  document.querySelectorAll('[data-check]').forEach((row) => { const want = row.dataset.mode === 'clean' ? 'ล้างทำความสะอาด' : 'ปกติ'; row.querySelectorAll('.seg input').forEach((x) => { x.checked = x.value === want; }); });
  document.querySelector('[name=summary][value="0"]').checked = true;
};
ACTS.dropCheck = (b, d) => armed(b) && busy(b, async () => { await call_('removeCheck', d.id); page.data = await call_('getCheckForm', page.data.asset.id); go(page); });
FORMS.check = (form, f, b) => busy(b, async () => {
  const items = [...form.querySelectorAll('[data-check]')].map((row) => {
    const i = row.dataset.check;
    const picked = [...row.querySelectorAll('.seg input:checked')].map((x) => x.value);
    return { value: row.dataset.mode === 'clean' ? picked : row.dataset.mode === 'number' ? f['v' + i] : picked[0], note: f['n' + i] };
  });
  await call_('saveCheck', { assetId: page.data.asset.id, date: f.date, items, summary: f.summary ?? '', result: f.result, note: f.note, doneBy: f.doneBy, cost: f.cost, model: f.model, volt: f.volt, amp: f.amp, photos: await takePhotos(form) });
  await reload();
  const next = page.queue[page.at + 1];
  if (next) go({ ...page, at: page.at + 1, data: await call_('getCheckForm', next), doneBy: f.doneBy, date: f.date }); else go(page.back.name === 'plan' ? { name: 'plan', type: page.data.asset.typeCode } : { name: 'home' });
  message('บันทึกแล้ว');
});

// ---------- รายงาน อค.06 ----------

VIEWS.maintReport = () => {
  const types = planTypes();
  if (!types.length) return go({ name: 'plan' });
  page.type = page.type || types[0].code;
  load((list) => { page.list = list; reportPick(types); }, 'getChecks', { typeCode: page.type, pending: true });
};
function reportPick(types = planTypes()) {
  const f = page.filter || {};
  const list = page.list.filter((c) => (!f.from || c.date >= f.from) && (!f.to || c.date <= f.to) && (!f.doneBy || c.doneBy === f.doneBy));
  const unit = typeOf(page.type).unit;
  const day = list.length ? list[0].date : today();
  const [y, m] = day.split('-').map(Number);
  $('#view').innerHTML = `${pageHead('รายงานผลการบำรุงรักษา อค.06', act('go', 'กลับไปแผน', { to: 'plan' }))}<p>${types.map((x) => act('reportType', x.name, { key: x.code }, x.code === page.type ? 'primary' : '')).join(' ')}</p>
    ${cols('c2', `<div class="card"><h2>เลือกชุดที่จะรายงาน</h2><form data-form="reportFind"><div class="fields">${input('from', 'ตั้งแต่วันที่', f.from, 'type="date"')}${input('to', 'ถึงวันที่', f.to, 'type="date"')}${select('doneBy', 'ช่างหรือบริษัท', [...new Set(page.list.map((c) => c.doneBy))], f.doneBy, 'ทั้งหมด')}</div><button>แสดง</button></form>
      <div class="stack" id="picks">${table(['เลือก', 'เลขครุภัณฑ์', 'ห้อง', 'วันที่ / ผู้ดำเนินการ', 'ผล'], list.map((c) => `<tr><td><input type="checkbox" value="${esc(c.id)}" data-sum="${c.summary}" checked aria-label="เลือก ${esc(c.code)}"></td><td>${esc(c.code)}<br><span class="mute">${esc(c.machineNo)}</span></td><td>${esc(c.room)}</td><td>${thaiDate(c.date)}<br><span class="mute">${esc(c.doneBy)}</span></td><td>${summaryTag(c)}</td></tr>`))}</div></div>`,
    `<div class="card"><h2>สรุปชุดที่เลือก</h2><div id="sums" data-unit="${esc(unit)}"></div>${list.length ? formOf('maintDoc', `${input('subject', 'เรื่อง', 'รายงานผลการบำรุงรักษา' + typeOf(page.type).name, 'required')}${select('term', 'ภาคเรียนที่', ['1', '2'], m >= 5 && m <= 10 ? '1' : '2')}${input('year', 'ปีการศึกษา', y + (m >= 5 ? 543 : 542), 'required inputmode="numeric"')}`, 'สร้างบันทึก อค.06') : '<p class="mute">ไม่มีบันทึกที่รอออกรายงาน</p>'}</div>
     <div class="card"><h2>รายงานที่ออกแล้ว</h2>${table(['เลขที่', 'สถานะ'], db.docs.filter((d) => d.kind === 'maint').slice(0, 20).map((d) => `<tr><td>${openTo(d.no)}<br><span class="mute">${esc(d.subject)}</span></td><td>${docTag(d.status)}</td></tr>`))}</div>`)}`;
  sumPicks();
}
function sumPicks() {
  const box = $('#sums');
  if (!box) return;
  const on = [...document.querySelectorAll('#picks input:checked')].map((x) => x.dataset.sum);
  box.innerHTML = factTable([['จำนวน', on.length + ' ' + box.dataset.unit], ['สภาพปกติ', String(on.filter((x) => x === '0').length)], ['มีอุปกรณ์ต้องแก้ไข', String(on.filter((x) => x === '1').length)], ['ใช้งานไม่ได้', String(on.filter((x) => x === '2').length)]]);
}
document.addEventListener('change', (e) => { if (e.target.matches('#picks input')) sumPicks(); });
ACTS.reportType = (b, d) => go({ name: 'maintReport', type: d.key });
FORMS.reportFind = (form, f) => { page.filter = f; reportPick(); };
FORMS.maintDoc = (form, f, b) => busy(b, async () => openCreated(await call_('createMaintDoc', { ids: [...document.querySelectorAll('#picks input:checked')].map((x) => x.value), subject: f.subject, term: f.term, year: f.year })));

// ---------- ตั้งรายการตรวจ ----------

const PRESETS = { เครื่องกรองน้ำ: ['ไส้กรอง', 'สารกรอง / เรซิน', 'ก๊อกและท่อน้ำ', 'ปั๊มและระบบไฟ', 'ความสะอาดตัวเครื่อง'], ถังดับเพลิง: ['แรงดันในถัง (เข็มอยู่ช่องเขียว)', 'สายฉีดและหัวฉีด', 'สลักและซีล', 'ตัวถังไม่บุบหรือเป็นสนิม', 'จุดติดตั้งไม่มีสิ่งกีดขวาง'] };
const templateRow = (x) => `<div class="tplrow"><input name="name" value="${esc(x.name)}" placeholder="รายการตรวจ" aria-label="รายการตรวจ" required maxlength="150"><select name="mode" aria-label="วิธีบันทึกผล">${options(MODES, x.mode || 'change')}</select><input name="unit" value="${esc(x.unit)}" placeholder="หน่วย" aria-label="หน่วย"><input type="hidden" name="group" value="${esc(x.group)}"><span><button type="button" data-act="rowUp" aria-label="เลื่อนขึ้น">↑</button> <button type="button" data-act="rowDown" aria-label="เลื่อนลง">↓</button> <button type="button" class="danger" data-act="rowDrop">ลบ</button></span></div>`;
VIEWS.template = () => {
  const own = page.asset;
  const keys = planTypes().map((t) => t.code);
  page.key = page.key || (own ? 'asset:' + own.id : keys[0] || '');
  const base = own ? own.typeCode : page.key;
  const t = db.templates.find((x) => x.key === page.key) || db.templates.find((x) => x.key === base) || { months: '6', items: (PRESETS[Object.keys(PRESETS).find((k) => typeOf(base).name.includes(k))] || ['']).map((name) => ({ name, mode: 'change' })) };
  const special = db.templates.filter((x) => x.key.startsWith('asset:')).length;
  $('#view').innerHTML = `${pageHead('ตั้งรายการตรวจ', act('go', 'กลับไปแผน', { to: 'plan' }))}${cols('c2', `<div class="card"><h2>รายการตรวจ: ${esc(own ? own.code : page.key ? typeOf(page.key).name : 'เลือกชนิดก่อน')}</h2>${page.key ? `<form data-form="template" data-key="${esc(page.key)}"><div id="tpl">${t.items.map(templateRow).join('')}</div><p>${act('rowAdd', '+ เพิ่มรายการ')}</p>
      ${input('months', 'รอบบำรุงรักษา (เดือน)', t.months, 'required inputmode="numeric"')}<button class="primary">บันทึก</button> ${db.templates.some((x) => x.key === page.key) ? act('dropTemplate', 'ลบรายการที่ตั้งไว้', { key: page.key }, 'link danger') : ''}</form><p class="mute">แก้แล้วมีผลกับการตรวจครั้งต่อไป บันทึกเก่ายังแสดงรายการเดิมตามวันที่ตรวจ</p>` : ''}</div>`,
  `<div class="card"><h2>ชนิดครุภัณฑ์</h2><div class="menu">${planTypes().map((x) => act('tplType', x.name, { key: x.code }, x.code === page.key ? 'primary' : '')).join('')}</div>
    <form data-form="tplAdd"><label>เพิ่มชนิดเข้าแผน<select name="key" required>${options(db.types.filter((x) => !keys.includes(x.code)).map((x) => [x.code, x.code + ' ' + x.name]), '', 'เลือกชนิด')}</select></label><button>ตั้งรายการ</button></form><p class="mute">ตัวที่ตั้งรายการเฉพาะ ${special} ตัว ตั้งได้จากหน้าครุภัณฑ์ของตัวนั้น</p></div>`)}`;
};
ACTS.tplType = (b, d) => go({ name: 'template', key: d.key });
ACTS.tplAsset = () => go({ name: 'template', asset: page.data.asset });
ACTS.rowAdd = () => $('#tpl').insertAdjacentHTML('beforeend', templateRow({}));
ACTS.rowDrop = (b) => b.closest('.tplrow').remove();
ACTS.rowUp = (b) => { const r = b.closest('.tplrow'); if (r.previousElementSibling) r.previousElementSibling.before(r); };
ACTS.rowDown = (b) => { const r = b.closest('.tplrow'); if (r.nextElementSibling) r.nextElementSibling.after(r); };
ACTS.dropTemplate = (b, d) => armed(b) && busy(b, async () => { db = await call_('removeTemplate', d.key); go({ name: 'plan' }); message('ลบแล้ว'); });
FORMS.tplAdd = (form, f) => go({ name: 'template', key: f.key });
FORMS.template = (form, f, b) => busy(b, async () => {
  const items = [...form.querySelectorAll('.tplrow')].map((r) => Object.fromEntries([...r.querySelectorAll('input, select')].map((x) => [x.name, x.value.trim()])));
  db = await call_('saveTemplate', { key: form.dataset.key, months: f.months, items });
  go({ name: 'plan', type: form.dataset.key.startsWith('asset:') ? page.asset.typeCode : form.dataset.key });
  message('บันทึกรายการตรวจแล้ว');
});
