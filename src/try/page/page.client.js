// The page is complete without this. It adds the replay, the slider and the copy button.
(() => {
  const root = document.documentElement;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !location.hash) {
    root.classList.add('playing');
    setTimeout(() => root.classList.remove('playing'), 1700);
  }

  const slide = document.querySelector('.slide');
  if (slide) {
    const points = JSON.parse(document.getElementById('settling').textContent);
    const here = document.querySelector('.here');
    const dot = document.querySelector('.dot');
    const then = document.querySelector('.then');
    const show = () => {
      const point = points[Number(slide.value)];
      here.style.left = dot.style.left = `${point.x}%`;
      dot.style.top = `${point.y}%`;
      then.querySelector('b').textContent = point.title;
      then.querySelector('span').textContent = point.text;
      slide.setAttribute('aria-valuetext', `${point.title}. ${point.text}`);
    };
    slide.addEventListener('input', show);
    show();
  }

  for (const button of document.querySelectorAll('.copy button')) {
    button.addEventListener('click', async () => {
      const code = button.parentElement.querySelector('code');
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = 'Copied';
      } catch {
        getSelection().selectAllChildren(code);
        button.textContent = 'Selected';
      }
      setTimeout(() => { button.textContent = 'Copy'; }, 1600);
    });
  }

  // A link to one job opens it.
  const open = () => { const job = location.hash && document.getElementById(location.hash.slice(1)); for (let at = job; at; at = at.parentElement) if (at.tagName === 'DETAILS') at.open = true; };
  addEventListener('hashchange', open);
  open();
})();
