// หน้า อค.03 ขอเครดิตสินค้า ใช้ร่วมกับ staff.js และ repairs.js
const canCredit = () => db.me.editBuildings || db.me.editAssets;
const canCreditKind = (kind) => (kind === 'asset' ? db.me.editAssets : db.me.editBuildings);
const money2 = (n) => Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const creditTag = (s) => `<span class="tag ${{ ชำระแล้ว: '', อนุญาตแล้ว: '', ได้รับของแล้ว: 'wait', ไม่อนุญาต: 'bad', ยกเลิก: 'off' }[s] ?? 'wait'}">${esc(s)}</span>`;
const priced = (x) => x.price !== '' && x.price !== undefined;
const baht2 = (n) => (n === '' ? 'รอราคา' : money2(n));
const findCredit = (no) => db.credits.find((c) => c.no === no);

/** จำนวนเงินเป็นตัวหนังสือ */
function bahtText(value) {
  const digits = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  const places = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
  const read = (n, more) => {
    if (n >= 1000000) return read(Math.floor(n / 1000000), more) + 'ล้าน' + (n % 1000000 ? read(n % 1000000, true) : '');
    const s = String(n);
    return [...s].map((c, i) => {
      const d = Number(c);
      const p = s.length - i - 1;
      if (!d) return '';
      if (p === 0 && d === 1 && (s.length > 1 || more)) return 'เอ็ด';
      if (p === 1 && d === 1) return 'สิบ';
      if (p === 1 && d === 2) return 'ยี่สิบ';
      return digits[d] + places[p];
    }).join('');
  };
  const satang = Math.round(Number(value) * 100);
  const baht = Math.floor(satang / 100);
  return (baht ? read(baht) : 'ศูนย์') + 'บาท' + (satang % 100 ? read(satang % 100) + 'สตางค์' : 'ถ้วน');
}

VIEWS.credits = () => {
  const owed = {};
  db.credits.filter((c) => ['อนุญาตแล้ว', 'ได้รับของแล้ว'].includes(c.status)).forEach((c) => { owed[c.supplier] = (owed[c.supplier] || 0) + Number(c.total); });
  const rows = db.credits.map((c) => `<tr><td class="nowrap"><button class="link" data-credit="${esc(c.no)}">${esc(c.no)}</button><br><span class="mute">${esc(thaiDate(c.createdAt))}</span></td>
    <td>${esc(c.supplier)}<br><span class="mute">${KIND[c.kind].label} · ${c.repairs.length} งาน</span></td><td>${baht2(c.total)}</td><td>${creditTag(c.status)}</td></tr>`);
  $('#view').innerHTML = `<div class="card"><div class="row"><h1>ขอเครดิตสินค้า อค.03</h1><div><button data-go="repairs">กลับ</button> ${canCredit() ? '<button class="primary" data-newcredit="">ออกใบใหม่</button>' : ''}</div></div>
      <p class="mute">งานที่รอออกใบ ${db.buyable.length} งาน (ลงรายการอะไหล่หรือเสนอซื้อแล้ว)</p></div>
    ${cols('c2', `<div class="card"><h2>ใบขอเครดิต</h2><div class="stack">${table(['เลขที่', 'ผู้ให้เครดิต', 'บาท', 'สถานะ'], rows)}</div></div>`,
    `<div class="card"><h2>ยอดค้างชำระ</h2>${table(['ผู้ให้เครดิต', 'บาท'], Object.entries(owed).map(([name, sum]) => `<tr><td>${esc(name)}</td><td>${money2(sum)}</td></tr>`))}</div>`)}`;
};

const creditRow = (x, i) => `<div class="material" data-material><input name="name" value="${esc(x.name || '')}" placeholder="${i + 1}. รายการ" aria-label="รายการที่ ${i + 1}"><input name="qty" value="${esc(x.qty || '')}" placeholder="จำนวน" inputmode="decimal" aria-label="จำนวน"><input name="unit" value="${esc(x.unit || '')}" placeholder="หน่วย" aria-label="หน่วย"><input name="price" value="${esc(x.price || '')}" placeholder="ราคา (ร้านระบุ)" inputmode="decimal" aria-label="ราคาต่อหน่วย"></div>`;

VIEWS.creditNew = () => {
  const kinds = Object.keys(KIND).filter(canCreditKind);
  const kind = page.kind || kinds.find((k) => db.buyable.some((r) => r.kind === k)) || kinds[0];
  const jobs = db.buyable.filter((r) => r.kind === kind);
  const q = page.request;
  const officer = q ? q.name : (db.signers[kind][0] || {}).name || '';
  const suppliers = [...new Set(db.credits.map((c) => c.supplier))];
  $('#view').innerHTML = `<div class="card"><div class="row"><h1>ออกใบขอเครดิต</h1><button data-go="credits">กลับ</button></div>
      <p>${kinds.map((k) => `<button data-newcredit="${k}" class="${k === kind ? 'primary' : ''}">${KIND[k].label}</button>`).join(' ')}</p></div>${requestNote()}${q && !db.buyable.some((r) => r.no === q.data.repairNo) ? `<div class="card"><p>งาน <b>${esc(q.data.repairNo)}</b> ยังไม่มีรายการอะไหล่ในผลตรวจ หรืออยู่ในใบอื่นแล้ว ลงผลตรวจของงานก่อน จึงออก อค.03 ให้เรื่องนี้ได้</p></div>` : ''}
    ${jobs.length ? `<form data-credit-new="${kind}">${cols('half', `<div class="card"><h2>1 · เลือกงาน (ไม่เกิน 9)</h2>
      ${jobs.map((r) => `<label class="pick"><input type="checkbox" data-buy="${esc(r.no)}"${q && q.data.repairNo === r.no ? ' checked' : ''}><span><b>${esc(r.no)}</b> ${esc(place(r))}<br><span class="mute">${esc(r.detail)}</span></span></label>`).join('')}</div>`,
    `<div class="card"><h2>2 · ร้านและรายการ</h2><div class="fields">${orNew('supplier', 'ผู้ให้เครดิตสินค้า', suppliers, q ? q.data.supplier : '', 'ร้าน', 'เลือกร้าน', 'required')}${input('requester', 'ชื่อผู้ขอ', officer)}
      <div class="materials"><span>รายการสินค้า (ดึงจากผลตรวจเมื่อเลือกงาน แก้ได้ · ราคาเว้นว่างไว้ให้ร้านเขียนในใบที่พิมพ์)</span><div id="rows">${(q ? q.data.items : [{}]).map(creditRow).join('')}</div><button type="button" data-addrow>เพิ่มรายการ</button></div></div>
      <button class="primary">ออกใบ อค.03</button></div>`)}</form>`
    : '<div class="card"><p class="mute">ยังไม่มีงานที่ขอเครดิตได้ ลงรายการอะไหล่ในผลตรวจของงานซ่อมก่อน</p></div>'}`;
};

// เลือกหรือยกเลิกงาน เติมหรือเอาวัสดุของงานนั้นออก โดยไม่แตะแถวที่พิมพ์เอง
document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-buy]')) return;
  const no = e.target.dataset.buy;
  const list = $('#rows');
  [...list.children].forEach((row) => {
    if (row.dataset.from === no || (!row.dataset.from && [...row.querySelectorAll('input')].every((x) => !x.value))) row.remove();
  });
  if (e.target.checked) {
    (db.buyable.find((r) => r.no === no).materials || []).forEach((m) => {
      list.insertAdjacentHTML('beforeend', creditRow(m, list.children.length));
      list.lastElementChild.dataset.from = no;
    });
  }
  if (!list.children.length) list.innerHTML = creditRow({}, 0);
});

VIEWS.credit = () => {
  const c = findCredit(page.no);
  if (!c) return go({ name: 'credits' });
  const can = canCreditKind(c.kind);
  const open = ['รอเสนอ', 'รอลงนาม'].includes(c.status);
  const next = open ? c.steps.findIndex((s) => !s.result) : -1;
  const last = c.steps.filter((s) => s.result).length - 1;
  const canUndo = can && ['รอเสนอ', 'รอลงนาม', 'อนุญาตแล้ว', 'ไม่อนุญาต'].includes(c.status);
  const waiting = open ? c.repairs.filter((n) => !db.repairs.some((r) => r.no === n && ['อนุมัติแล้ว', 'กำลังซ่อม', 'ซ่อมเสร็จ'].includes(r.status))) : [];
  const form = (action, html, button) => `<form data-credit-do="${action}" data-no="${esc(c.no)}"><div class="fields">${html}</div><button class="primary">${button}</button></form>`;
  const steps = c.steps.map((s, i) => flowStep(s.result ? (s.result === 'yes' ? 'done' : 'no') : i === next ? 'now' : 'todo', i + 1, i === next, s.role,
    s.result ? (s.result === 'yes' ? 'ลงนามแล้ว ' : 'ไม่อนุญาต ') + thaiDate(s.date) : i === next ? 'รอขั้นนี้' : open ? 'รอขั้นก่อนหน้า' : 'ไม่ได้ดำเนินการ',
    factList([['ผู้ลงนาม', s.name], ['ความเห็น', s.note]])
      + (i === next && can ? form('signCredit', `<input type="hidden" name="index" value="${i}">${select('result', 'ผล', [['yes', i === c.steps.length - 1 ? 'อนุญาต' : 'เห็นควรอนุญาต'], ['no', 'ไม่อนุญาต']], 'yes')}${input('date', 'วันที่ลงนามบนกระดาษ', today(), 'type="date" required')}${input('note', 'ความเห็น (จำเป็นเมื่อไม่อนุญาต)', '')}`, 'บันทึกผล') : '')
      + (i === last && canUndo ? '<p><button class="link danger" data-undocredit>ยกเลิกผลขั้นนี้ (กดผิด)</button></p>' : ''))).join('');
  const after = [['อนุญาตแล้ว', 'received', 'รับของ', c.receivedAt, 'บันทึกว่ารับของแล้ว'], ['ได้รับของแล้ว', 'paid', 'ชำระเงิน', c.paidAt, 'บันทึกว่าชำระแล้ว']].map(([from, to, title, date, button], i) => flowStep(
    date ? 'done' : c.status === from ? 'now' : 'todo', c.steps.length + i + 1, c.status === from, title, date ? thaiDate(date) : c.status === from ? 'รอบันทึก' : 'ยังไม่ถึง',
    c.status === from && can ? form('advanceCredit', `<input type="hidden" name="to" value="${to}">${input('date', 'วันที่', today(), 'type="date" required')}`, button) : '')).join('');
  $('#view').innerHTML = `<div class="card row"><div><h1>${esc(c.no)}</h1><p>${creditTag(c.status)}</p>${waiting.length ? `<p class="mute">ผู้อำนวยการอนุญาตใบนี้ได้หลังอนุญาต อค.04: ${waiting.map(esc).join(', ')}</p>` : ''}</div><div><button data-go="credits">กลับ</button> <button class="primary" data-creditmemo>ดูและพิมพ์ อค.03</button></div></div>
    ${cols('c2', `<div class="card"><h2>${esc(c.supplier)}</h2>${table(['รายการ', 'จำนวน', 'ราคา/หน่วย', 'บาท'], c.items.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.qty)} ${esc(x.unit)}</td><td>${priced(x) ? money2(x.price) : '-'}</td><td>${priced(x) ? money2(x.qty * x.price) : '-'}</td></tr>`))}
      <p><b>${c.total === '' ? 'รอราคาจากร้าน' : 'รวม ' + money2(c.total) + ' บาท'}</b></p>
      ${can && !['ชำระแล้ว', 'ไม่อนุญาต', 'ยกเลิก'].includes(c.status) ? `<details ${c.total === '' && c.printedAt ? 'open' : ''}><summary>กรอกราคาจากร้าน</summary>${form('priceCredit', c.items.map((x, i) => input('price' + i, `${x.name} (ต่อ${x.unit || 'หน่วย'})`, x.price, 'inputmode="decimal"')).join(''), 'บันทึกราคา')}</details>` : ''}<p>งานแจ้งซ่อม ${c.repairs.map((n) => `<button class="link" data-repair="${esc(n)}">${esc(n)}</button>`).join(' ')}</p></div>`,
    `<div class="card"><h2>ลำดับการดำเนินการ</h2><ol class="flow">${steps}${after}</ol>
      ${can && (open || c.status === 'อนุญาตแล้ว') ? `<details><summary>ยกเลิกใบนี้</summary>${form('cancelCredit', input('reason', 'เหตุผล', '', 'required'), 'ยกเลิกใบ')}</details>` : ''}</div>`)}`;
};

/** บันทึก อค.03 ตามแบบ MemoCredit ในแคนวาส split = ย้ายตารางไปแผ่นแนบเมื่อยาวเกินหนึ่งหน้า */
function creditHtml(c, split) {
  const k = KIND[c.kind];
  const building = c.kind === 'building';
  const rows = c.items.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td class="mid">${esc(x.qty)}</td><td class="mid">${esc(x.unit)}</td><td class="num">${priced(x) ? money2(x.price) : ''}</td><td class="num">${priced(x) ? money2(x.qty * x.price) : ''}</td></tr>`).join('');
  const goods = `<table><thead><tr><th>ที่</th><th>รายการ</th><th>จำนวน</th><th>หน่วย</th><th>ราคาต่อหน่วย</th><th>จำนวนเงิน</th></tr></thead><tbody>${rows}<tr><td colspan="5"><b>รวมทั้งสิ้น</b> (${c.total === '' ? dots(50) : bahtText(c.total)})</td><td class="num"><b>${c.total === '' ? '' : money2(c.total)}</b></td></tr></tbody></table>`;
  const jobs = c.repairs.map((no, i) => {
    const r = db.repairs.find((x) => x.no === no);
    return `<div>${i + 1}) ${esc(no)}${r ? ' ' + esc(place(r)) : ''}</div>`;
  }).join('');
  const boxTitle = (s) => (s.role === 'ผู้อำนวยการโรงเรียน' ? 'ความเห็นชอบของผู้อำนวยการ' : 'ความเห็น' + s.role);
  const cell = (s) => (s.role === 'ผู้อำนวยการโรงเรียน'
    ? `<div class="cell wide"><div><b>${boxTitle(s)}</b><br>${memoBox(s.online && s.result === 'yes')}อนุญาต<br>${memoBox(s.online && s.result === 'no')}ไม่อนุญาต เพราะ ${s.online && s.result === 'no' ? esc(s.note) : dots(22)}</div>${memoSign(s.name, memoTitle(s), s)}</div>`
    : `<div class="cell"><b>${esc(boxTitle(s))}</b><div>${memoBox(s.online && s.result === 'yes')}เห็นควรอนุญาต<br>${memoBox(s.online && s.result === 'no')}ไม่ควร เพราะ ${s.online && s.result === 'no' ? esc(s.note) : dots(22)}</div>${memoSign(s.name, memoTitle(s), s)}</div>`);
  return `<div class="sheet credit">
      ${memoHead('อค.03', k.group, c.no, c.createdAt, 'ขอเครดิตสินค้า (' + c.supplier + ')', c)}
      <div class="just">ด้วย${k.unit} ${k.group} โรงเรียนบางพลีราษฎร์บำรุง มีความจำเป็นต้องดำเนินการขอเครดิตสินค้า เพื่อใช้ในการ${building ? 'ปรับปรุงซ่อมแซมอาคารสถานที่' : 'ซ่อมแซมครุภัณฑ์'} ตามรายการแจ้งซ่อม ดังนี้</div>
      <div class="jobs">${jobs}</div>
      <div class="indent">การนี้ เพื่อให้การดำเนินการเป็นไปด้วยความเรียบร้อย จึงใคร่ขอเครดิตสินค้า${split ? 'ตามรายการในสิ่งที่ส่งมาด้วย' : 'ดังนี้'}</div>
      ${split ? '' : goods}
      <div class="indent">จึงเรียนมาเพื่อโปรดทราบและพิจารณา</div>
      <div class="own"><div class="sg">ลงชื่อ ${dots(45)} ผู้ขอ<br>(${c.requester ? esc(c.requester) : dots(46)})<br>เจ้าหน้าที่${building ? 'อาคารสถานที่' : 'พัสดุ'}</div></div>
      <div class="opinions">${c.steps.map(cell).join('')}</div>
      <div class="supplier"><div class="notes"><b>หมายเหตุ</b><br>1. ราคาที่ระบุในเอกสารเป็นราคาต่ำที่สุด<br>2. การชำระค่าสินค้าหรือบริการเป็นไปตามระเบียบการจัดซื้อจัดจ้างพัสดุภาครัฐและระเบียบการเงิน ทั้งนี้รักษาประโยชน์ของทางราชการเป็นสำคัญ<br>3. เอกสารที่ต้องแนบ เช่น ใบส่งของ ใบแจ้งหนี้ ใบรับประกัน</div>
        <div class="sg">ลงชื่อ ${dots(26)}<br>(${dots(30)})<br>ผู้ให้เครดิตสินค้า</div></div>
    </div>${split ? `<div class="sheet credit"><p><b>สิ่งที่ส่งมาด้วย</b> รายการขอเครดิตสินค้า ประกอบบันทึกที่ ${esc(c.no)} (${esc(c.supplier)})</p>${goods}<div class="own"><div class="sg">ลงชื่อ ${dots(45)} ผู้ขอ<br>(${c.requester ? esc(c.requester) : dots(46)})</div></div></div>` : ''}`;
}

VIEWS.creditMemo = () => {
  const c = findCredit(page.no);
  $('#view').innerHTML = `<div class="card row noprint"><button data-credit="${esc(c.no)}">กลับ</button><button class="primary" data-printcredit>${canCreditKind(c.kind) ? 'พิมพ์เพื่อเสนอลงนาม' : 'พิมพ์'}</button></div>
    <div class="paper">${creditHtml(c, false)}</div>`;
  stamp(c.no);
  // ยาวเกินหนึ่งหน้า ลดระยะบรรทัดก่อน ยังไม่พอจึงย้ายตารางไปแผ่นแนบ
  document.fonts.ready.then(() => {
    const sheet = $('.sheet');
    if (!sheet || sheet.offsetHeight <= 1125) return;
    sheet.classList.add('tight');
    if (sheet.offsetHeight > 1125) { $('.paper').innerHTML = creditHtml(c, true); $('.sheet').classList.add('tight'); }
  });
};

/** รายชื่อช่างที่เพิ่มจากหน้างาน ลบได้หลังกดแก้ไข */
function techCard(editing) {
  return `<div class="card" data-techs><div class="row"><h2>ช่างที่ไม่มีบัญชีเข้าระบบ</h2>${editing ? '<button type="button" data-locktechs>เสร็จ</button>' : '<button class="primary" data-edittechs>แก้ไข</button>'}</div>
    <p class="mute">เพิ่มชื่อได้จากช่องมอบหมายช่างในหน้างาน</p><ul class="plain">${db.addedTechs.map((t) => `<li>${esc(t)}${editing ? ` <button type="button" class="link danger" data-removetech="${esc(t)}">ลบ</button>` : ''}</li>`).join('') || '<li class="mute">ยังไม่มี</li>'}</ul></div>`;
}

/** ปุ่มของหน้า อค.03 คืน true ถ้าจัดการแล้ว */
function creditClick(b, d) {
  if (d.credit) { go({ name: 'credit', no: d.credit }); return true; }
  if ('newcredit' in d) { go({ name: 'creditNew', kind: d.newcredit }); return true; }
  if ('creditmemo' in d) { go({ name: 'creditMemo', no: page.no }); return true; }
  if ('addrow' in d) {
    const list = b.previousElementSibling;
    if (list.children.length < 30) list.insertAdjacentHTML('beforeend', creditRow({}, list.children.length));
    return true;
  }
  if ('edittechs' in d || 'locktechs' in d) { b.closest('[data-techs]').outerHTML = techCard('edittechs' in d); return true; }
  if (d.removetech) {
    if (!d.armed) { d.armed = '1'; b.textContent = 'กดอีกครั้งเพื่อยืนยัน'; return true; }
    busy(b, async () => { db = await call_('removeTech', d.removetech); $('[data-techs]').outerHTML = techCard(true); });
    return true;
  }
  if ('printcredit' in d) {
    busy(b, async () => {
      const c = findCredit(page.no);
      if (canCreditKind(c.kind) && ['รอเสนอ', 'รอลงนาม'].includes(c.status)) db = await call_('markCreditPrinted', c.no);
      window.print();
    });
    return true;
  }
  if ('undocredit' in d) {
    if (!d.armed) { d.armed = '1'; b.textContent = 'กดอีกครั้งเพื่อยืนยัน'; return true; }
    busy(b, async () => { db = await call_('undoCredit', page.no); go(page); });
    return true;
  }
  return false;
}

/** แบบฟอร์มของ อค.03 คืน true ถ้าจัดการแล้ว */
function creditSubmit(form, f, button) {
  const kind = form.dataset.creditNew;
  const action = form.dataset.creditDo;
  if (!kind && !action) return false;
  busy(button, async () => {
    if (kind) {
      const items = [...form.querySelectorAll('[data-material]')].map((row) => Object.fromEntries([...row.querySelectorAll('input')].map((x) => [x.name, x.value.trim()])));
      const repairs = [...form.querySelectorAll('[data-buy]:checked')].map((x) => x.dataset.buy);
      db = await call_('saveCredit', { kind, supplier: f.supplier, requester: f.requester, repairs, items, requestId: page.request ? page.request.id : '' });
      go({ name: 'credit', no: db.created });
      return message('ออกใบ ' + db.created + ' แล้ว');
    }
    const no = form.dataset.no;
    const args = action === 'signCredit' ? [f.index, f] : action === 'cancelCredit' ? [f.reason] : [f];
    db = await call_(action, no, ...args);
    go({ name: 'credit', no });
    message('บันทึกแล้ว');
  });
  return true;
}
