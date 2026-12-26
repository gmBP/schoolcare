// ผู้ใช้ทั่วไป: จำข้อมูลผู้แจ้งไว้ในเครื่อง แบบเดียวกับระบบจองรถและจองห้อง
function show() {
  const user = store.get('schoolcare-user');
  $('#user').hidden = !!user;
  $('#hello').hidden = !user;
  if (!user) return;
  $('#helloName').textContent = user.name;
  $('#helloEmail').textContent = user.email;
}
$('#user').onsubmit = (e) => {
  e.preventDefault();
  const f = readForm(e.target);
  store.set('schoolcare-user', { ...f, email: f.email.toLowerCase() });
  show();
};
$('#change').onclick = () => { store.set('schoolcare-user', null); $('#user').reset(); show(); };
show();
