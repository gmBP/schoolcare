// หน้าเจ้าหน้าที่: สติกเกอร์ QR 10×15 ซม. ของครุภัณฑ์และห้อง
const qrSvg = (hash, label) => {
  const q = qrcode(0, 'M');
  q.addData(new URL('index.html#' + hash, location.href).href);
  q.make();
  return `<div class="code2d" role="img" aria-label="${esc(label)}">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>`;
};
const SCHOOL = 'โรงเรียนบางพลีราษฎร์บำรุง';
const printedOn = () => new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });

/** แสดงเฉพาะบรรทัดที่มีข้อมูล */
function assetSticker(a) {
  const b = building(a.buildingId);
  const facts = [['ที่ตั้ง', [b && b.name, a.room && 'ห้อง ' + a.room].filter(Boolean).join(' ')], ['ได้มา', a.fy && 'ปีงบประมาณ ' + a.fy],
    ['ผู้ใช้', a.keeper], ['ดูแลโดย', 'งานพัสดุ กลุ่มบริหารงบประมาณ']].filter((f) => f[1]);
  return `<section class="sticker"><div><b class="school">${SCHOOL}</b><span class="small">ครุภัณฑ์ของทางราชการ</span><hr>
    ${qrSvg('asset=' + encodeURIComponent(a.id), 'QR ' + (a.code || a.name))}
    <span class="no${a.code.length > 20 ? ' long' : ''}">${esc(a.code || '(ไม่มีเลข)')}</span><span class="what">${esc(a.name)}</span><hr>
    <dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <div class="end"><div class="scanbox">สแกนเพื่อแจ้งซ่อม / ดูประวัติ</div><div class="fine">ห้ามแกะหรือย้ายโดยไม่แจ้งงานพัสดุ · พิมพ์ ${printedOn()}</div></div></div></section>`;
}

function roomSticker(r) {
  const b = building(r.buildingId);
  const fy = String(db.fy);
  const duties = db.duties.filter((d) => d.buildingId === r.buildingId && d.fy === fy);
  const own = duties.filter((d) => d.room === r.number);
  const keepers = (own.length ? own : duties.filter((d) => !d.room)).map((d) => personName(d.email)).join(', ');
  return `<section class="sticker"><div><b class="school">${SCHOOL}</b><hr>
    <span class="room">ห้อง ${esc(r.number)}</span><span class="where">${esc([b && b.name, r.floor && 'ชั้น ' + r.floor].filter(Boolean).join(' '))}</span>
    ${qrSvg('room=' + encodeURIComponent(r.buildingId) + '/' + encodeURIComponent(r.number), 'QR ห้อง ' + r.number)}
    <span class="call">สแกนแจ้งซ่อมห้องนี้</span><hr>
    <div class="how">1. สแกน QR ด้วยกล้องมือถือ<br>2. เลือกสิ่งที่เสียในห้อง<br>3. แนบรูปแล้วกดส่ง</div>
    ${keepers ? `<div class="end small">ผู้รับผิดชอบห้อง: ${esc(keepers)}</div>` : ''}</div></section>`;
}

VIEWS.stickers = () => {
  $('#view').innerHTML = `<div class="card noprint"><div class="row"><h1>สติกเกอร์ QR ${page.list.length} ดวง</h1><div><button data-printpage class="primary">พิมพ์</button> <button data-stickerback>กลับ</button></div></div>
    <p class="mute">กระดาษ 10×15 ซม. แนวตั้ง ขอบกระดาษ: ไม่มี ขนาด 100%</p></div>
    <div class="stickers">${page.list.join('')}</div>`;
};

/** ปุ่มเกี่ยวกับสติกเกอร์ คืน true ถ้าจัดการแล้ว */
function stickerClick(b, d) {
  if ('printpage' in d) { window.print(); return true; }
  if ('stickerback' in d) { go(page.back); return true; }
  if (!d.label) return false;
  const back = page;
  const show = (list) => go({ name: 'stickers', list, back });
  if (d.label === 'asset') { show([assetSticker(page.data.asset)]); return true; }
  const r = db.rooms.find((x) => x.id === d.id);
  if (d.label === 'room') { show([roomSticker(r)]); return true; }
  busy(b, async () => {
    const list = [];
    for (let n = 1, pages = 1; n <= pages; n++) {
      const res = await call_('findAssets', { buildingId: r.buildingId, room: r.number, page: n });
      pages = res.pages;
      list.push(...res.items.filter((a) => a.status !== 'จำหน่ายแล้ว'));
    }
    if (!list.length) throw new Error('ห้องนี้ยังไม่มีครุภัณฑ์ในทะเบียน');
    show(list.map(assetSticker));
  });
  return true;
}
