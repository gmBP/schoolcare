// รายงานผลการซ่อม อค.05.1 (ครุภัณฑ์) และ อค.05.2 (อาคารสถานที่) ต่อจากงานซ่อมที่อนุมัติแล้ว
// บันทึกผลงานช่างครบแล้วระบบออกเลขรายงาน จากนั้นเจ้าหน้าที่นำผลลงนาม "ทราบ" บนกระดาษมาบันทึกตามลำดับ

const REPORT_CODE = { asset: 'อค.05.1', building: 'อค.05.2' };
const RESULTS = ['ใช้งานได้', 'ใช้งานไม่ได้'];

const dateBetween_ = (value, from, label) => {
  const date = text_(value, label, 10) || now_().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > now_().slice(0, 10) || date < from) throw userError_(label + 'ไม่ถูกต้อง');
  return date;
};
const signed_ = (r) => json_(r.reportSteps, []).some((s) => s.result);

/** ช่างหรือเจ้าหน้าที่บันทึกงาน: กำลังซ่อม หรือ ซ่อมเสร็จ แก้ได้จนกว่ารายงานจะเริ่มลงนาม */
function workRepair_(token, no, input) {
  return updateRepair_(token, no, canWork_, (r, me) => {
    const open = r.status === REPAIR.APPROVED || r.status === REPAIR.WORKING;
    if (!open && !(r.status === REPAIR.DONE && !signed_(r))) throw userError_(r.status === REPAIR.DONE ? 'รายงานผลเริ่มลงนามแล้ว แก้งานซ่อมไม่ได้' : 'บันทึกงานได้หลังได้รับอนุญาตแล้ว');
    const done = input.done === 'yes';
    const sent = Array.isArray(input.items) ? input.items : [];
    const items = json_(r.items, []).map((item, i) => {
      const x = sent[i] || {};
      return Object.assign(item, {
        action: text_(x.action, 'การดำเนินการ', 300, done),
        result: done ? oneOf_(x.result, RESULTS, 'ผลการซ่อม') : '',
        cost: number_(x.cost, 'ค่าใช้จ่าย'),
      });
    });
    r.items = JSON.stringify(items);
    r.doneBy = text_(input.doneBy, 'ผู้ดำเนินการ', 150, done);
    r.workNote = text_(input.workNote, 'หมายเหตุ', 1000);
    const costs = items.filter((x) => x.cost !== '');
    r.cost = costs.length ? String(Math.round(costs.reduce((sum, x) => sum + Number(x.cost), 0) * 100) / 100) : '';
    r.status = done ? REPAIR.DONE : REPAIR.WORKING;
    r.doneAt = done ? dateBetween_(input.date, r.createdAt.slice(0, 10), 'วันที่แล้วเสร็จ') : '';

    // รูปหลังซ่อม ส่งมาใหม่จึงแทนที่ของเดิม
    const photos = Array.isArray(input.photos) ? input.photos : [];
    if (photos.length > MAX_PHOTOS) throw userError_('แนบรูปได้ไม่เกิน ' + MAX_PHOTOS + ' รูป');
    if (photos.length) {
      const bytes = photos.map(photoBytes_);
      const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
      r.afterFiles = JSON.stringify(bytes.map((b, i) => folder.createFile(Utilities.newBlob(b, 'image/jpeg', r.no.replace(/\//g, '-') + '-หลัง-' + (i + 1) + '.jpg')).getId()));
    }

    if (done && !r.reportNo) {
      r.reportNo = nextNo_(REPORT_CODE[r.kind], read_('repairs').map((x) => x.reportNo));
      r.reportAt = now_();
    }
    // ผู้ลงนามรายงานคือชุดเดียวกับคำขอ ยกเว้นผู้แจ้ง
    if (done) r.reportSteps = JSON.stringify(json_(r.steps, []).slice(1).map((s) => ({ role: s.role, name: s.name, title: s.title })));
    // เสียเฉพาะรายการที่ยังใช้งานไม่ได้ เมื่อซ่อมเสร็จ
    setAssetStatus_(r, me.email, (x) => (done && x.result === RESULTS[0] ? 'ปกติ' : 'ชำรุด'), done ? 'ซ่อมเสร็จ' : 'อยู่ระหว่างซ่อม');
    return [r.status, items.map((x) => x.action).filter(Boolean).join(', ')];
  });
}

/** บันทึกว่าผู้ลงนามขั้นถัดไปทราบรายงานแล้ว */
function signReport_(token, no, index, input) {
  return updateRepair_(token, no, editRight_, (r, me) => {
    if (r.status !== REPAIR.DONE) throw userError_('ยังไม่มีรายงานผลให้ลงนาม');
    const steps = json_(r.reportSteps, []);
    const next = steps.findIndex((s) => !s.result);
    if (next < 0 || next !== Number(index)) throw userError_('ลำดับเปลี่ยนไปแล้ว กรุณาเปิดรายการใหม่');
    Object.assign(steps[next], { result: 'yes', date: dateBetween_(input.date, r.doneAt, 'วันที่ลงนาม'), note: text_(input.note, 'ความเห็น', 300), by: me.email });
    r.reportSteps = JSON.stringify(steps);
    return ['ลงนามรายงานผล', steps[next].role + ' ' + steps[next].date + (steps[next].note ? ' · ' + steps[next].note : '')];
  });
}

function undoReport_(token, no) {
  return updateRepair_(token, no, editRight_, (r) => {
    const steps = json_(r.reportSteps, []);
    const last = steps.filter((s) => s.result).length - 1;
    if (last < 0) throw userError_('ไม่มีขั้นให้ยกเลิก');
    ['result', 'date', 'note', 'by'].forEach((k) => delete steps[last][k]);
    r.reportSteps = JSON.stringify(steps);
    return ['ยกเลิกผลลงนามรายงาน', steps[last].role];
  });
}
