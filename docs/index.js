// ผู้ใช้ทั่วไป: จำข้อมูลผู้แจ้งไว้ในเครื่อง แบบเดียวกับระบบจองรถและจองห้อง
function show() {
  const user = store.get('schoolcare-user');
  $('#user').hidden = !!user;
  $('#hello').hidden = $('#change').hidden = $('.hero').hidden = !user;
  $('#staffLink').hidden = !!user;
  $('#who').textContent = user ? user.name : '';
}
$('#user').onsubmit = (e) => {
  e.preventDefault();
  const f = readForm(e.target);
  store.set('schoolcare-user', { email: f.email.toLowerCase(), name: f.title + f.first + ' ' + f.last });
  show();
};
$('#change').onclick = () => { store.set('schoolcare-user', null); $('#user').reset(); show(); };
show();
