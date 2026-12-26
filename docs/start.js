// เริ่มหน้าเจ้าหน้าที่ หลังโหลด staff.js และ repairs.js แล้ว
if (demo) {
  $('#demoLogin').insertAdjacentHTML('beforeend', demo.users.map(([email, label, can]) => `<button type="button" class="card tile" data-demo="${email}"><b>${esc(label)}</b><br><span class="mute">${esc(can)}</span></button>`).join(''));
  $('#demoLogin').onclick = (e) => {
    const b = e.target.closest('[data-demo]');
    if (b) busy(b, async () => { setSession(demo.signIn(b.dataset.demo)); await start(); });
  };
}
if (session) start().catch((e) => { signedOut(); message(e.message, true); });
else signedOut();
