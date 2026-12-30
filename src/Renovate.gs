// อค.02 ขออนุญาตปรับปรุงอาคารสถานที่: ร่าง → เสนอลงนาม → ดำเนินการ → ตรวจรับ แล้วเข้าประวัติอาคาร

const lines_ = (list, label) => (Array.isArray(list) ? list : []).map((x) => text_(x, label, 300)).filter(String).slice(0, 15);

/** สร้างใหม่ หรือแก้ร่างเดิมเมื่อส่ง no มา submit = ส่งเสนอทันที */
function saveReno_(token, input) {
  const me = requireEdit_(token, AREA.BUILDING);
  const building = findBuilding_(input.buildingId);
  const data = {
    group: text_(input.group, 'กลุ่ม/งาน', 100, true), division: text_(input.division, 'สังกัดกลุ่มบริหาร', 100, true), place: text_(input.place, 'สถานที่', 150, true), problem: text_(input.problem, 'พบว่า', 600, true),
    remove: lines_(input.remove, 'รายการรื้อถอน'), add: lines_(input.add, 'รายการปรับปรุง'), clause: input.clause === true || input.clause === 'yes', estimate: number_(input.estimate, 'ประมาณการ'),
    requester: text_(input.requester, 'ผู้ขออนุญาต', 100, true), requesterTitle: text_(input.requesterTitle, 'ตำแหน่ง', 100),
  };
  if (!data.add.length) throw userError_('กรุณาระบุรายการปรับปรุงอย่างน้อย 1 ข้อ');
  const nos = (Array.isArray(input.repairs) ? input.repairs : []).map(String);
  const known = read_('repairs');
  data.repairs = nos.filter((n) => known.some((r) => r.no === n));
  const subject = text_(input.subject, 'เรื่องที่ขอปรับปรุง', 200, true);
  const submit = input.submit === true;
  let request = null;
  const no = withLock_(() => {
    if (!input.no && input.requestId) request = takeRequest_(me, input.requestId, 'reno');
    const files = savePhotos_('อค.02', input.photos, MAX_DOC_PHOTOS);
    if (!input.no) {
      const made = addDoc_(me, 'reno', { subject: subject, buildingId: building.id, data: data, files: files.length || !request ? files : json_(request.files, []), draft: !submit }).no;
      linkRequest_(me, request, made);
      return made;
    }
    const d = findDoc_(me, input.no);
    if (d.kind !== 'reno' || d.status !== DOC.DRAFT) throw userError_('แก้ได้เฉพาะร่าง');
    Object.assign(d, { subject: subject, buildingId: building.id, data: JSON.stringify(data), updatedAt: now_(), status: submit ? DOC.NEW : DOC.DRAFT }, files.length ? { files: JSON.stringify(files) } : {});
    update_('docs', d);
    log_(d.no, me.email, submit ? 'เสนอเอกสาร' : 'แก้ร่าง', subject);
    return d.no;
  });
  mailRequester_(request, 'รับเรื่องแล้ว', '');
  if (submit) mailNext_(no);
  return Object.assign(staffLoad_(token), { created: no });
}

/** ผู้รับจ้างและกำหนดงาน บันทึกหลังอนุมัติ แก้ได้จนตรวจรับ */
function workReno_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.kind !== 'reno' || (d.status !== DOC.APPROVED && d.status !== DOC.WORKING)) throw userError_('บันทึกได้หลังลงนามครบแล้ว');
    const start = dateBetween_(input.start, '2000-01-01', 'วันเริ่มงาน');
    data.work = { contractor: text_(input.contractor, 'ผู้รับจ้าง', 150, true), amount: number_(input.amount, 'วงเงิน'), source: text_(input.source, 'แหล่งเงิน', 100), start: start };
    d.status = DOC.WORKING;
    return ['เริ่มดำเนินการ', data.work.contractor + (data.work.amount ? ' ' + data.work.amount + ' บาท' : '')];
  });
}

function acceptReno_(token, no, input) {
  return updateDoc_(token, no, (d, me, data) => {
    if (d.kind !== 'reno' || d.status !== DOC.WORKING) throw userError_('บันทึกผู้รับจ้างก่อนตรวจรับ');
    d.doneAt = dateBetween_(input.date, data.work.start, 'วันที่ตรวจรับ');
    data.work.amount = number_(input.amount, 'ค่าใช้จ่ายจริง') || data.work.amount;
    data.work.note = text_(input.note, 'หมายเหตุ', 500);
    const files = savePhotos_(d.no + '-หลัง', input.photos, MAX_DOC_PHOTOS);
    if (files.length) d.afterFiles = JSON.stringify(files);
    d.status = DOC.DONE;
    log_(d.buildingId, me.email, 'ปรับปรุงอาคาร', d.no + ' ' + d.subject);
    return ['ตรวจรับแล้ว', d.doneAt];
  });
}
