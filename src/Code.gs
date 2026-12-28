// ระบบหลังบ้าน School Care: หน้าเว็บอยู่บน GitHub Pages (docs/) และเรียกเข้ามาทาง doPost
//
// ลิงก์นี้เปิดสาธารณะ ใครก็เรียกได้ ทุกคำสั่งจึงต้องตรวจสิทธิ์เอง
// ผู้แจ้งทั่วไปใช้ได้เฉพาะคำสั่งแจ้งซ่อม คำสั่งของเจ้าหน้าที่ต้องมี token

// เป็นฟังก์ชันเพราะ Apps Script โหลดไฟล์ทีละไฟล์ ค่าที่อ้างถึงไฟล์อื่นจึงต้องอ่านตอนใช้งาน
function actions_() {
  return {
    // ผู้แจ้งทั่วไป
    getPlaces: getPlaces_, getRoomAssets: getRoomAssets_, scanAsset: scanAsset_, scanRoom: scanRoom_,
    userRequestCode: userRequestCode_, userVerifyCode: userVerifyCode_, submitRepair: submitRepair_, getMyRepairs: getMyRepairs_,
    // เจ้าหน้าที่
    getRepair: getRepair_, getRepairPhoto: getRepairPhoto_, planRepair: planRepair_, saveFinding: saveFinding_, removeTech: removeTech_,
    saveCredit: saveCredit_, markCreditPrinted: markCreditPrinted_, signCredit: signCredit_, undoCredit: undoCredit_, advanceCredit: advanceCredit_, priceCredit: priceCredit_, cancelCredit: cancelCredit_, markPrinted: markPrinted_,
    signStep: signStep_, undoStep: undoStep_, cancelRepair: cancelRepair_, workRepair: workRepair_, signReport: signReport_, undoReport: undoReport_, saveSigners: saveSigners_,
    staffSignIn: staffSignIn_, staffRequestCode: staffRequestCode_, staffVerifyCode: staffVerifyCode_,
    staffChangePassword: staffChangePassword_, staffSetPassword: staffSetPassword_,
    staffLoad: staffLoad_, saveStaff: saveStaff_, removeStaff: removeStaff_, saveDuty: saveDuty_, removeDuty: removeDuty_,
    saveBuilding: saveBuilding_, saveRoom: saveRoom_,
    findAssets: findAssets_, getAsset: getAsset_, receiveAssets: receiveAssets_, saveAsset: saveAsset_, moveAsset: moveAsset_,
  };
}

function doGet() { return ContentService.createTextOutput('School Care'); }

function doPost(e) {
  let out;
  try {
    const call = JSON.parse(e.postData.contents);
    const actions = actions_();
    if (!Object.prototype.hasOwnProperty.call(actions, call.action)) throw userError_('ไม่รู้จักคำสั่งนี้');
    out = { data: actions[call.action].apply(null, call.args) };
  } catch (err) {
    if (!err.forUser) console.error(err.stack || err);
    out = { error: err.forUser ? err.message : 'ระบบขัดข้อง กรุณาลองใหม่หรือติดต่อผู้ดูแลระบบ', signIn: !!err.signIn };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** ข้อผิดพลาดที่แสดงให้ผู้ใช้เห็นได้ ส่วนข้อผิดพลาดอื่นเก็บไว้ใน log เท่านั้น */
function userError_(message) { return Object.assign(new Error(message), { forUser: true }); }

/** ข้อความจากผู้ใช้: ตัดช่องว่าง จำกัดความยาว */
function text_(value, label, max, required) {
  const s = String(value === undefined || value === null ? '' : value).trim();
  if (required && !s) throw userError_('กรุณากรอก' + label);
  if (s.length > (max || 200)) throw userError_(label + 'ยาวเกินไป');
  return s;
}

/** ตัวเลขไม่ติดลบ หรือค่าว่าง */
function number_(value, label) {
  const s = String(value === undefined || value === null ? '' : value).replace(/,/g, '').trim();
  if (s && !/^\d+(\.\d+)?$/.test(s)) throw userError_(label + 'ต้องเป็นตัวเลข');
  return s;
}

function oneOf_(value, list, label) {
  const s = String(value || '').trim();
  if (list.indexOf(s) < 0) throw userError_('กรุณาเลือก' + label);
  return s;
}
