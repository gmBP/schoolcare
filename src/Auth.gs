// การเข้าใช้งานแบบเดียวกับระบบจองรถและจองห้อง: อีเมลในรายชื่อ + รหัสผ่าน ตั้งครั้งแรกด้วยรหัสทางอีเมล

const ROLE = { HEAD: 'หัวหน้างาน', OFFICER: 'เจ้าหน้าที่', KEEPER: 'ผู้รับผิดชอบ', TECH: 'ช่าง', EXEC: 'ผู้บริหาร' };
const ROLES = Object.keys(ROLE).map((k) => ROLE[k]);
// อาคารสถานที่ = กลุ่มบริหารทั่วไป, พัสดุ = กลุ่มบริหารงบประมาณ
const AREA = { BUILDING: 'อาคารสถานที่', ASSET: 'พัสดุ', ALL: 'ทุกสาย' };
const AREAS = Object.keys(AREA).map((k) => AREA[k]);

const SENDER = 'School Care';
const CODE_MINUTES = 10;
const CODE_TRIES = 5;
const CODES_PER_HOUR = 5;
const CODES_ALL_PER_HOUR = 60;
const USER_DAYS = 180;
const SESSION_HOURS = 12;
const REMEMBER_HOURS = 30 * 24;
const PASSWORD_TRIES = 5;
const LOCK_MINUTES = 15;

const staffRow_ = (email) => read_('staff').find((x) => x.email.toLowerCase() === email);

/** เจ้าของ Apps Script คนเดียวที่ตั้งรหัสผ่านให้ผู้อื่นได้ และจัดการได้ทุกสาย */
function isOwner_(email) { return email === Session.getEffectiveUser().getEmail().toLowerCase(); }

function checkEmail_(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!new RegExp('^[a-z0-9._%+-]+@' + DOMAIN_NAME.replace(/\./g, '\\.') + '$').test(email)) throw userError_('กรุณาใช้อีเมลโรงเรียน @' + DOMAIN_NAME);
  return email;
}

function checkStaffEmail_(value) {
  const email = checkEmail_(value);
  if (!staffRow_(email)) throw userError_('อีเมลนี้ไม่มีสิทธิ์เข้าส่วนเจ้าหน้าที่ หากต้องการใช้งาน กรุณาติดต่อผู้ดูแลระบบ');
  return email;
}

/** { salt, hash, given } given = ผู้ดูแลตั้งให้ เจ้าตัวยังไม่ได้เปลี่ยน ถ้ายังไม่มีรหัสผ่านคืน null */
function password_(email) { return JSON.parse(PropertiesService.getScriptProperties().getProperty('PASSWORD ' + email)); }
function passwordHash_(email, salt, key) { return sign_(['password', email, salt, key].join('|')); }

function savePassword_(email, key, given) {
  if (!/^[0-9a-f]{64}$/.test(key)) throw userError_('รหัสผ่านไม่ถูกต้อง กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง');
  const salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('PASSWORD ' + email, JSON.stringify({ salt: salt, hash: passwordHash_(email, salt, key), given: !!given }));
  CacheService.getScriptCache().remove('tries-' + email);
}

/** ตรวจรหัสผ่าน ผิดครบ 5 ครั้งต้องรอ 15 นาที */
function checkPassword_(email, key) {
  const cache = CacheService.getScriptCache();
  // ล็อกเพื่อให้นับจำนวนครั้งที่ลองได้ถูกต้องแม้ยิงเข้ามาพร้อมกัน
  withLock_(() => {
    const saved = password_(email);
    if (!saved) throw userError_('ยังไม่ได้ตั้งรหัสผ่านสำหรับอีเมลนี้ กรุณากด "ตั้งรหัสผ่านครั้งแรก หรือลืมรหัสผ่าน"');
    const tries = Number(cache.get('tries-' + email)) || 0;
    if (tries >= PASSWORD_TRIES) throw userError_('ใส่รหัสผ่านผิดหลายครั้ง กรุณารอ ' + LOCK_MINUTES + ' นาที หรือกด "ลืมรหัสผ่าน"');
    if (passwordHash_(email, saved.salt, String(key)) !== saved.hash) {
      cache.put('tries-' + email, String(tries + 1), LOCK_MINUTES * 60);
      throw userError_('รหัสผ่านไม่ถูกต้อง');
    }
    cache.remove('tries-' + email);
  });
}

// ผูกกับ salt ของรหัสผ่าน เมื่อรหัสผ่านเปลี่ยน เครื่องที่เคยเข้าไว้จะใช้ต่อไม่ได้
function sessionSign_(email, expires) { return sign_(['session', email, expires, (password_(email) || { salt: '' }).salt].join('|')); }
function newSession_(email, remember) {
  const expires = Date.now() + (remember ? REMEMBER_HOURS : SESSION_HOURS) * 3600000;
  return { email: email, token: [email, expires, sessionSign_(email, expires)].join('|') };
}

function staffSignIn_(value, key, remember) {
  const email = checkStaffEmail_(value);
  checkPassword_(email, key);
  return newSession_(email, remember === true);
}

function staffChangePassword_(token, key, newKey, remember) {
  const email = requireStaff_(token).email;
  checkPassword_(email, key);
  savePassword_(email, newKey);
  return newSession_(email, remember === true);
}

function staffSetPassword_(token, value, newKey) {
  const me = requireStaff_(token);
  if (!me.owner) throw userError_('เฉพาะผู้ดูแลระบบที่ตั้งรหัสผ่านให้ผู้อื่นได้');
  const email = checkStaffEmail_(value);
  if (email === me.email) throw userError_('กรุณาเปลี่ยนรหัสผ่านของตัวเองที่ปุ่ม "รหัสผ่าน"');
  savePassword_(email, newKey, true);
  withLock_(() => log_('-', me.email, 'ตั้งรหัสผ่านเจ้าหน้าที่', email));
}

function staffRequestCode_(value) {
  return sendCode_(checkStaffEmail_(value), 'code-', 'รหัสเข้าส่วนเจ้าหน้าที่ School Care');
}

/** ส่งรหัส 8 หลักทางอีเมล คืนเลขอ้างอิงที่ต้องส่งกลับมาพร้อมรหัส */
function sendCode_(email, prefix, subject) {
  const cache = CacheService.getScriptCache();
  // กันผู้อื่นพิมพ์อีเมลแล้วกดส่งรหัสรัวๆ และกันโควตาอีเมลของระบบหมด
  withLock_(() => {
    const recent = (key) => (JSON.parse(cache.get(key)) || []).filter((at) => at > Date.now() - 3600000);
    const sent = recent('sent-' + email);
    const all = recent('sent-all');
    if (sent.length && sent[sent.length - 1] > Date.now() - 60000) throw userError_('เพิ่งส่งรหัสไปที่อีเมลนี้ กรุณารอ 1 นาทีก่อนขอรหัสใหม่');
    if (sent.length >= CODES_PER_HOUR) throw userError_('อีเมลนี้ขอรหัสครบ ' + CODES_PER_HOUR + ' ครั้งใน 1 ชั่วโมงแล้ว กรุณารอ หรือติดต่อผู้ดูแลระบบ');
    if (all.length >= CODES_ALL_PER_HOUR) throw userError_('ขณะนี้มีการขอรหัสจำนวนมาก กรุณาลองใหม่ภายหลัง');
    cache.put('sent-' + email, JSON.stringify(sent.concat(Date.now())), 3600);
    cache.put('sent-all', JSON.stringify(all.concat(Date.now())), 3600);
  });
  const challenge = Utilities.getUuid();
  const code = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 100000000).padStart(8, '0');
  cache.put(prefix + challenge, JSON.stringify({ email: email, code: code, tries: CODE_TRIES }), CODE_MINUTES * 60);
  MailApp.sendEmail({
    to: email, name: SENDER, subject: subject,
    body: 'รหัสของท่านคือ ' + code + '\n\nกลับไปกรอกรหัสนี้ในหน้าเว็บ School Care ที่เปิดค้างไว้\nใช้ได้ ' + CODE_MINUTES + ' นาที ห้ามบอกรหัสนี้กับผู้อื่น\nหากท่านไม่ได้ขอรหัส ไม่ต้องทำอะไร',
  });
  return challenge;
}

/** รหัสถูกต้องคืนอีเมลและใช้ซ้ำไม่ได้ ผิดครบจำนวนครั้งต้องขอใหม่ */
function takeCode_(key, code) {
  const cache = CacheService.getScriptCache();
  // ล็อกเพื่อให้นับจำนวนครั้งที่ลองได้ถูกต้องแม้ยิงเข้ามาพร้อมกัน
  const email = withLock_(() => {
    const saved = JSON.parse(cache.get(key));
    if (!saved) return '';
    if (saved.code === String(code).trim()) { cache.remove(key); return saved.email; }
    saved.tries -= 1;
    if (saved.tries > 0) cache.put(key, JSON.stringify(saved), CODE_MINUTES * 60); else cache.remove(key);
    return '';
  });
  if (!email) throw userError_('รหัสไม่ถูกต้องหรือหมดอายุ ถ้าลองหลายครั้งแล้ว กรุณาขอรหัสใหม่');
  return email;
}

// ---------- ผู้แจ้งทั่วไป: ยืนยันอีเมลครั้งเดียว แล้วเครื่องจำไว้ ----------

// คำนำหน้า 'user' ทำให้ token ผู้แจ้งใช้เข้าส่วนเจ้าหน้าที่ไม่ได้
const userSign_ = (email, expires) => sign_(['user', email, expires].join('|'));

function newUserSession_(email) {
  const expires = Date.now() + USER_DAYS * 86400000;
  return { email: email, token: [email, expires, userSign_(email, expires)].join('|') };
}

function userRequestCode_(value) {
  return sendCode_(checkEmail_(value), 'ucode-', 'รหัสยืนยันอีเมล School Care');
}

function userVerifyCode_(challenge, code) {
  return newUserSession_(takeCode_('ucode-' + String(challenge), code));
}

/** คืนอีเมลของผู้แจ้งที่ยืนยันแล้ว */
function requireUser_(token) {
  const [email, expires, signature] = String(token).split('|');
  if (!signature || !(Number(expires) > Date.now()) || userSign_(email, expires) !== signature) {
    throw Object.assign(userError_('กรุณายืนยันอีเมลอีกครั้ง'), { signIn: true });
  }
  return email;
}

/** newKey คือรหัสผ่านใหม่ที่ตั้งพร้อมกับการยืนยันอีเมล */
function staffVerifyCode_(challenge, code, newKey, remember) {
  const email = takeCode_('code-' + String(challenge), code);
  checkStaffEmail_(email); // อาจถูกลบออกจากรายชื่อหลังขอรหัส
  if (newKey) savePassword_(email, newKey);
  return Object.assign(newSession_(email, remember === true), { passwordSaved: !!newKey });
}

function sign_(text) {
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret) throw userError_('ยังไม่ได้ตั้งค่าระบบ ให้เจ้าของระบบรันฟังก์ชัน setup ก่อน');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret));
}

/** คืนข้อมูลผู้ใช้ ตรวจรายชื่อทุกครั้ง ลบชื่อออกแล้วใช้ต่อไม่ได้ทันที */
function requireStaff_(token) {
  const [email, expires, signature] = String(token).split('|');
  const row = signature && Number(expires) > Date.now() && sessionSign_(email, expires) === signature && staffRow_(email);
  if (!row) throw Object.assign(userError_('กรุณาเข้าส่วนเจ้าหน้าที่อีกครั้ง'), { signIn: true });
  // ค่าที่พิมพ์ผิดในชีตให้ถือเป็นดูอย่างเดียว
  return { email: email, name: row.name || email.split('@')[0], role: ROLES.indexOf(row.role) < 0 ? ROLE.EXEC : row.role, area: row.area, owner: isOwner_(email) };
}

const inArea_ = (me, area) => me.area === area || me.area === AREA.ALL;
/** หัวหน้างานหรือเจ้าหน้าที่ของสายนั้นแก้ข้อมูลได้ */
const canEdit_ = (me, area) => me.owner || ((me.role === ROLE.HEAD || me.role === ROLE.OFFICER) && inArea_(me, area));
/** หัวหน้างานกำหนดสิทธิ์และผู้รับผิดชอบในสายของตน */
const canManage_ = (me, area) => me.owner || (me.role === ROLE.HEAD && inArea_(me, area));

function requireEdit_(token, area) {
  const me = requireStaff_(token);
  if (!canEdit_(me, area)) throw userError_('รายการนี้ทำได้เฉพาะหัวหน้างานหรือเจ้าหน้าที่' + area);
  return me;
}
