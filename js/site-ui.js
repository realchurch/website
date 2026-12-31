/* Static pages: local navigation and filtering only; content works without JS. */
(() => {
  'use strict';
  if (document.body.dataset.languageEntry === 'true') {
    const query = new URLSearchParams(location.search);
    if (query.get('lang') === 'en') {
      location.replace('/en/index.html' + location.hash);
      return;
    }
  }
  const button = document.querySelector('body > header .hamburger');
  const nav = document.getElementById('primary-menu');
  if (button && nav) {
    const toggle = open => {
      button.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('menu-open', open);
    };
    button.addEventListener('click', () => toggle(button.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
        toggle(false);
        button.focus();
      }
    });
    nav.addEventListener('click', e => { if (e.target.closest('a')) toggle(false); });
    document.body.classList.add('menu-ready');
  }
  const input = document.getElementById('article-search');
  if (input) {
    const status = document.getElementById('search-status');
    const groups = [...document.querySelectorAll('.topic-group')];
    const korean = document.documentElement.lang === 'ko';
    const normalize = text => text.normalize('NFKC').toLocaleLowerCase();
    function filter() {
      const query = normalize(input.value.trim());
      let shown = 0;
      for (const group of groups) {
        let visible = 0;
        for (const card of group.querySelectorAll('.article-item')) {
          const matches = normalize(card.textContent).includes(query);
          card.hidden = !matches;
          if (matches) visible++;
        }
        group.hidden = visible === 0;
        shown += visible;
      }
      status.textContent = korean ? `칼럼 ${shown}개` : `${shown} articles`;
    }
    input.addEventListener('input', filter);
    input.closest('.article-search').hidden = false;
    filter();
  }
})();
