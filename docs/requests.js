// หน้าเจ้าหน้าที่: ตั้งสิทธิ์ยื่นเรื่อง อค. และรับเรื่องที่ยื่นมาออกเป็นเอกสาร
const kindName = (k) => (db.requestKinds.find((x) => x.key === k) || { label: k }).label;

/** ตารางผู้มีสิทธิ์ กดแก้ไขก่อนจึงเปลี่ยนได้ row = แถวที่กำลังแก้ */
function grantCard(editing, row) {
  if (!db.grants) return '';
  const x = row || { email: '', name: '', unit: '', kinds: [] };
  const mine = db.requestKinds.filter((k) => k.edit);
  const list = [...db.grants].sort((a, b) => a.unit.localeCompare(b.unit, 'th') || a.name.localeCompare(b.name, 'th'));
  return `<div class="card" data-grants><div class="row"><h2>สิทธิ์ยื่นเรื่อง อค.</h2>${act('editGrants', editing ? 'เสร็จ' : 'แก้ไข', { on: editing ? '' : '1' }, editing ? '' : 'primary')}</div>
    <p class="mute">เฉพาะคนในตารางนี้เห็นเมนู "ยื่นเรื่อง" ในหน้าผู้แจ้ง และเห็นเฉพาะเรื่องของกลุ่มตัวเอง ส่วน อค.04 แจ้งซ่อม ทุกคนแจ้งและดูได้</p>
    <div class="stack">${table(['กลุ่มสาระ / กลุ่มงาน', 'ผู้ได้รับสิทธิ์', 'เรื่องที่ยื่นได้', ...(editing ? [''] : [])], list.map((g) => `<tr><td>${esc(g.unit)}</td><td>${esc(g.name)}<br><span class="mute">${esc(g.email)}</span></td><td>${g.kinds.map((k) => `<span class="tag">${esc(kindName(k))}</span>`).join(' ')}</td>${editing ? `<td>${act('editGrant', 'แก้', { id: g.id }, 'link')} ${mine.some((k) => g.kinds.includes(k.key)) ? act('dropGrant', 'ลบ', { id: g.id }, 'link danger') : ''}</td>` : ''}</tr>`))}</div>
    ${editing ? `<form data-form="grant"><h3>${row ? 'แก้สิทธิ์ของ ' + esc(x.name) : 'เพิ่มผู้ได้รับสิทธิ์'}</h3><div class="fields">${input('email', 'อีเมลโรงเรียน', x.email, `type="email" required list="grantPeople"${row ? ' readonly' : ''}`)}${input('name', 'ชื่อ-สกุล', x.name, 'required maxlength="100"')}${row ? input('department', 'กลุ่มสาระหรือกลุ่มงาน', x.unit, 'readonly') : pickField('department', 'กลุ่มสาระหรือกลุ่มงาน', '', true)}</div>
      <datalist id="grantPeople">${db.people.map((p) => `<option value="${esc(p.email)}">${esc(p.name)}</option>`).join('')}</datalist>
      <p class="label">เรื่องที่ยื่นได้</p>${seg('kinds', mine.map((k) => [k.key, k.label]), x.kinds, true)}<p><button class="primary">${row ? 'บันทึก' : 'เพิ่ม'}</button>${row ? ' ' + act('editGrants', 'ยกเลิก', { on: '1' }) : ''}</p></form>` : ''}</div>`;
}
const drawGrants = (editing, row) => { $('[data-grants]').outerHTML = grantCard(editing, row); };
ACTS.editGrants = (b, d) => drawGrants(!!d.on);
ACTS.editGrant = (b, d) => { drawGrants(true, db.grants.find((g) => g.id === d.id)); $('[data-grants] form').scrollIntoView({ block: 'center' }); };
ACTS.dropGrant = (b, d) => armed(b) && busy(b, async () => { db = await call_('removeGrant', d.id); drawGrants(true); message('ลบสิทธิ์แล้ว'); });
FORMS.grant = (form, f, b) => busy(b, async () => {
  const kinds = [...form.querySelectorAll('[name=kinds]:checked')].map((x) => x.value);
  // เรื่องของสายอื่นที่มีอยู่เดิม ระบบหลังบ้านคงไว้ให้
  db = await call_('saveGrant', { email: f.email, name: f.name, unit: f.department, kinds });
  drawGrants(true);
  message('บันทึกสิทธิ์แล้ว');
});
// เลือกอีเมลที่มีในระบบแล้ว เติมชื่อให้
document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-form=grant] [name=email]')) return;
  const p = db.people.find((x) => x.email === e.target.value.trim().toLowerCase());
  const box = e.target.form.elements.name;
  if (p && !box.value) box.value = p.name;
});

// ---------- เรื่องที่ยื่นมา ----------

const requestCard = () => (db.requests && db.requests.length ? `<div class="card"><h2>เรื่องที่ยื่นมา รอรับ ${db.requests.length} เรื่อง</h2>${db.requests.map((r) => `<div class="item"><b>${esc(kindName(r.kind))}</b><div>${esc(r.subject)}</div><div class="mute">${esc(r.unit)} · ${esc(r.name)} · ${thaiDate(r.createdAt)}</div>${act('request', 'เปิดเรื่อง', { id: r.id }, 'primary')}</div>`).join('')}</div>` : '');
ACTS.request = (b, d) => go({ name: 'request', id: d.id });
TITLES.request = 'เรื่องที่ยื่นมา';
TABS.request = 'docs';
VIEWS.request = () => {
  const r = db.requests.find((x) => x.id === page.id);
  if (!r) return go({ name: 'docs' });
  const x = r.data;
  const where = (id, room) => buildingName(id) + (room ? ' ห้อง ' + room : '');
  const facts = [['เรื่อง', r.subject], ['สถานที่', x.place ? buildingName(r.buildingId) + ' ' + x.place : where(r.buildingId, r.room)], ['พบว่า', x.problem], ['ประมาณการ (บาท)', x.estimate && money(x.estimate)], ['งานแจ้งซ่อม', x.repairNo], ['ร้าน', x.supplier], ['ย้ายไป', x.to && where(x.to.buildingId, x.to.room)], ['เพื่อไปใช้ในงาน', x.purpose]];
  const rows = x.add ? table(['ขอให้ทำ'], x.add.map((v, i) => `<tr><td>${i + 1}. ${esc(v)}</td></tr>`))
    : r.kind === 'credit' ? table(['รายการ', 'จำนวน', 'หน่วย'], x.items.map((m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.qty)}</td><td>${esc(m.unit)}</td></tr>`))
      : table(['เลขครุภัณฑ์', 'ชื่อ', ...(r.kind === 'dispose' ? ['เหตุผล'] : [])], x.items.map((a) => `<tr><td>${esc(a.code)}</td><td>${esc(a.name)}</td>${r.kind === 'dispose' ? `<td>${esc(a.reason)}</td>` : ''}</tr>`));
  $('#view').innerHTML = `${pageHead(kindName(r.kind), act('go', 'กลับ', { to: 'docs' }), 'ยื่นเมื่อ ' + thaiDate(r.createdAt))}${cols('c3', `<div class="card"><h2>รายละเอียด</h2><table><tbody>${facts.filter((f) => f[1]).map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>`,
    `<div class="card"><h2>รายการ</h2>${rows}${r.files.length ? `<div class="photos">${r.files.map((id) => photoTag('request', r.id, id)).join('')}</div>` : ''}</div>`,
    `<div class="card"><h2>ผู้ยื่นเรื่อง</h2><p><b>${esc(r.name)}</b><br>${esc(r.position)} · ${esc(r.unit)}<br><span class="mute">${esc(r.phone)} · ${esc(r.email)}</span></p>${act('takeRequest', 'รับเรื่องและออกเอกสาร', { id: r.id }, 'primary block')}<p class="mute">ระบบกรอกข้อมูลให้ ตรวจแก้แล้วจึงออกเลข</p>
      <details><summary>ไม่รับเรื่อง</summary>${formOf('returnRequest', input('reason', 'เหตุผลที่แจ้งผู้ยื่น', '', 'required maxlength="300"'), 'ส่งเหตุผลให้ผู้ยื่น', { id: r.id })}</details></div>`)}`;
  hydrate();
};
FORMS.returnRequest = (form, f, b) => busy(b, async () => { db = await call_('returnRequest', form.dataset.id, f.reason); go({ name: 'docs' }); message('แจ้งผู้ยื่นแล้ว'); });
ACTS.takeRequest = (b, d) => {
  const request = db.requests.find((x) => x.id === d.id);
  const x = request.data;
  if (request.kind === 'reno') go({ name: 'renoNew', request });
  if (request.kind === 'credit') go({ name: 'creditNew', kind: x.kind, request });
  if (request.kind === 'dispose') go({ name: 'dispose', request });
  if (request.kind === 'move') go({ name: 'move', request, from: { buildingId: request.buildingId, room: request.room }, list: x.items });
};
const requestNote = () => (page.request ? `<div class="card"><p>จากเรื่องที่ยื่นโดย <b>${esc(page.request.name)}</b> ${esc(page.request.unit)} ${act('request', 'ดูเรื่องที่ยื่น', { id: page.request.id }, 'link')}</p></div>` : '');
