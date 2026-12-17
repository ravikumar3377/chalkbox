addEventListener('DOMContentLoaded', () => {
  const q = document.getElementById('q'), items = [...document.querySelectorAll('#tools li')], cats = [...document.querySelectorAll('#tools .cat')];
  const find = () => {
    const w = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    items.forEach(i => i.hidden = !w.every(x => i.dataset.s.includes(x)));
    cats.forEach(c => c.hidden = !c.querySelector('li:not([hidden])'));
    document.getElementById('none').hidden = cats.some(c => !c.hidden);
  };
  q.oninput = find; find();
  document.getElementById('find').onsubmit = e => {
    e.preventDefault();
    const a = items.filter(i => !i.hidden);
    if (q.value && a.length === 1) location.href = a[0].querySelector('a').href;
    else document.getElementById('tools').scrollIntoView();
  };
});
