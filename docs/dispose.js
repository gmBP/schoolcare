// หน้าเจ้าหน้าที่: จำหน่าย อค.07 เปลี่ยนตัวใหม่ เคลื่อนย้าย และตรวจพัสดุประจำปี
const peopleFields = () => `<p class="label">คณะกรรมการ (อย่างน้อย 3 คน)</p><div class="people-edit">${[0, 1, 2].map(personRow).join('')}</div>${act('personAdd', '+ เพิ่มกรรมการ')}`;
const personRow = (i) => `<div class="person" data-person><b>${PEOPLE_ROLE(i).replace('คณะ', '')}</b><input name="pname" placeholder="ชื่อ-สกุล" aria-label="ชื่อกรรมการคนที่ ${i + 1}" maxlength="100" list="staffNames"><input name="ptitle" placeholder="ตำแหน่ง" aria-label="ตำแหน่งกรรมการคนที่ ${i + 1}" maxlength="100"></div>`;
ACTS.personAdd = (b) => { const list = b.previousElementSibling; if (list.children.length < 7) list.insertAdjacentHTML('beforeend', personRow(list.children.length)); };
const takePeople = (form) => [...form.querySelectorAll('[data-person]')].map((r) => ({ name: r.querySelector('[name=pname]').value.trim(), title: r.querySelector('[name=ptitle]').value.trim() }));

VIEWS.dispose = () => load((res) => { page.data = res; disposeView(); }, 'getDisposal');
function disposeView() {
  const q = page.request;
  const { docs } = page.data;
  // มาจากเรื่องที่ยื่น แสดงเฉพาะรายการที่ขอ
  const candidates = q ? q.data.items.map((a) => ({ ...a, buildingId: q.buildingId, room: q.room, why: 'ขอโดย ' + q.unit })) : page.data.candidates;
  const total = q ? candidates.length : page.data.total;
  const running = docs.filter((d) => !['เสร็จสิ้น', 'ยกเลิก', 'ไม่อนุมัติ'].includes(d.status) || (d.data.sold && !d.data.sold.reported));
  const can = db.me.editAssets;
  $('#view').innerHTML = `${pageHead('จำหน่ายครุภัณฑ์', act('disposeReg', 'พิมพ์ทะเบียนจำหน่าย'))}${requestNote()}
    <form data-form="dispose">${cols(can ? 'c3' : 'half', `<div class="card"><h2>${q ? 'รายการที่ขอจำหน่าย' : 'รายการที่ควรพิจารณา'} ${total}</h2>${candidates.map((a) => `<div class="pick"><label class="pick"><input type="checkbox" name="ids" value="${esc(a.id)}"${can ? '' : ' disabled'}${q ? ' checked' : ''}><span><b>${esc(a.name)}</b> ${a.status ? tag(a.status) : ''}<br>${esc(a.code)} · ${esc(buildingName(a.buildingId))} ${esc(a.room)}<br><span class="mute">${esc(a.why)}</span></span></label>${can ? `<input name="reason-${esc(a.id)}" placeholder="สภาพ / เหตุผล" aria-label="เหตุผล ${esc(a.code)}" maxlength="200" value="${esc(a.reason)}">` : ''}</div>`).join('') || '<p class="mute">ไม่มีรายการ</p>'}${total > candidates.length ? `<p class="mute">แสดง ${candidates.length} รายการแรก</p>` : ''}</div>`,
  ...(can ? [`<div class="card"><h2>เสนอจำหน่ายรายการที่เลือก</h2><p class="label">เสื่อมจากการใช้งานตามปกติชัดเจนหรือไม่</p><div class="stacked">${seg('normal', [['yes', 'ใช่ ออก อค.07 ได้เลย'], ['no', 'ไม่ใช่ ตั้งกรรมการสอบข้อเท็จจริงก่อน (อค.07.1)']], 'yes')}</div>
      <div id="committee" hidden>${peopleFields()}${input('days', 'กำหนดรายงานผลภายใน (วัน)', '15', 'inputmode="numeric"')}</div>${input('requester', 'ผู้ขออนุญาต', q ? q.name : db.me.name)}${photoInput(`รูปสภาพครุภัณฑ์ (ไม่เกิน 6 รูป)${q && q.files.length ? ` · มีแล้ว ${q.files.length} รูป เลือกใหม่จะแทนที่` : ''}`, 6)}<button class="primary">สร้างเอกสารเสนอ</button><p class="mute">เมื่อออกเอกสาร สภาพจะเป็น "รอจำหน่าย" ทันที ยกเลิกเอกสารแล้วกลับเป็นสภาพเดิม</p></div>`] : []),
  `<div class="card"><h2>กำลังดำเนินการ</h2>${running.map((d) => `<div class="item">${act('open', d.no, { kind: 'doc', no: d.no }, 'link')} ${docTag(d.data.sold ? 'รอแจ้ง สตง.' : d.status)}<div>${esc(DOC_META[d.kind].label)}</div><div class="mute">${esc(d.data.items.map((x) => x.name).join(', '))}</div></div>`).join('') || '<p class="mute">ไม่มี</p>'}<details><summary>เอกสารที่จบแล้ว</summary>${docs.filter((d) => !running.includes(d)).map((d) => `<div class="item">${act('open', d.no, { kind: 'doc', no: d.no }, 'link')} ${docTag(d.status)}</div>`).join('') || '<p class="mute">ไม่มี</p>'}</details></div>`)}</form>`;
}
document.addEventListener('change', (e) => { if (e.target.matches('[name=normal]') && $('#committee')) $('#committee').hidden = e.target.value === 'yes'; });
FORMS.dispose = (form, f, b) => {
  const items = [...form.querySelectorAll('[name=ids]:checked')].map((x) => ({ id: x.value, reason: f['reason-' + x.value] || '' }));
  if (!items.length) return message('เลือกครุภัณฑ์ก่อน', true);
  busy(b, async () => openCreated(await call_('createDisposal', { requestId: page.request ? page.request.id : '', normal: f.normal === 'yes', items, people: takePeople(form), days: f.days, requester: f.requester, photos: await takePhotos(form) })));
};
ACTS.disposeReg = () => {
  const { docs } = page.data;
  const live = (d) => !['ยกเลิก', 'ไม่อนุมัติ'].includes(d.status);
  const rows = docs.filter((d) => d.kind === 'dispose' && live(d) && d.no.endsWith('/' + String(db.fy).slice(-2))).reverse().flatMap((d) => {
    const sale = docs.find((x) => x.data.from === d.no && live(x));
    const sold = sale && sale.data.sold;
    return d.data.items.map((x) => ({ ...x, no: d.no, status: sold ? 'จำหน่ายแล้ว' : 'รอจำหน่าย', way: sold ? sold.way : '', date: sold ? sold.date : '' }));
  });
  openPrint('ทะเบียนจำหน่ายครุภัณฑ์', disposeRegister(rows, db.fy));
};

// ---------- เปลี่ยนตัวใหม่ ----------

ACTS.replace = (b, d) => busy(b, async () => { const back = page; const data = await call_('getAsset', d.id); go({ name: 'replace', asset: data.asset, repairNo: d.repair || '', back }); });
VIEWS.replace = () => {
  const a = page.asset;
  $('#view').innerHTML = `${pageHead('เปลี่ยนตัวใหม่', '<button data-act="back">กลับ</button>', page.repairNo ? 'จากงาน ' + page.repairNo : '')}<form data-form="replace">${cols('c3', `<div class="card"><h2>1 · ตัวที่เสีย</h2><p><b>${esc(a.name)}</b> ${tag(a.status)}<br>${esc(a.code)} · ${esc(buildingName(a.buildingId))} ห้อง ${esc(a.room)}</p>${input('reason', 'เหตุที่ขอจำหน่าย', page.reason, 'required placeholder="เช่น มอเตอร์ไหม้ ซ่อมไม่คุ้มค่า"')}${photoInput('รูปสภาพ (ต้องมี ไม่เกิน 6 รูป)', 6, true)}</div>`,
  `<div class="card"><h2>2 · ลงทะเบียนตัวใหม่</h2><p class="mute">ระบบออกเลขต่อจากชนิดเดียวกันในปีงบ ${db.fy} และวางไว้ห้องเดิม</p>${input('name', 'ชื่อครุภัณฑ์', a.name, 'required')}${input('brand', 'ยี่ห้อ / รุ่น', '')}${input('price', 'ราคา (บาท)', '', 'required inputmode="decimal"')}${input('acquired', 'วันที่ได้มา', today(), 'type="date" required')}${input('life', 'อายุใช้งาน (ปี)', a.life || typeOf(a.typeCode).minLife || '', 'inputmode="numeric"')}${input('budget', 'แหล่งเงิน', '')}${input('docNo', 'เลขที่เอกสารจัดซื้อ', '')}</div>`,
  `<div class="card"><h2>3 · ระบบจะทำให้</h2><ol class="steps"><li>ลงทะเบียนตัวใหม่และออกเลข</li><li>ตั้งตัวเก่าเป็น "รอจำหน่าย"</li><li>ออกบันทึกขออนุญาตจำหน่าย อค.07</li></ol><button class="primary">ดำเนินการ</button><p class="mute">ตัวเก่าเป็น "จำหน่ายแล้ว" เมื่อทำขั้นตอนพัสดุครบ</p></div>`)}</form>`;
};
FORMS.replace = (form, f, b) => busy(b, async () => openCreated(await call_('replaceAsset', { ...f, id: page.asset.id, repairNo: page.repairNo, photos: await takePhotos(form) })));

// ---------- แบบขอเคลื่อนย้าย ----------

const canMove = () => !!db.version && (db.me.editAssets || db.me.role === 'ผู้รับผิดชอบ');
VIEWS.move = () => {
  const from = page.from || {};
  const q = page.request;
  const to = q ? q.data.to : {};
  $('#view').innerHTML = `${pageHead('ขอเคลื่อนย้ายครุภัณฑ์', '<button data-go="assets">กลับ</button>', 'ลงนามครบแล้วระบบย้ายให้ เลขครุภัณฑ์คงเดิม')}${requestNote()}${cols('half', `<div class="card"><h2>1 · เลือกจากห้องเดิม</h2><form data-form="moveFind"><div class="fields">${select('buildingId', 'อาคาร', buildingList(), from.buildingId, 'เลือก', 'required data-rooms')}${select('room', 'ห้อง', roomList(from.buildingId), from.room, 'เลือก', 'required')}</div><button>แสดงครุภัณฑ์</button></form><div id="movePick">${(page.list || []).map((a) => `<label class="pick"><input type="checkbox" value="${esc(a.id)}"${q || page.list.length === 1 || a.id === page.pick ? ' checked' : ''}><span><b>${esc(a.code)}</b><br>${esc(a.name)}</span></label>`).join('') || (page.from ? '<p class="mute">ห้องนี้ไม่มีครุภัณฑ์</p>' : '')}</div></div>`,
  `<div class="card"><h2>2 · ไปที่ใดและใครขอ</h2>${formOf('move', `${select('buildingId', 'อาคารใหม่', db.version ? buildingList() : [], to.buildingId, 'เลือก', 'required data-rooms')}${select('room', 'ห้องใหม่', roomList(to.buildingId), to.room, 'เลือก', 'required')}${input('purpose', 'เพื่อไปใช้ในงาน', q ? q.data.purpose : '', 'required')}${input('requester', 'ผู้ขอ', q ? q.name : db.me.name, 'required')}${input('title', 'ตำแหน่ง', q ? q.position : '')}${input('department', 'กลุ่มสาระ / ฝ่ายงาน', q ? q.unit : '')}`, 'ออกแบบขอเคลื่อนย้าย')}</div>`)}`;
};
FORMS.moveFind = (form, f, b) => busy(b, async () => {
  const list = [];
  for (let n = 1, pages = 1; n <= pages; n++) { const res = await call_('findAssets', { buildingId: f.buildingId, room: f.room, page: n }); pages = res.pages; list.push(...res.items.filter((a) => a.status !== 'จำหน่ายแล้ว')); }
  go({ ...page, from: f, list });
});
FORMS.move = (form, f, b) => {
  const ids = [...document.querySelectorAll('#movePick input:checked')].map((x) => x.value);
  if (!ids.length) return message('เลือกครุภัณฑ์จากห้องเดิมก่อน', true);
  busy(b, async () => openCreated(await call_('createMove', { ...f, ids, requestId: page.request ? page.request.id : '' })));
};
ACTS.moveOne = () => { const a = page.data.asset; go({ name: 'move', from: { buildingId: a.buildingId, room: a.room }, list: [a], pick: a.id }); };

// ---------- ตรวจพัสดุประจำปี ----------

const canSurvey = () => !!db.version && !isTech();
VIEWS.survey = () => load((res) => { page.data = res; surveyView(); }, 'getSurvey', page.fy || db.fy);
function surveyView() {
  const s = page.data;
  const rooms = s.rooms.filter((r) => !page.building || r.buildingId === page.building).sort((a, b) => buildingName(a.buildingId).localeCompare(buildingName(b.buildingId), 'th', { numeric: true }) || a.room.localeCompare(b.room, 'th', { numeric: true }));
  const now = s.fy === String(db.fy);
  const keeperOf = (r) => { const list = db.duties.filter((d) => d.fy === s.fy && d.buildingId === r.buildingId); return (list.filter((d) => d.room === r.room)[0] || list.filter((d) => !d.room)[0] || {}).email; };
  const sent = s.rooms.filter((r) => r.submittedAt).length;
  $('#view').innerHTML = `${pageHead('ตรวจสอบพัสดุประจำปี ' + s.fy, `${act('surveyPrint', 'พิมพ์ พ.11', { building: page.building || '' })}${s.canEdit ? ` ${act('surveyOrder', 'แต่งตั้งผู้ตรวจ')} ${act('surveyReport', 'รายงานเสนอ ผอ.', {}, 'primary')}` : ''}`)}
    ${tiles([[s.rooms.length, 'ห้องทั้งหมด'], [sent, 'ส่งแล้ว'], [s.sums[1], 'ชำรุด', 'warn'], [s.sums[2], 'เสื่อมสภาพ', 'warn'], [s.sums[3], 'ไม่พบ', 'warn']])}
    <div class="card"><form data-form="surveyFind"><div class="fields">${select('building', 'อาคาร', buildingList(), page.building, 'ทุกอาคาร')}${input('fy', 'ปีงบประมาณ', s.fy, 'inputmode="numeric"')}</div><button>แสดง</button></form><div class="stack">${table(['ห้อง', 'ผู้รับผิดชอบ', 'ตรวจแล้ว', 'สถานะ', ''], rooms.map((r) => { const k = keeperOf(r); return `<tr><td><b>${esc(r.room)}</b><br><span class="mute">${esc(buildingName(r.buildingId))}</span></td><td>${k ? esc(personName(k)) : '<span class="mute">ยังไม่มอบหมาย</span>'}</td><td>${r.checked}/${r.total}${r.extra ? ` <span class="mute">+${r.extra} นอกรายการ</span>` : ''}</td><td>${r.submittedAt ? '<span class="tag">ส่งแล้ว</span>' : r.checked ? '<span class="tag wait">กำลังตรวจ</span>' : '<span class="tag off">ยังไม่เริ่ม</span>'}</td><td>${r.submittedAt ? act('surveyPrint', 'พิมพ์', { building: r.buildingId, room: r.room }, 'link') + (s.canEdit && now ? ' ' + act('surveyReopen', 'เปิดให้แก้', { building: r.buildingId, room: r.room }, 'link') : '') : now ? act('surveyRoom', 'ตรวจ', { building: r.buildingId, room: r.room }, 'link') : ''}</td></tr>`; }))}</div></div>`;
}
FORMS.surveyFind = (form, f) => { if (f.fy !== page.data.fy) return go({ name: 'survey', fy: f.fy, building: f.building }); page.building = f.building; surveyView(); };
ACTS.surveyRoom = (b, d) => busy(b, async () => go({ name: 'surveyRoom', data: await call_('getSurveyRoom', d.building, d.room), building: page.building }));
ACTS.surveyReopen = (b, d) => armed(b) && busy(b, async () => { page.data = await call_('reopenSurvey', d.building, d.room); surveyView(); });
ACTS.surveyPrint = (b, d) => busy(b, async () => {
  const forms = await call_('getSurveyForms', { fy: page.data.fy, buildingId: d.building, room: d.room || '' });
  if (!forms.length) throw new Error('ยังไม่มีห้องที่ส่งผลตรวจ');
  const PER = 24; // แถวต่อแผ่น
  openPrint('แบบ พ.11', forms.map((s) => { const n = Math.max(1, Math.ceil(s.items.length / PER)); return Array.from({ length: n }, (_, i) => p11Sheet({ ...s, items: s.items.slice(i * PER, (i + 1) * PER), extra: i === n - 1 ? s.extra : [] }, i + 1, n)).join(''); }).join(''));
});
VIEWS.surveyRoom = () => {
  const s = page.data;
  $('#view').innerHTML = `${pageHead(`ตรวจสอบประจำปี · ห้อง ${s.room}`, act('go', 'กลับ', { to: 'survey' }), `${buildingName(s.buildingId)} · ปีงบ ${s.fy} · ${s.assets.length} รายการ`)}<form data-form="survey">${cols('c2', `<div class="card"><p>${act('surveyRest', 'ที่เหลือปกติทั้งหมด')}</p>${s.assets.map((a) => `<div class="checkrow" data-id="${esc(a.id)}"><b>${esc(a.name)}<br><span class="mute">${esc(a.code)}</span></b>${seg('s-' + a.id, db.lists.surveyResults.map((x, i) => [String(i), x]), s.results[a.id] ?? '')}</div>`).join('') || '<p class="mute">ห้องนี้ไม่มีครุภัณฑ์ในทะเบียน</p>'}</div>`,
  `<div class="card"><h2>พบของที่ไม่อยู่ในรายการ</h2><div id="extras">${s.extra.map(extraRow).join('')}</div>${act('extraAdd', '+ เพิ่มของที่พบ')}</div><div class="card"><h2>ส่งผลตรวจ</h2><div class="choice"><button value="save">บันทึกไว้ก่อน</button><button class="primary" value="submit">ส่งผลตรวจ</button></div><p class="mute">ส่งแล้วสภาพในทะเบียนเปลี่ยนตามผลตรวจ และแก้ไม่ได้จนกว่าเจ้าหน้าที่พัสดุเปิดให้</p></div>`)}</form>`;
};
const extraRow = (x = {}) => `<div class="extra"><input name="xname" value="${esc(x.name)}" placeholder="ชื่อของที่พบ" aria-label="ชื่อของที่พบ" maxlength="100"><input name="xcode" value="${esc(x.code)}" placeholder="เลขครุภัณฑ์ (ถ้ามี)" aria-label="เลขครุภัณฑ์" maxlength="60"><input name="xnote" value="${esc(x.note)}" placeholder="หมายเหตุ" aria-label="หมายเหตุ" maxlength="150"></div>`;
ACTS.extraAdd = () => $('#extras').insertAdjacentHTML('beforeend', extraRow());
ACTS.surveyRest = () => document.querySelectorAll('.checkrow').forEach((r) => { if (!r.querySelector('input:checked')) r.querySelector('input[value="0"]').checked = true; });
FORMS.survey = (form, f, b) => busy(b, async () => {
  const results = {};
  form.querySelectorAll('.checkrow').forEach((r) => { const x = r.querySelector('input:checked'); if (x) results[r.dataset.id] = Number(x.value); });
  const extra = [...form.querySelectorAll('.extra')].map((r) => ({ name: r.children[0].value.trim(), code: r.children[1].value.trim(), note: r.children[2].value.trim() })).filter((x) => x.name || x.code);
  await call_('saveSurvey', { buildingId: page.data.buildingId, room: page.data.room, results, extra, submit: b.value === 'submit' });
  await reload();
  go({ name: 'survey', building: page.building });
  message(b.value === 'submit' ? 'ส่งผลตรวจแล้ว' : 'บันทึกไว้แล้ว');
});

/** ข้อ 213 ยังไม่มีแบบในแคนวาส เว้นชื่อผู้ตรวจและเลขคำสั่งไว้เติม */
ACTS.surveyOrder = () => openPrint('คำสั่งแต่งตั้งผู้ตรวจสอบพัสดุ', orderSheet('แต่งตั้งผู้รับผิดชอบในการตรวจสอบพัสดุประจำปี ' + page.data.fy, '', '',
  just(`เพื่อให้การตรวจสอบพัสดุประจำปีเป็นไปด้วยความเรียบร้อย ถูกต้องตามระเบียบของทางราชการ ${LAW} ส่วนที่ 3 การบำรุงรักษา การตรวจสอบ ข้อ 213 จึงแต่งตั้งผู้รับผิดชอบในการตรวจสอบพัสดุ ประจำปีงบประมาณ ${esc(page.data.fy)} ดังนี้`)
  + `<div class="people">${[1, 2, 3].map((i) => `<span>${i}.</span><span>ชื่อ ${dots(31)}</span><span>ตำแหน่ง ${dots(24)}</span><span>${i === 1 ? 'ประธานกรรมการ' : 'กรรมการ'}</span>`).join('')}</div>`
  + just('ให้ผู้ที่ได้รับแต่งตั้งตรวจสอบการรับจ่ายพัสดุในงวด 1 ปีที่ผ่านมา และตรวจนับพัสดุที่คงเหลืออยู่ ว่าถูกต้องครบถ้วนตรงตามบัญชีหรือทะเบียนหรือไม่ มีพัสดุใดชำรุด เสื่อมคุณภาพ หรือสูญไปเพราะเหตุใด หรือพัสดุใดไม่จำเป็นต้องใช้ในหน่วยงานต่อไป แล้วเสนอรายงานผลภายใน 30 วันทำการนับแต่วันเริ่มดำเนินการตรวจสอบ')));
ACTS.surveyReport = () => {
  const s = page.data;
  const by = db.buildings.map((b) => { const r = s.rooms.filter((x) => x.buildingId === b.id); return r.length ? [esc(b.name), r.length, r.filter((x) => x.submittedAt).length, r.reduce((n, x) => n + x.checked, 0)] : null; }).filter(Boolean);
  openPrint('รายงานผลการตรวจสอบพัสดุประจำปี', plainMemo('รายงานผลการตรวจสอบพัสดุประจำปีงบประมาณ ' + s.fy, just(`ตามที่ได้รับแต่งตั้งให้ตรวจสอบพัสดุประจำปีงบประมาณ ${esc(s.fy)} บัดนี้ได้ตรวจสอบครุภัณฑ์แล้ว ${s.rooms.filter((r) => r.submittedAt).length} ห้อง จากทั้งหมด ${s.rooms.length} ห้อง พบว่า สภาพปกติ ${s.sums[0]} รายการ ชำรุด ${s.sums[1]} รายการ เสื่อมสภาพ ${s.sums[2]} รายการ ไม่พบ ${s.sums[3]} รายการ โดยมีรายละเอียดตามแบบ พ.11 ที่แนบ`) + sheetTable([46, 18, 18, 18], ['อาคาร', 'ห้องทั้งหมด', 'ห้องที่ส่งแล้ว', 'ครุภัณฑ์ที่ตรวจ'], by, [1, 2, 3]), db.me.name));
};
