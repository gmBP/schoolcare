// เอกสารพิมพ์ทุกแบบนอกจาก อค.03-05: วัดขอบและคอลัมน์ตามแบบในแคนวาส ฟอนต์ TH Sarabun New 16pt ทั้งหมด
const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
/** 26 ธ.ค. 69 หรือปีเต็มเมื่อ full */
const shortDate = (iso, full) => (iso ? Number(iso.slice(8, 10)) + ' ' + MON[Number(iso.slice(5, 7)) - 1] + ' ' + String(Number(iso.slice(0, 4)) + 543).slice(full ? 0 : -2) : '');
const DIRECTOR = 'ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง';
const OFFICE = 'โรงเรียนบางพลีราษฎร์บำรุง';
const BUDGET = 'กลุ่มบริหารงบประมาณ';

/** ตารางในเอกสาร widths เป็นร้อยละ mid = ลำดับคอลัมน์ที่จัดกลาง */
const sheetTable = (widths, head, rows, mid = []) => `<table><colgroup>${widths.map((w) => `<col width="${w}%">`).join('')}</colgroup>${head ? `<thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>` : ''}
  <tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${mid.includes(i) ? ' class="mid"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const ln = (...pairs) => `<div class="ln">${pairs.map(([k, v]) => memoLine(k, v || '')).join('')}</div>`;
const just = (text) => `<div class="just">${text}</div>`;
const signBox = (position, name, n = 47) => `<div class="sg">ลงชื่อ ${dots(n)}<br>(${name ? esc(name) : dots(n - 1)})<br>${esc(position)}</div>`;
const signRow = (list, cls = '') => `<div class="signs ${cls}">${list.join('')}</div>`;
const formHead = (title, sub) => `<div class="fh"><b>${esc(title)}</b>${sub ? '<br>' + esc(sub) : ''}</div>`;
const landHead = (title, code) => `<div class="lh"><span></span><b>${esc(title)}</b><b>${code || ''}</b></div>`;
const photoTag = (type, key, id, alt) => `<img data-photo="${esc([type, key, id].join('|'))}" alt="${esc(alt || 'ภาพถ่าย')}">`;

/** ช่องความเห็นท้ายบันทึก แสดงผลเฉพาะขั้นที่กดในระบบ ขั้นที่ลงนามบนกระดาษเว้นไว้ */
function opinion(s, i, steps, mode) {
  const last = i === steps.length - 1;
  const on = (v) => memoBox(s.online && s.result === v);
  const note = `ความเห็น ${s.online && s.note ? esc(s.note) : dots(42)}`;
  const body = mode === 'ack' || (mode === 'dispose' && i === 0) ? `${on('yes')}ทราบ<br>${note}` : `${on('yes')}อนุมัติ &nbsp;${on('no')}ไม่อนุมัติ<br>${note}`;
  return `<div class="cell"><b>${last ? 'ความเห็นของ' : 'ความเห็น'}${esc(s.role)}</b><div>${body}</div>${memoSign(s.name, memoTitle(s), s)}</div>`;
}
const opinions = (d, mode) => `<div class="opinions">${d.steps.map((s, i) => opinion(s, i, d.steps, mode)).join('')}</div>`;

const PEOPLE_ROLE = (i) => (i === 0 ? 'ประธานคณะกรรมการ' : 'กรรมการ');
const peopleList = (people) => `<div class="people">${people.map((p, i) => `<span>${i + 1}.</span><span>ชื่อ ${esc(p.name)}</span><span>ตำแหน่ง ${p.title ? esc(p.title) : dots(24)}</span><span>${PEOPLE_ROLE(i)}</span>`).join('')}</div>`;
const peopleSigns = (people, head) => signRow(people.map((p, i) => signBox(i === 0 ? head : 'กรรมการ', p.name, 20)), 'three');

// ข้อความตามระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 ใช้ในบันทึกและคำสั่งเหมือนกัน
const LAW = 'อาศัยอำนาจตามความในระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 หมวด 9 การบริหารพัสดุ';
const LAW_CHECK = `เพื่อให้การดำเนินการเกี่ยวกับการตรวจสอบพัสดุ เป็นไปด้วยความเรียบร้อย ถูกต้องตามระเบียบของทางราชการ ${LAW} ส่วนที่ 3 การบำรุงรักษา การตรวจสอบ ข้อ 214 เมื่อผู้แต่งตั้งได้รับรายงานจากผู้รับผิดชอบในการตรวจสอบพัสดุตามข้อ 213 และปรากฏว่ามีพัสดุชำรุด เสื่อมสภาพ หรือสูญไป หรือไม่จำเป็นต้องใช้ในหน่วยงานของรัฐต่อไป ให้แต่งตั้งคณะกรรมการสอบหาข้อเท็จจริง`;
const LAW_CHECK_DO = (days) => `ให้คณะกรรมการฯ ที่ได้รับแต่งตั้งดำเนินการให้เป็นไปตามระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 หมวด 9 การบริหารพัสดุ ส่วนที่ 3 การบำรุงรักษา การตรวจสอบ ข้อ 214 โดยสอบหาสาเหตุและผู้ที่ต้องรับผิด พร้อมเสนอความเห็นและวิธีจำหน่าย อย่างเคร่งครัด และรายงานผลให้ผู้อำนวยการโรงเรียนทราบภายใน ${esc(days)} วัน`;
const LAW_SALE = `เพื่อให้การดำเนินการเกี่ยวกับการจำหน่ายพัสดุ เป็นไปด้วยความเรียบร้อย ถูกต้องตามระเบียบของทางราชการ ${LAW} ส่วนที่ 4 การจำหน่ายพัสดุ ข้อ 215 หลังจากการตรวจสอบแล้ว พัสดุใดหมดความจำเป็นหรือหากใช้ในหน่วยงานของรัฐต่อไปจะสิ้นเปลืองค่าใช้จ่ายมาก ให้เจ้าหน้าที่เสนอรายงานต่อหัวหน้าหน่วยงานของรัฐ เพื่อพิจารณาสั่งให้ดำเนินการตามวิธีการอย่างใดอย่างหนึ่ง`;
const LAW_SALE_DO = (way) => `ให้คณะกรรมการฯ ที่ได้รับแต่งตั้งดำเนินการให้เป็นไปตามระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560 หมวด 9 การบริหารพัสดุ ส่วนที่ 4 การจำหน่ายพัสดุ ข้อ 215${way === 'ขาย' ? ' (1) (ก)' : ''} โดยเคร่งครัด และรายงานผลให้ผู้อำนวยการโรงเรียนทราบ`;
const SALE_HOW = (way) => (way === 'ขาย' ? 'จำหน่ายพัสดุโดยวิธีเฉพาะเจาะจง' : 'จำหน่ายพัสดุโดยวิธี' + way);

const memo = (d, group, attach, body, foot) => `<div class="sheet">${memoHead(DOC_META[d.kind].code, group, d.no, d.createdAt, d.subject, d)}${attach ? `<div><b>สิ่งที่ส่งมาด้วย</b> ${attach}</div>` : ''}${body}${foot}</div>`;
/** คำสั่งโรงเรียน ตราครุฑ 3 ซม. เลขและวันที่เว้นไว้จนบันทึกเลขคำสั่งแล้ว */
const orderSheet = (title, no, date, body) => `<div class="sheet order"><div class="oh"><img src="garuda.png" alt="ตราครุฑ"><br><b>คำสั่ง${OFFICE}</b><br>ที่ ${no ? esc(no) : dots(10) + '/' + db.fy}<br><b>เรื่อง ${esc(title)}</b><br>——————————</div>
  ${body}${just('ทั้งนี้ ตั้งแต่บัดนี้เป็นต้นไป')}<div class="center">สั่ง ณ วันที่ ${date ? Number(date.slice(8)) + ' เดือน ' + MONTHS[Number(date.slice(5, 7)) - 1] + ' พ.ศ. ' + (Number(date.slice(0, 4)) + 543) : `${dots(8)} เดือน ${dots(20)} พ.ศ. ${dots(12)}`}</div><div class="own">${signBox(DIRECTOR)}</div></div>`;
const listSheet = (code, title, d, table, foot) => `<div class="sheet"><div class="right"><b>${code}</b></div><div class="center"><b>${title}</b><br>สิ่งที่ส่งมาด้วยบันทึกข้อความที่ ${esc(d.no)} ลงวันที่ ${thaiDate(d.createdAt)}</div>${table}${foot}</div>`;
const money = (n) => (n === '' || n === undefined ? '' : Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 }));

const DOC_META = {
  reno: { code: 'อค.02', label: 'ขอปรับปรุงอาคาร', area: 'อาคารสถานที่' }, maint: { code: 'อค.06', label: 'รายงานบำรุงรักษา', area: 'พัสดุ' },
  committee: { code: 'อค.07.1', label: 'ขอตั้งกรรมการสอบข้อเท็จจริง', area: 'พัสดุ' }, fact: { code: 'อค.07.2', label: 'ผลสอบข้อเท็จจริง', area: 'พัสดุ' },
  dispose: { code: 'อค.07', label: 'ขออนุญาตจำหน่าย', area: 'พัสดุ' }, sale: { code: 'อค.07.3', label: 'ขอตั้งกรรมการจำหน่าย', area: 'พัสดุ' }, move: { code: 'แบบเคลื่อนย้าย', label: 'ขอเคลื่อนย้ายครุภัณฑ์', area: 'พัสดุ' },
};

/** แผ่นทั้งหมดของเอกสารหนึ่งฉบับ checks ใช้กับ อค.06 เท่านั้น */
const DOC_SHEETS = {
  reno(d) {
    const x = d.data;
    const who = `ด้วย${esc(x.group)} สังกัด${esc(x.division)}`;
    const signs = signRow([signBox('ผู้ขออนุญาต', x.requester), signBox('หัวหน้ากลุ่ม/งาน')], 'end');
    const title = (t) => `<div class="center"><b>${t}<br>รายการปรับปรุง${esc(d.subject)}<br>${OFFICE}</b></div><hr class="short">`;
    const list = (items) => `<div class="items">${items.map((t, i) => `<div>${i + 1}. ${esc(t)}</div>`).join('')}</div>`;
    // ลำดับช่องตามแบบ: หัวหน้าอาคาร | รองทั่วไป, หัวหน้าพัสดุ | รองงบประมาณ, ผอ.
    const cell = (s) => `<div class="cell"><b>${s.role === 'ผู้อำนวยการโรงเรียน' ? 'ความเห็นของ' : 'ความเห็น'}${esc(s.role)}</b><div>${s.online ? `${s.result === 'yes' ? 'อนุมัติ' : 'ไม่อนุมัติ'} ${esc(s.note)}` : dots(66)}</div>${memoSign(s.name, memoTitle(s), s)}</div>`;
    const steps = [0, 2, 1, 3, 4].map((i) => d.steps[i]).filter(Boolean);
    return [`<div class="sheet">${memoHead('อค.02', '', d.no, d.createdAt, 'ขออนุญาตดำเนินการปรับปรุง' + d.subject, d)}
      <div class="attach"><b>สิ่งที่ส่งมาด้วย</b><span>1. รายละเอียดการขออนุญาตปรับปรุงซ่อมแซมอาคารสถานที่${d.files.length ? '<br>2. ภาพถ่ายประกอบรายละเอียดการขออนุญาตฯ' : ''}</span></div>
      ${just(`${who} รับผิดชอบดูแล ปรับปรุง และพัฒนา${esc(x.place)} พบว่า${esc(x.problem)} เพื่อให้อาคารสถานที่เหมาะสมและปลอดภัย จึงใคร่ขออนุญาตดำเนินการโดยมีรายละเอียดดังแนบ`)}
      <div class="indent">จึงเรียนมาเพื่อทราบและโปรดอนุมัติ</div><div class="own">${signBox('ผู้ขออนุญาต', x.requester)}</div><div class="opinions">${steps.map(cell).join('')}</div></div>`,
    `<div class="sheet">${title('รายละเอียดการขออนุญาตปรับปรุงซ่อมแซมอาคารสถานที่')}${just(`${who} พบว่า${esc(x.problem)} รายละเอียดดังต่อไปนี้`)}
      ${x.remove.length ? `<b>รายการรื้อถอน</b>${list(x.remove)}` : ''}<b>รายการปรับปรุง/ซ่อมแซมใหม่</b>${list(x.add)}${x.estimate ? `<div>ประมาณการค่าใช้จ่าย ${money(x.estimate)} บาท</div>` : ''}${x.repairs && x.repairs.length ? `<div>อ้างอิงงานแจ้งซ่อม ${x.repairs.map(esc).join(', ')}</div>` : ''}
      ${x.clause ? just('อนึ่ง ในการทำงานครั้งนี้ ผู้รับจ้างจะต้องใช้วัสดุที่ได้มาตรฐานผลิตภัณฑ์อุตสาหกรรม (มอก.) และใช้ช่างที่มีฝีมือ ความชำนาญ และประสบการณ์ หากมีความเสียหายใด ๆ ผู้รับจ้างต้องซ่อมแซมให้เรียบร้อยก่อนส่งมอบงาน') : ''}${signs}</div>`,
    d.files.length ? `<div class="sheet">${title('ภาพถ่ายประกอบรายละเอียดการขออนุญาตปรับปรุงซ่อมแซมอาคารสถานที่')}<div class="pictures">${d.files.map((id, i) => `<figure>${photoTag('doc', d.no, id)}<figcaption>ภาพที่ ${i + 1}</figcaption></figure>`).join('')}</div>${signs}</div>` : ''].join('');
  },
  maint(d, checks = []) {
    const x = d.data;
    const when = x.dates[0] === x.dates[1] ? 'เมื่อวันที่ ' + thaiDate(x.dates[0]) : `ระหว่างวันที่ ${thaiDate(x.dates[0])} ถึงวันที่ ${thaiDate(x.dates[1])}`;
    const ac = x.form === 'ac';
    const u = esc(x.unit || 'รายการ');
    return memo(d, BUDGET, `แบบบันทึก${ac ? 'การซ่อมบำรุงเครื่องปรับอากาศ' : 'การบำรุงรักษาครุภัณฑ์'} จำนวน ${x.sums.reduce((a, b) => a + b, 0)} แผ่น`,
      just(`ตามแผนบำรุงรักษาครุภัณฑ์ ได้ดำเนินการ${ac ? 'ล้างและ' : ''}ตรวจสอบ${esc(x.typeName)} ${when} ภาคเรียนที่ ${esc(x.term)} ปีการศึกษา ${esc(x.year)} จำนวน ${x.sums.reduce((a, b) => a + b, 0)} ${u} ดำเนินการโดย${esc(x.doneBy)} ผลการดำเนินการ พบว่า สภาพปกติ ${x.sums[0]} ${u} · ใช้งานได้แต่มีอุปกรณ์ที่ต้องแก้ไข ${x.sums[1]} ${u} · ใช้งานไม่ได้ ${x.sums[2]} ${u}${x.cost ? ` ค่าใช้จ่าย ${money(x.cost)} บาท` : ''} โดยมีรายละเอียดตามสิ่งที่ส่งมาด้วย`)
      + just('จึงเรียนมาเพื่อโปรดทราบ'), `<div class="own">${signBox('ผู้รายงาน', personName(d.by))}</div>${opinions(d, 'ack')}`) + checks.map((c) => checkSheet(c, x)).join('');
  },
  committee(d) {
    const x = d.data;
    const n = x.items.length;
    return memo(d, BUDGET, '1. บัญชีรายการครุภัณฑ์ จำนวน 1 แผ่น 2. ร่างคำสั่ง จำนวน 1 ฉบับ', just(LAW_CHECK) + just(`จึงขอแต่งตั้งคณะกรรมการสอบหาข้อเท็จจริงพัสดุชำรุด จำนวน ${n} รายการ ดังนี้`) + peopleList(x.people) + just(LAW_CHECK_DO(x.days)) + just('จึงเรียนมาเพื่อโปรดพิจารณา'), `<div class="own">${signBox('ผู้ขออนุญาต', x.requester)}</div>${opinions(d, 'dispose')}`)
      + listSheet('อค.07.1', 'บัญชีรายการครุภัณฑ์ที่ขอให้สอบหาข้อเท็จจริง', d, sheetTable([7, 27, 22, 12, 21, 11], ['ที่', 'เลขครุภัณฑ์', 'รายการ', 'ปีที่ได้มา', 'สภาพ', 'หมายเหตุ'], x.items.map((v, i) => [i + 1, esc(v.code), esc(v.name), esc(v.fy), esc(v.reason), '']), [3]), peopleSigns(x.people, 'ประธานกรรมการ'))
      + orderSheet('แต่งตั้งคณะกรรมการสอบหาข้อเท็จจริง', x.orderNo, x.orderDate, just(LAW_CHECK) + just(`จึงขอแต่งตั้งคณะกรรมการสอบหาข้อเท็จจริงพัสดุชำรุด จำนวน ${n} รายการ ตามบัญชีรายการที่แนบบันทึกข้อความ <span class="nowrap">ที่ ${esc(d.no)}</span> ดังนี้`) + peopleList(x.people) + just(LAW_CHECK_DO(x.days)));
  },
  fact(d) {
    const x = d.data;
    const way = (w) => memoBox(x.way === w) + w;
    return memo(d, BUDGET, '1. สำเนาคำสั่งแต่งตั้งคณะกรรมการ 2. ภาพถ่ายสภาพครุภัณฑ์', just(`ตามคำสั่งโรงเรียนที่ ${esc(x.refOrder)} คณะกรรมการได้สอบหาข้อเท็จจริงครุภัณฑ์ดังต่อไปนี้แล้ว`)
      + sheetTable([7, 32, 27, 34], ['ที่', 'เลขครุภัณฑ์', 'รายการ', 'สภาพ'], x.items.map((v, i) => [i + 1, esc(v.code), esc(v.name), esc(v.reason)]))
      + ln(['สาเหตุ', x.cause]) + `<div>ผู้ที่ต้องรับผิด ${memoBox(!x.liable)}ไม่มี &nbsp;${memoBox(!!x.liable)}มี ได้แก่ ${x.liable ? esc(x.liable) : dots(36)}</div>
      <div>ความเห็น ${memoBox(x.opinion === 'ควรจำหน่าย')}ควรจำหน่าย &nbsp;${memoBox(x.opinion === 'ควรซ่อมใช้ต่อ')}ควรซ่อมใช้ต่อ &nbsp;${memoBox(x.opinion === 'อื่น ๆ')}อื่น ๆ ${x.opinionNote ? esc(x.opinionNote) : dots(20)}</div>
      <div>วิธีจำหน่าย ${['ขาย', 'แลกเปลี่ยน', 'โอน', 'แปรสภาพหรือทำลาย'].map(way).join(' &nbsp;')}</div>` + just('จึงเรียนมาเพื่อโปรดพิจารณา'), peopleSigns(x.people, 'ประธานกรรมการ') + opinions(d, 'dispose')) + photoSheet(d, 'ภาพถ่ายสภาพครุภัณฑ์');
  },
  dispose(d) {
    const x = d.data;
    const many = x.items.some((v) => v.newCode);
    return memo(d, BUDGET, 'ภาพถ่ายสภาพครุภัณฑ์ และประวัติการซ่อม', just(`ด้วยครุภัณฑ์ตามรายการต่อไปนี้${many ? 'ชำรุด ซ่อมแซมไม่คุ้มค่า และได้จัดหาครุภัณฑ์ทดแทนแล้ว' : 'ชำรุด เสื่อมสภาพ หรือซ่อมแซมไม่คุ้มค่า'} จึงขออนุญาตดำเนินการจำหน่ายตามระเบียบพัสดุ`)
      + sheetTable(many ? [6, 24, 16, 11, 19, 24] : [7, 30, 24, 13, 26], ['ที่', 'เลขครุภัณฑ์', 'รายการ', 'ปีที่ได้มา', 'สภาพ / เหตุผล', ...(many ? ['ครุภัณฑ์ทดแทน'] : [])], x.items.map((v, i) => [i + 1, esc(v.code), esc(v.name), esc(v.fy), esc(v.reason), ...(many ? [esc(v.newCode)] : [])]), [3])
      + just('จึงเรียนมาเพื่อโปรดพิจารณาอนุญาต'), `<div class="own">${signBox('ผู้ขออนุญาต', x.requester)}</div>${opinions(d, 'dispose')}`) + photoSheet(d, 'ภาพถ่ายสภาพครุภัณฑ์');
  },
  sale(d) {
    const x = d.data;
    const n = x.items.length;
    const total = x.items.reduce((s, v) => s + (Number(v.price) || 0), 0);
    return memo(d, BUDGET, '1. บัญชีรายการครุภัณฑ์ จำนวน 1 แผ่น 2. ร่างคำสั่ง จำนวน 1 ฉบับ', just(LAW_SALE) + just(`จึงขอแต่งตั้งคณะกรรมการเพื่อดำเนินการ${SALE_HOW(x.way)} จำนวน ${n} รายการ ดังนี้`) + peopleList(x.people) + just(LAW_SALE_DO(x.way)) + just('จึงเรียนมาเพื่อโปรดพิจารณา'), `<div class="own">${signBox('ผู้ขออนุญาต', x.requester)}</div>${opinions(d, 'dispose')}`)
      + listSheet('อค.07.3', 'บัญชีรายการครุภัณฑ์ที่จะจำหน่าย', d, sheetTable([7, 27, 20, 12, 16, 18], ['ที่', 'เลขครุภัณฑ์', 'รายการ', 'ปีที่ได้มา', 'ราคาที่ได้มา (บาท)', 'สภาพ'], [...x.items.map((v, i) => [i + 1, esc(v.code), esc(v.name), esc(v.fy), money(v.price), esc(v.reason)]), ['', '', '<b>รวม</b>', '', `<b>${total ? money(total) : ''}</b>`, '']], [3, 4]), peopleSigns(x.people, 'ประธานคณะกรรมการ'))
      + orderSheet('แต่งตั้งคณะกรรมการจำหน่ายพัสดุ', x.orderNo, x.orderDate, just(LAW_SALE) + just(`จึงขอแต่งตั้งคณะกรรมการเพื่อดำเนินการ${SALE_HOW(x.way)} จำนวน ${n} รายการ ตามบัญชีรายการที่แนบบันทึกข้อความ <span class="nowrap">ที่ ${esc(d.no)}</span> ดังนี้`) + peopleList(x.people) + just(LAW_SALE_DO(x.way)));
  },
  move(d) {
    const x = d.data;
    const to = x.to.building + ' / ' + x.to.room;
    const [officer, head, deputy] = d.steps;
    const note = (s, label) => `<div class="cell"><b>${label}</b><div>${s.online ? `${s.result === 'yes' ? 'เห็นชอบ' : 'ไม่เห็นชอบ'} ${esc(s.note)}` : dots(45)}</div>${memoSign(s.name, memoTitle(s), s)}</div>`;
    return `<div class="sheet form">${formHead('แบบบันทึกการขอเคลื่อนย้ายครุภัณฑ์', 'งานพัสดุ กลุ่มบริหารงบประมาณ ' + OFFICE)}<div class="right">วันที่ ${thaiDate(d.createdAt)}</div>
      ${ln(['ข้าพเจ้า', x.requester], ['ตำแหน่ง', x.title])}${ln(['กลุ่มสาระ/ฝ่ายงาน', x.department])}${ln(['มีความประสงค์จะเคลื่อนย้ายครุภัณฑ์เพื่อไปใช้ในงาน', x.purpose])}
      ${sheetTable([5, 28, 16, 9, 15, 15, 12], ['ที่', 'เลขครุภัณฑ์', 'ชื่อครุภัณฑ์', 'จำนวน', 'เดิม (อาคาร/ห้อง)', 'ใหม่ (อาคาร/ห้อง)', 'หมายเหตุ'], x.items.map((v, i) => [i + 1, esc(v.code), esc(v.name), 1, esc(v.from), esc(to), '']), [3, 4, 5])}
      ${signRow([signBox('ผู้ขอเคลื่อนย้ายครุภัณฑ์', x.requester), memoSign(officer.name, memoTitle(officer), officer)])}<div class="opinions">${note(head, 'ความเห็นของหัวหน้างานพัสดุ')}${note(deputy, 'ความเห็นของรองผู้อำนวยการ')}</div>
      <div class="foot"><span>รหัสบันทึกข้อความ <b>${esc(d.no)}</b><br>แนบเอกสารประกอบทุกครั้ง</span>${memoQr(d)}</div></div>`;
  },
};
const photoSheet = (d, title) => (d.files.length ? `<div class="sheet"><div class="center"><b>${title}</b><br>แนบบันทึกข้อความที่ ${esc(d.no)}</div><div class="pictures">${d.files.map((id, i) => `<figure>${photoTag('doc', d.no, id)}<figcaption>ภาพที่ ${i + 1}</figcaption></figure>`).join('')}</div></div>` : '');

/** แบบบันทึกรายเครื่อง อค.06.1 (แอร์) หรือ อค.06.2 (ชนิดอื่น) */
function checkSheet(c, period) {
  const a = c.asset || {};
  const where = buildingName(c.buildingId) + (c.room ? ' ห้อง ' + c.room : '');
  const tick = (on, t) => `${on ? '☑' : '☐'} ${t}`;
  if (c.form !== 'ac') {
    const val = (x, v) => (x.mode === 'clean' ? '' : x.value === v ? '✓' : '');
    return `<div class="sheet form"><div class="right"><b>อค.06.2</b></div>${formHead('แบบบันทึกการบำรุงรักษาครุภัณฑ์ ' + OFFICE, 'ปีงบประมาณ ' + fiscalOf(c.date))}
      ${ln(['เลขครุภัณฑ์', a.code], ['รายการ', a.name])}${ln(['ที่ตั้ง', where], ['วันที่ดำเนินการ', thaiDate(c.date)])}
      ${sheetTable([7, 38, 10, 12, 11, 22], ['ที่', 'รายการตรวจสอบ', 'ปกติ', 'ผิดปกติ', 'เปลี่ยน', 'หมายเหตุ'], c.items.map((x, i) => [i + 1, esc(x.name), val(x, 'ปกติ'), val(x, 'ผิดปกติ'), val(x, 'เปลี่ยน'), esc([x.mode === 'number' ? x.value + ' ' + x.unit : x.mode === 'clean' ? x.value.join(', ') : '', x.note].filter(Boolean).join(' '))]), [2, 3, 4])}
      ${ln(['สรุปผล', [SUMMARY.general[c.summary], c.note].filter(Boolean).join(' · ')])}${ln(['ดำเนินการโดย', c.doneBy], ...(c.cost ? [['ค่าใช้จ่าย (บาท)', money(c.cost)]] : []))}
      ${c.files.length ? `<b>ภาพหลักฐาน</b><div class="evidence">${c.files.map((id) => photoTag('check', c.id, id)).join('')}</div>` : ''}${signRow([signBox('ผู้ดำเนินการ', c.doneBy), signBox('ผู้ตรวจสอบ')], 'end')}</div>`;
  }
  const row = (x) => {
    const note = `<td>${x.name.startsWith('2.2') && (c.extra.volt || c.extra.amp) ? `แรงดัน: ${esc(c.extra.volt || '-')} V<br>กระแส: ${esc(c.extra.amp || '-')} A` : x.mode === 'clean' ? esc(x.note) : ''}</td>`;
    if (x.mode === 'number') return `<tr><td>${esc(x.name)}</td><td colspan="5">${esc(x.value)} ${esc(x.unit)}</td>${note}</tr>`;
    if (x.mode === 'clean') return `<tr><td>${esc(x.name)}</td>${CHECK_OPTIONS.clean.map((v, i) => `<td${i === 2 ? ' colspan="2"' : ''}>${tick(x.value.includes(v), v)}</td>`).join('')}${note}</tr>`;
    const bad = x.value === 'ผิดปกติ' || x.value === 'เปลี่ยน';
    return `<tr><td>${esc(x.name)}</td><td>${tick(x.value === 'ปกติ', 'ปกติ')}</td><td colspan="4">${tick(bad, x.value === 'เปลี่ยน' ? 'เปลี่ยน' : 'ผิดปกติ')} / สาเหตุ ${bad && x.note ? esc(x.note) : dots(34)}</td>${note}</tr>`;
  };
  const cell = (k, v) => `<div><b>${k}</b><br>${esc(v || '') || '&nbsp;'}</div>`;
  return `<div class="sheet form ac"><div class="achead">${formHead('แบบบันทึกการซ่อมบำรุงเครื่องปรับอากาศ ' + OFFICE, `ภาคเรียนที่ ${period.term} ปีการศึกษา ${period.year}`)}<b>อค.06.1</b></div>
    <div class="acbox five">${cell('เลขครุภัณฑ์', a.code)}${cell('รหัสเครื่อง', a.machineNo)}${cell('อาคาร / ห้อง', where)}${cell('วันที่ตรวจ', shortDate(c.date, true))}${cell('วันที่บำรุงรักษา', shortDate(c.date, true))}</div>
    <div class="acbox three">${cell('ยี่ห้อ / รุ่น', a.brand)}${cell('BTU', a.spec)}${cell('ช่างผู้ดำเนินการ', c.doneBy)}</div>
    <table><colgroup>${[28, 11.5, 11.5, 12.5, 12.5, 10, 14].map((w) => `<col width="${w}%">`).join('')}</colgroup><tr class="head"><td>รายการตรวจสอบ</td><td>เป่าฝุ่น</td><td>ดูดฝุ่น</td><td colspan="2">ล้างทำความสะอาด</td><td>อื่นๆ</td><td>หมายเหตุ</td></tr>
      ${c.items.map((x) => (x.group ? `<tr class="group"><td colspan="7">${esc(x.group)}</td></tr>` : '') + row(x)).join('')}</table>
    <div class="acsum"><div><b>3. สรุปผลการทำงาน</b>${SUMMARY.ac.map((t, i) => `<div>${tick(String(i) === c.summary, t)}</div>`).join('')}${c.result ? `<div>ผลการทำงาน ${esc(c.result)}</div>` : ''}<div class="note"><b>หมายเหตุ</b> เมื่อต้องซ่อมบำรุงเพิ่มเติม ${c.note ? esc(c.note) : dots(38)}</div></div>
      <div><b>ภาพหลักฐานการล้างเครื่อง</b><div class="evidence">${c.files.map((id) => photoTag('check', c.id, id)).join('')}</div>${signRow([signBox('ช่างผู้ดำเนินการ', c.doneBy, 32), signBox('ผู้ตรวจสอบ/ผู้บริหาร', '', 32)])}</div></div></div>`;
}
const fiscalOf = (day) => Number(day.slice(0, 4)) + 543 + (Number(day.slice(5, 7)) >= 10 ? 1 : 0);

// ---------- แบบ พ. และทะเบียน ----------

/** แบบ พ.8-1 แสดงเฉพาะบรรทัดที่มีข้อมูล */
function p8Sheet(a) {
  const m2 = (n) => (n === '' || n === undefined ? '' : money2(n));
  const facts = (...list) => { const has = list.filter((f) => f[1]); return has.length ? ln(...has) : ''; };
  const rows = [[shortDate(a.acquired), esc(a.docNo), 'รับ' + esc(a.name), 1, m2(a.price), m2(a.price), esc(a.life), Number(a.life) ? (100 / a.life).toLocaleString('th-TH', { maximumFractionDigits: 2 }) + '%' : '', '', '', m2(a.price), a.room ? 'ห้อง ' + esc(a.room) : '', ''],
    ...a.rows.map((r) => ['30 ก.ย. ' + r.fy.slice(-2), '', 'ค่าเสื่อมปี ' + r.fy, '', '', '', '', '', m2(r.year), m2(r.total), m2(r.net), '', ''])];
  return `<div class="sheet land">${landHead('ทะเบียนคุมครุภัณฑ์' + (a.fy ? ' ปีงบประมาณ ' + a.fy : ''), 'แบบ พ.8-1')}${facts(['อาคาร', buildingName(a.buildingId)], ['ห้อง', a.room], ['สังกัด/กลุ่มสาระ', a.department])}
    ${ln(['ส่วนราชการ', 'สำนักงานคณะกรรมการการศึกษาขั้นพื้นฐาน'], ['หน่วยงาน', OFFICE])}
    ${facts(['แผ่นที่', a.typeCode && a.seq ? `${a.typeCode}/${a.seq}/${a.fy.slice(-2)}` : ''], ['ชื่อครุภัณฑ์', a.name], ['ลักษณะ/คุณสมบัติ', a.spec], ['รุ่น/แบบ', a.brand])}
    ${facts(['ประเภทครุภัณฑ์', a.typeCode.slice(0, 2) + ' ' + a.group], ['รหัส', a.code], ['ชื่อผู้ขาย', a.seller])}${facts(['ที่อยู่', a.sellerAddress], ['โทร.', a.sellerPhone])}${facts(['ประเภทของงบประมาณ', a.budget], ['วิธีการที่ได้มา', a.method])}
    ${sheetTable([8, 7, 13, 6, 8, 8, 6, 6, 8, 8, 8, 7, 7], ['วัน เดือน ปี', 'เลขที่เอกสาร', 'รายการ', 'จำนวนหน่วย', 'ราคาต่อหน่วย/ชุด/กลุ่ม', 'มูลค่ารวม', 'อายุการใช้งาน/ปี', 'อัตราค่าเสื่อมราคา', 'ค่าเสื่อมราคาประจำปี', 'ค่าเสื่อมราคาสะสม', 'มูลค่าสุทธิ', 'สถานที่ตั้งครุภัณฑ์', 'หมายเหตุ'], rows, [3, 6, 7, 11])}
    <div class="foot">${qrSvg('asset=' + encodeURIComponent(a.id), 'QR ' + a.code)}<div class="sg">ลงชื่อ ${dots(50)} ผู้รับผิดชอบ<br>(${a.keeper ? esc(a.keeper) : dots(50)})<br>ตำแหน่ง ${dots(30)}</div></div></div>`;
}

const p9Sheet = (a, list) => `<div class="sheet land">${landHead('ประวัติการซ่อมบำรุงรักษาทรัพย์สิน', 'แบบ พ.9')}${ln(['ประเภทครุภัณฑ์', a.typeCode.slice(0, 2) + ' ' + a.group], ['ชื่อครุภัณฑ์', [a.name, a.spec].filter(Boolean).join(' ')], ['รหัส', a.code])}
  ${sheetTable([6, 9, 10, 35, 17, 10, 13], ['ครั้งที่', 'ปีงบประมาณ', 'วัน เดือน ปี', 'รายการ (ระบุรายละเอียดการซ่อม)', 'บริษัทที่ดำเนินการ', 'จำนวนเงิน', 'หมายเหตุ'], list.map((r, i) => [i + 1, r.fy, shortDate(r.date), esc(r.detail), esc(r.by), r.cost ? money2(r.cost) : '', esc(r.no)]), [1, 2])}</div>`;

function p11Sheet(s, no, count) {
  const mark = (x, ok) => ((x.result === 'ปกติ') === ok ? '✓' : '');
  const n = (r) => s.items.filter((x) => x.result === r).length;
  const extra = s.extra.map((x) => [shortDate(s.date), '', esc(x.code), esc(x.name), 1, '', '', '', 'พบนอกรายการ ' + esc(x.note)]);
  return `<div class="sheet form">${landHead('สรุปรายการครุภัณฑ์ ปีงบประมาณ ' + s.fy, 'แบบ พ.11')}${ln(['อาคาร', buildingName(s.buildingId)], ['ห้อง', s.room], ['แผ่นที่', no + '/' + count])}${ln(['ผู้รับผิดชอบ', s.keeper])}${s.unit ? ln(['สังกัด/กลุ่มสาระ', s.unit]) : ''}
    ${sheetTable([12, 7, 26, 13, 9, 8, 7, 7, 11], ['วัน เดือน ปี', 'ลำดับ', 'เลขครุภัณฑ์', 'รายการ', 'จำนวน', 'หน่วย', 'ปกติ', 'ชำรุด', 'หมายเหตุ'], [...s.items.map((x, i) => [shortDate(s.date), i + 1, esc(x.code), esc(x.name), 1, esc(x.unit), mark(x, true), mark(x, false), ['ปกติ', 'ชำรุด'].includes(x.result) ? '' : esc(x.result)]), ...extra], [1, 4, 5, 6, 7])}
    <div>สรุป: ครุภัณฑ์ทั้งหมด ${s.items.length} ชิ้น · ${['ปกติ', 'ชำรุด', 'เสื่อมสภาพ', 'ไม่พบ'].filter((r) => n(r)).map((r) => `${r} ${n(r)} ชิ้น`).join(' · ')}</div><div class="own">${signBox('เจ้าหน้าที่งานพัสดุ')}</div></div>`;
}

const moveSheet = (a, moves) => `<div class="sheet form">${formHead('ทะเบียนประวัติการเคลื่อนย้ายครุภัณฑ์')}${ln(['เลขครุภัณฑ์', a.code], ['ชื่อ', a.name])}
  ${sheetTable([8, 13, 23, 23, 33], ['ครั้งที่', 'วัน เดือน ปี', 'จาก (อาคาร/ห้อง)', 'ไป (อาคาร/ห้อง)', 'เอกสาร / เพื่อใช้ในงาน'], moves.map((h, i) => { const n = moves.slice(0, i + 1).filter((x) => x.action === 'ย้าย').length; const m = h.detail.match(/^(.*?) → (.*?) \((.*)\)$/); return h.action === 'ย้าย' && m ? [n, shortDate(h.at), esc(m[1]), esc(m[2]), esc(m[3])] : ['—', shortDate(h.at), 'รับเข้า', '', esc(h.detail)]; }), [1])}
  <div>เลขครุภัณฑ์คงเดิมตลอดอายุการใช้งาน</div></div>`;

const disposeRegister = (rows, fy) => `<div class="sheet land">${landHead('ทะเบียนจำหน่ายครุภัณฑ์ ปีงบประมาณ ' + fy)}${sheetTable([5, 17, 12, 11, 14, 10, 9, 9, 13], ['ที่', 'เลขครุภัณฑ์', 'รายการ', 'บันทึกขอจำหน่าย', 'เหตุผล', 'สถานะ', 'วิธีจำหน่าย', 'วันที่จำหน่าย', 'ครุภัณฑ์ทดแทน'], rows.map((r, i) => [i + 1, esc(r.code), esc(r.name), esc(r.no), esc(r.reason), esc(r.status), esc(r.way) || '—', r.date ? shortDate(r.date) : '—', esc(r.newCode)]), [5, 6, 7])}<div class="own">${signBox('เจ้าหน้าที่งานพัสดุ')}</div></div>`;

// ---------- รายงานอาคาร ----------

const BUILD_LIFE = 40; // ปี ร้อยละ 2.5 ต่อปี รอยืนยัน
const buildAge = (built) => (Number(built) ? db.fy - Number(built) : '');
/** เกณฑ์อายุตามคู่มือ OBEC Asset ที่ค้นได้ */
const ageState = (built) => { const n = buildAge(built); return n === '' ? '' : n > 20 ? 'ทรุดโทรม' : n > 10 ? 'พอใช้' : 'ดี'; };

function buildingSheet(b, file) {
  const four = (list) => { const has = list.filter((x) => x[1]); const rows = []; for (let i = 0; i < has.length; i += 2) rows.push([has[i][0], esc(has[i][1]), has[i + 1] ? has[i + 1][0] : '', has[i + 1] ? esc(has[i + 1][1]) : '']); return rows.length ? sheetTable([22, 28, 22, 28], null, rows) : '<div>ยังไม่ได้บันทึก</div>'; };
  const last = file.inspections[0];
  const INSPECT_OF = { ไฟฟ้า: 6, ประปาและสุขาภิบาล: 7, ป้องกันอัคคีภัย: 8, สายล่อฟ้า: 10 };
  const systems = Object.entries(json(b.systems));
  const year = b.built || b.fy;
  const age = Math.min(Math.max(buildAge(year) || 0, 0), BUILD_LIFE);
  const cost = Number(b.budget);
  const perYear = cost / BUILD_LIFE;
  const shots = file.sides.filter((s) => file.photos[s]);
  return `<div class="sheet form left">${formHead('ทะเบียนอาคารและสิ่งปลูกสร้าง', `${OFFICE} · ${b.name} (${b.id})`)}
    <b>1. ข้อมูลทั่วไปและการได้มา</b>${four([['ประเภท', b.type], ['แบบรูปรายการ', b.plan], ['จำนวนชั้น / ห้อง', [b.floors, roomsOf(b.id).length].filter(Boolean).join(' / ')], ['พื้นที่ใช้สอย', b.area && money(b.area) + ' ตร.ม.'], ['ปีงบประมาณที่ได้รับ', b.fy], ['งบก่อสร้าง', b.budget && money(b.budget) + ' บาท'], ['แหล่งเงิน', b.source], ['การใช้ประโยชน์', b.use], ['ทะเบียนราชพัสดุ', b.treasuryNo], ['ปีที่สร้างเสร็จ', b.built]])}
    <b>2. โครงสร้างและวัสดุ</b>${four(STRUCTURE.map((k) => [k, json(b.structure)[k]]))}
    <b>3. ระบบประกอบอาคาร</b>${systems.length ? sheetTable([26, 50, 24], ['ระบบ', 'รายละเอียด', 'ผลตรวจล่าสุด'], systems.map(([k, v]) => [esc(k), esc(v), last && INSPECT_OF[k] !== undefined ? esc(last.results[INSPECT_OF[k]].result) : '']), [2]) : '<div>ยังไม่ได้บันทึก</div>'}
    ${cost && year ? `<b>4. มูลค่า (อายุใช้งาน ${BUILD_LIFE} ปี ร้อยละ ${100 / BUILD_LIFE} ต่อปี)</b>${sheetTable([26, 24, 26, 24], null, [['ค่าเสื่อมต่อปี', money(perYear), `ค่าเสื่อมสะสม (${age} ปี)`, money(perYear * age)], ['มูลค่าสุทธิ', money(Math.max(cost - perYear * age, 1)), 'สภาพตามอายุ', ageState(year)]])}` : ''}
    ${shots.length ? `<b>${cost && year ? 5 : 4}. ภาพถ่ายอาคาร</b><div class="sides">${shots.map((s) => `<figure>${photoTag('building', b.id, file.photos[s], s)}<figcaption>${s}</figcaption></figure>`).join('')}</div>` : ''}
    ${signRow([signBox('เจ้าหน้าที่อาคารสถานที่'), signBox('หัวหน้างานอาคารสถานที่')], 'end')}</div>`;
}

function buildHistorySheet(b, events) {
  const fys = [...new Set(events.map((e) => e.fy).filter(Boolean))].sort();
  const sum = (fy) => events.filter((e) => e.fy === fy).reduce((s, e) => s + (Number(e.cost) || 0), 0);
  return `<div class="sheet land left">${formHead('ประวัติการซ่อมแซม บำรุงรักษา ปรับปรุง และต่อเติมอาคาร', `${b.name}${fys.length ? ' · ปีงบประมาณ ' + (fys.length > 1 ? fys[0] + '–' + fys[fys.length - 1] : fys[0]) : ''}`)}
    ${sheetTable([7, 11, 11, 13, 31, 16, 11], ['ปีงบ', 'วันที่แล้วเสร็จ', 'ประเภท', 'เอกสาร', 'รายการ', 'ดำเนินการโดย', 'ค่าใช้จ่าย (บาท)'], events.map((e) => [e.fy, e.date ? shortDate(e.date) : '—', esc(e.type), esc(e.no), esc(e.detail), esc(e.by) || '—', e.cost ? money(e.cost) : '—']), [1, 6])}
    <div>รวมค่าใช้จ่าย: ${fys.map((fy) => `ปีงบ ${fy} = ${money(sum(fy))} บาท`).join(' · ') || 'ยังไม่มี'}</div>${signRow([signBox('เจ้าหน้าที่อาคารสถานที่'), signBox('หัวหน้างานอาคารสถานที่')])}</div>`;
}

const buildAssetsSheets = (b, assets, room) => {
  const list = assets.filter((a) => !room || a.room === room).sort((x, y) => x.room.localeCompare(y.room, 'th', { numeric: true }));
  const pages = [];
  for (let i = 0; i < Math.max(list.length, 1); i += 30) pages.push(list.slice(i, i + 30));
  return pages.map((rows, i) => `<div class="sheet form">${formHead('บัญชีครุภัณฑ์ในอาคาร', `${b.name}${room ? ' · ห้อง ' + room : ''} · ข้อมูล ณ ${thaiDate(today())}${pages.length > 1 ? ` · แผ่นที่ ${i + 1}/${pages.length}` : ''}`)}${sheetTable([12, 32, 26, 12, 18], ['ห้อง', 'เลขครุภัณฑ์', 'รายการ', 'ปีงบ', 'สภาพ'], rows.map((a) => [esc(a.room), esc(a.code), esc(a.name), esc(a.fy), esc(a.status)]), [3])}${i === pages.length - 1 ? signRow([signBox('เจ้าหน้าที่พัสดุ'), signBox(room ? 'ครูประจำห้อง' : 'ผู้รับผิดชอบอาคาร')], 'end') : ''}</div>`).join('');
};

function inspectionSheet(b, i) {
  const bad = i.results.filter((x) => x.result !== 'ปกติ');
  const danger = bad.filter((x) => x.result === 'อันตราย');
  return `<div class="sheet form">${formHead('บันทึกผลการตรวจสภาพอาคาร', `${b.name} · ภาคเรียนที่ ${i.term} ปีการศึกษา ${i.year} · ตรวจวันที่ ${thaiDate(i.date)}`)}
    ${sheetTable([7, 33, 9, 11, 11, 29], ['ที่', 'รายการตรวจ', 'ปกติ', 'ควรซ่อม', 'อันตราย', 'รายละเอียด'], i.results.map((x, n) => [n + 1, esc(x.name), ...['ปกติ', 'ควรซ่อม', 'อันตราย'].map((r) => (x.result === r ? '✓' : '')), esc(x.note)]), [2, 3, 4])}
    ${ln(['สรุป', [danger.length ? `มีจุดอันตราย ${danger.length} รายการ` : 'ใช้งานได้', bad.length > danger.length ? `มีจุดที่ควรซ่อม ${bad.length - danger.length} รายการ` : '', i.detail].filter(Boolean).join(' ')])}
    ${i.files.length ? `<div class="evidence">${i.files.slice(0, 4).map((id) => photoTag('inspection', i.id, id)).join('')}</div>` : ''}
    ${signRow([signBox('ผู้ตรวจ', personName(i.by)), signBox('หัวหน้างานอาคารสถานที่'), signBox('รองผู้อำนวยการกลุ่มบริหารทั่วไป'), signBox(DIRECTOR)], 'end')}</div>`;
}

const buildSummarySheet = (s) => `<div class="sheet land left">${formHead('รายงานสรุปอาคารและสิ่งปลูกสร้าง', `${OFFICE} · ปีงบประมาณ ${s.fy}`)}
  ${sheetTable([20, 13, 9, 8, 12, 14, 7, 8, 9], ['อาคาร', 'ประเภท', 'ปีที่สร้าง', 'อายุ (ปี)', 'สภาพตามอายุ', 'ผลตรวจล่าสุด', 'ซ่อม (ครั้ง)', 'ปรับปรุง (ครั้ง)', 'ค่าใช้จ่าย (บาท)'], s.rows.map((r) => [esc(r.name), esc(r.type), esc(r.built), buildAge(r.built), ageState(r.built), esc(r.inspected) || 'ยังไม่ได้ตรวจ', r.repairs, r.renos, r.cost ? money(r.cost) : '—']), [2, 3, 4, 5, 6, 7, 8])}
  ${signRow([signBox('หัวหน้างานอาคารสถานที่'), signBox(DIRECTOR)], 'end')}</div>`;

/** บันทึกข้อความที่ไม่มีรหัส อค. เว้นเลขที่ไว้ให้กรอก */
const plainMemo = (subject, body, signer) => `<div class="sheet"><div class="mh"><img src="garuda.png" alt="ตราครุฑ"><h1>บันทึกข้อความ</h1><span></span></div><div class="ln">${memoLine('<b>ส่วนราชการ</b>', BUDGET + ' ' + OFFICE)}</div><div class="ln">${memoLine('<b>ที่</b>', '')}${memoLine('<b>วันที่</b>', thaiDate(today()))}</div><div class="ln">${memoLine('<b>เรื่อง</b>', subject)}</div><hr><div><b>เรียน</b> ${DIRECTOR}</div>
  ${body}${just('จึงเรียนมาเพื่อโปรดทราบ')}<div class="own">${signBox('ผู้รายงาน', signer)}</div><div class="opinions">${db.signers.asset.map((s, i, all) => opinion(s, i, all, 'ack')).join('')}</div></div>`;

// ---------- หน้าแสดงก่อนพิมพ์ ----------

/** เติมรูปที่ต้องขอจากระบบ ทีละรูปเพื่อไม่ให้ Apps Script รับพร้อมกันมากเกินไป */
async function hydrate(root = $('#view')) {
  const shown = page;
  for (const img of [...root.querySelectorAll('img[data-photo]')]) {
    try {
      const url = await call_('getPhoto', ...img.dataset.photo.split('|'));
      if (page !== shown) return;
      img.src = url;
      delete img.dataset.photo;
    } catch (e) { img.replaceWith(Object.assign(document.createElement('span'), { textContent: '(เปิดรูปไม่ได้)' })); }
  }
  fitSheets();
}

/** ยาวเกินหน้า ลดระยะบรรทัดก่อน ขนาดตัวอักษรคงเดิม */
const fitSheets = () => document.fonts.ready.then(() => document.querySelectorAll('.sheet').forEach((s) => {
  // หน้าลงความเห็นย่อเอกสารให้พอดีช่อง อ่านได้โดยไม่ต้องเลื่อนข้าง
  if (s.closest('.approve')) s.style.zoom = Math.min(1, s.parentNode.clientWidth / 796);
  if (s.offsetHeight > (s.classList.contains('land') ? 796 : 1125)) s.classList.add('tight'); }));

/** ลายเซ็นขึ้นเฉพาะขั้นที่ผู้ลงนามกดเอง */
async function stamp(no) {
  if (!db.version || !document.querySelector('[data-sign]')) return;
  const images = await call_('getSignatures', no).catch(() => ({}));
  document.querySelectorAll('[data-sign]').forEach((x) => { if (images[x.dataset.sign]) x.innerHTML = `<img src="${esc(images[x.dataset.sign])}" alt="ลายเซ็น">`; });
}

/** page = { html, back, no, title, land, onprint } */
VIEWS.print = () => {
  $('#view').innerHTML = `<div class="card row noprint"><button data-act="back">กลับ</button><h2>${esc(page.title || '')}</h2><button class="primary" data-act="print">พิมพ์</button></div><div class="paper">${page.html}</div>`;
  fitSheets();
  hydrate();
  if (page.no) stamp(page.no);
};
const openPrint = (title, html, extra) => go({ name: 'print', title, html, back: page, ...extra });
ACTS.back = () => go(page.back || { name: 'home' });
ACTS.print = (b) => busy(b, async () => { if (page.onprint) await page.onprint(); window.print(); });
