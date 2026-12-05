const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '../qori-web/index.html'), 'utf8');
const script = fs.readFileSync(path.join(__dirname, '../qori-web/js/empresa-home.js'), 'utf8');

function fixture() {
  const dom = new JSDOM(html, { url: 'https://gosqori.com/', runScripts: 'outside-only' });
  dom.window.eval(script);
  return dom;
}

test('La primera entrada explica Qori Empresa y conserva el portal de embajadores y los programas gratuitos', () => {
  const dom = fixture();
  try {
    const d = dom.window.document;
    assert(d.querySelector('main > section').classList.contains('eh-hero'));
    assert.equal(d.querySelectorAll('h1').length, 1);
    assert.match(d.querySelector('.eh-hero').textContent, /clientes, ventas y proveedores/);
    assert.equal(d.querySelector('.eh-access a').getAttribute('href'), '/seller/');
    assert.equal(d.querySelector('.qori-launch a[href="/seller/"]').textContent, 'Portal de embajadores');
    assert.equal(d.querySelector('.qori-launch .launch-primary').getAttribute('href'), '/pense-en-ti/');
    for (const a of d.querySelectorAll('a[href^="#"]')) {
      const id = a.getAttribute('href').slice(1);
      if (id) assert(d.getElementById(id), `Anchor not found: ${id}`);
    }
  } finally { dom.window.close(); }
});

test('El selector de herramientas cambia el contenido y conserva una sola pestaña y panel activos', () => {
  const dom = fixture();
  try {
    const d = dom.window.document;
    const tabs = [...d.querySelectorAll('#eh-tool-tabs [role="tab"]')];
    assert.equal(tabs.length, 5);
    for (const tab of tabs) {
      tab.click();
      assert.equal(d.querySelectorAll('#eh-tool-tabs [aria-selected="true"]').length, 1);
      assert.equal(d.querySelectorAll('.eh-panel:not([hidden])').length, 1);
      assert.equal(tab.tabIndex, 0);
      assert.equal(d.getElementById(tab.getAttribute('aria-controls')).hidden, false);
    }
    d.querySelector('[data-next-tab="eh-tool-tabs"]').click();
    assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
    assert.equal(d.activeElement, tabs[0]);
  } finally { dom.window.close(); }
});

test('Las pestañas responden al teclado, incluidos extremos y retorno circular', () => {
  const dom = fixture();
  try {
    const d = dom.window.document;
    function key(el, value) { el.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })); }
    const tabs = [...d.querySelectorAll('#eh-tool-tabs [role="tab"]')];
    tabs[0].focus(); key(tabs[0], 'ArrowLeft'); assert.equal(d.activeElement, tabs.at(-1));
    key(d.activeElement, 'Home'); assert.equal(d.activeElement, tabs[0]);
    key(d.activeElement, 'End'); assert.equal(d.activeElement, tabs.at(-1));
    key(d.activeElement, 'ArrowRight'); assert.equal(d.activeElement, tabs[0]);
    const cases = [...d.querySelectorAll('#eh-case-tabs [role="tab"]')];
    cases[0].focus(); key(cases[0], 'ArrowDown'); assert.equal(d.activeElement, cases[1]);
    key(d.activeElement, 'ArrowUp'); assert.equal(d.activeElement, cases[0]);
  } finally { dom.window.close(); }
});

test('Cada negocio muestra su propio recorrido ilustrativo sin presentar datos de clientes reales', () => {
  const dom = fixture();
  try {
    const d = dom.window.document;
    assert.equal(d.querySelectorAll('.eh-tool').length, 6);
    for (const tab of d.querySelectorAll('#eh-case-tabs [role="tab"]')) {
      tab.click();
      const panel = d.getElementById(tab.getAttribute('aria-controls'));
      assert.equal(d.querySelectorAll('.eh-case-content:not([hidden])').length, 1);
      assert.match(panel.textContent, /Ejemplo de aplicación/);
      assert.equal(panel.querySelectorAll('li').length, 4);
    }
    assert.match(d.querySelector('.eh-example-label').textContent, /ilustrativa/);
    assert.equal(d.querySelectorAll('.eh-hero form, .eh-hero input').length, 0);
  } finally { dom.window.close(); }
});
