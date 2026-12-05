(() => {
  'use strict';
  // Local, illustrative navigation only: no login, tracking or production writes.
  function initTabs(group) {
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;
    const vertical = group.getAttribute('aria-orientation') === 'vertical';
    function select(tab, focus = false) {
      for (const item of tabs) {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        const panel = document.getElementById(item.getAttribute('aria-controls'));
        if (panel) {
          panel.hidden = !active;
          panel.classList.toggle('eh-panel-enter', active);
        }
      }
      if (focus) tab.focus({ preventScroll: true });
    }
    for (const tab of tabs) {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', event => {
        const next = vertical ? 'ArrowDown' : 'ArrowRight';
        const previous = vertical ? 'ArrowUp' : 'ArrowLeft';
        let index = tabs.indexOf(tab);
        if (event.key === next) index = (index + 1) % tabs.length;
        else if (event.key === previous) index = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') index = 0;
        else if (event.key === 'End') index = tabs.length - 1;
        else return;
        event.preventDefault();
        select(tabs[index], true);
      });
    }
    const advance = document.querySelector(`[data-next-tab="${group.id}"]`);
    advance?.addEventListener('click', () => {
      const index = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
      select(tabs[(index + 1) % tabs.length], true);
    });
  }
  document.querySelectorAll('[data-eh-tabs]').forEach(initTabs);
})();
