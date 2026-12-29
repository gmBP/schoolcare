// หน้าเจ้าหน้าที่: รายงานสถิติ แบบ พ. ค่าเสื่อม และนำเข้าประวัติซ่อมเดิม
const fyStart = (fy) => `${fy - 544}-10-01`;
const RANGES = { month: () => [today().slice(0, 8) + '01', today()], fy: () => [fyStart(db.fy), today()] };

VIEWS.reports = () => {
  page.range = page.range || 'month';
  const [from, to] = page.range === 'custom' ? page.dates : RANGES[page.range]();
  load((s) => {
    page.stats = s;
    const top = Math.max(1, ...s.groups.map((g) => g.cost));
    const types = db.types.map((t) => [t.code, t.code + ' ' + t.name]);
    $('#view').innerHTML = `${pageHead('รายงาน', act('statsCsv', 'ส่งออก CSV'), `${thaiDate(s.from)} ถึง ${thaiDate(s.to)}`)}
      <div class="card"><form data-form="range" class="row"><p>${[['month', 'เดือนนี้'], ['fy', 'ปีงบประมาณ ' + db.fy]].map(([k, t]) => act('range', t, { key: k }, page.range === k ? 'primary' : '')).join(' ')}</p><div class="row">${input('from', 'ตั้งแต่', from, 'type="date" required')}${input('to', 'ถึง', to, 'type="date" required')}<button class="${page.range === 'custom' ? 'primary' : ''}">กำหนดเอง</button></div></form></div>
      ${tiles([[s.total, 'งานซ่อมที่แจ้ง'], [s.done, `ซ่อมเสร็จ${s.total ? ' ร้อยละ ' + Math.round(s.done / s.total * 100) : ''}`], [s.days === '' ? '-' : s.days + ' วัน', 'เวลาปิดเฉลี่ย'], [s.cost, 'ค่าซ่อม (บาท)'], [s.checks, `บำรุงรักษา (ครั้ง)${s.checkCost ? ' · ' + money(s.checkCost) + ' บาท' : ''}`]])}
      ${cols('half', `<div class="card"><h2>ค่าใช้จ่ายตามประเภท</h2>${s.groups.map((g) => `<div class="bar"><span>${esc(g.name)}</span><progress max="${top}" value="${g.cost}"></progress><b>${money(g.cost)}</b></div>`).join('') || '<p class="mute">ยังไม่มีค่าใช้จ่ายในช่วงนี้</p>'}</div>`,
    `<div class="card"><h2>รายงานที่ออกได้</h2>
        <div class="item"><b>ทะเบียนคุมครุภัณฑ์ พ.8-1</b>${formOf('p8', `${select('typeCode', 'ชนิด', types, '', 'เลือก', 'required')}${input('fy', 'ปีงบที่ได้มา (ว่าง = ทุกปี)', '', 'inputmode="numeric"')}`, 'เปิดเพื่อพิมพ์')}</div>
        <div class="item"><b>ค่าเสื่อมราคาประจำปี</b>${formOf('dep', input('fy', 'ปีงบประมาณ', db.fy - 1, 'required inputmode="numeric"'), 'ดาวน์โหลด CSV')}</div>
        <div class="item row"><b>สรุปครุภัณฑ์รายห้อง พ.11</b>${act('go', 'ไปหน้าตรวจประจำปี', { to: 'survey' })}</div>
        <div class="item row"><b>ประวัติซ่อม พ.9 และทะเบียนย้าย</b><button type="button" data-go="assets">เลือกครุภัณฑ์</button></div>
        <div class="item row"><b>รายงานทะเบียนอาคาร</b>${act('go', 'ไปหน้ารายงานอาคาร', { to: 'buildReport' })}</div>
        <div class="item row"><b>บันทึกรายงานผลงานซ่อมในช่วงนี้</b>${act('statsMemo', 'เปิดเพื่อพิมพ์')}</div></div>`)}`;
  }, 'getStats', from, to);
};
ACTS.range = (b, d) => go({ name: 'reports', range: d.key });
FORMS.range = (form, f) => go({ name: 'reports', range: 'custom', dates: [f.from, f.to] });
ACTS.statsCsv = () => { const s = page.stats; saveCsv(`งานซ่อม ${s.from} ถึง ${s.to}`, [['เลขที่', 'วันที่แจ้ง', 'ประเภท', 'สถานที่', 'รายการ', 'ความเร่งด่วน', 'สถานะ', 'เสร็จวันที่', 'ดำเนินการโดย', 'ค่าใช้จ่าย', 'รายงานผล'], ...s.rows.map((r) => [r.no, r.date, r.kind, r.place, r.detail, r.urgency, allowText(r.status), r.doneAt, r.doneBy, r.cost, r.reportNo])]); };
ACTS.statsMemo = () => {
  const s = page.stats;
  openPrint('รายงานผลงานซ่อม', plainMemo('รายงานผลการซ่อมแซมและบำรุงรักษา', just(`ในช่วงวันที่ ${thaiDate(s.from)} ถึงวันที่ ${thaiDate(s.to)} มีงานแจ้งซ่อม ${s.total} งาน ดำเนินการแล้วเสร็จ ${s.done} งาน${s.days === '' ? '' : ` ใช้เวลาเฉลี่ย ${s.days} วัน`} ค่าใช้จ่ายรวม ${money(s.cost)} บาท และบำรุงรักษาครุภัณฑ์ตามรอบ ${s.checks} ครั้ง${s.groups.length ? ' ค่าใช้จ่ายแยกตามประเภทดังนี้' : ''}`) + (s.groups.length ? sheetTable([10, 60, 30], ['ที่', 'ประเภท', 'ค่าใช้จ่าย (บาท)'], s.groups.map((g, i) => [i + 1, esc(g.name), money(g.cost)]), [2]) : ''), db.me.name));
};
FORMS.p8 = (form, f, b) => busy(b, async () => { const res = await call_('getAssetForms', { typeCode: f.typeCode, fy: f.fy }); openPrint(`ทะเบียนคุม พ.8-1 ${res.assets.length} แผ่น`, res.assets.map(p8Sheet).join('')); });
FORMS.dep = (form, f, b) => busy(b, async () => {
  const res = await call_('getDepreciation', f.fy);
  if (!res.rows.length) throw new Error(`ไม่มีครุภัณฑ์ที่คิดค่าเสื่อมปีงบ ${f.fy}${res.missing ? ` · ${res.missing} รายการยังไม่มีราคา อายุ หรือวันที่ได้มา` : ''}`);
  saveCsv('ค่าเสื่อมราคา ' + f.fy, [['เลขครุภัณฑ์', 'รายการ', 'วันที่ได้มา', 'ราคา', 'อายุใช้งาน (ปี)', 'ค่าเสื่อมปี ' + f.fy, 'ค่าเสื่อมสะสม', 'มูลค่าสุทธิ'], ...res.rows.map((r) => [r.code, r.name, r.acquired, r.price, r.life, r.year, r.total, r.net])]);
  message(`ดาวน์โหลดแล้ว ${res.rows.length} รายการ${res.missing ? ` · อีก ${res.missing} รายการคิดไม่ได้เพราะไม่มีราคา อายุ หรือวันที่ได้มา` : ''}`);
});
/** พ.8-1 พ.9 และทะเบียนย้าย จากหน้าครุภัณฑ์ */
ACTS.assetForm = (b, d) => busy(b, async () => {
  const res = await call_('getAssetForms', { id: page.data.asset.id });
  const [a] = res.assets;
  openPrint(d.key === 'p8' ? 'แบบ พ.8-1' : d.key === 'p9' ? 'แบบ พ.9' : 'ทะเบียนเคลื่อนย้าย', d.key === 'p8' ? p8Sheet(a) : d.key === 'p9' ? p9Sheet(a, res.repairs) : moveSheet(a, res.moves));
});

// ---------- นำเข้าประวัติซ่อมเดิม ----------

const importCard = () => `<div class="card"><h2>นำเข้าประวัติซ่อมเดิม</h2><p class="mute">คัดลอกจาก Google Sheets แล้ววางได้เลย เรียงคอลัมน์: เลขครุภัณฑ์หรือชื่ออาคาร · วันที่ · รายการที่ซ่อม · ผู้ดำเนินการ · จำนวนเงิน · เลขที่เอกสาร</p>
  <form data-form="oldRepairs"><label>วางข้อมูล (ครั้งละไม่เกิน 1,000 แถว)<textarea name="text" rows="5" required></textarea></label><div class="choice"><button value="check">ตรวจก่อน</button><button class="primary" value="save">นำเข้า</button></div></form><div id="importDone"></div></div>`;
FORMS.oldRepairs = (form, f, b) => busy(b, async () => {
  const rows = f.text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split('\t'));
  if (rows[0] && !/\d/.test(rows[0][1] || '')) rows.shift(); // แถวหัวตาราง
  const res = await call_('importOldRepairs', rows, b.value !== 'save');
  if (res.saved) form.reset();
  $('#importDone').innerHTML = `<p><b>${res.saved ? 'นำเข้าแล้ว' : 'พร้อมนำเข้า'} ${res.count} รายการ</b>${res.same ? ` · ซ้ำกับที่มีแล้ว ${res.same}` : ''}${res.skipped ? ` · ข้าม ${res.skipped}` : ''}</p>${res.problems.length ? table(['แถว', 'ข้อมูล', 'เหตุที่ข้าม'], res.problems.map((p) => `<tr><td>${p.line}</td><td>${esc(p.text)}</td><td>${esc(p.why)}</td></tr>`)) : ''}`;
});
