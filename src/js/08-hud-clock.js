/* VE:LASH footer clock (Tokyo time) */
(() => {
  const foot = document.querySelector('.footer-bottom');
  if (!foot) return;
  const ft = document.createElement('span');
  ft.className = 'ft-clock';
  foot.insertBefore(ft, foot.lastElementChild);
  const tick = () => { ft.innerHTML = `<i></i>TOKYO ${new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Tokyo', hour12: false, hour: '2-digit', minute: '2-digit' })}`; };
  tick(); setInterval(tick, 30000);
})();
