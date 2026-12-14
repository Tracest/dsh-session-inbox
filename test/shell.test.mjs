import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/shell.mjs', import.meta.url), 'utf8');
const template = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const sidebar = fs.readFileSync(new URL('../vendor/sidebar-client-0.2.2-rc.1.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const currentSidebarCss = [...sidebar.matchAll(/^\s*const css(?:\$\d)? = ("(?:\\.|[^"\\])*");$/gm)]
  .map(match => JSON.parse(match[1])).find(css => css.includes('.hHd-Xa_root'));
const windowsSidebarCss = fs.readFileSync(new URL('./fixtures/sidebar-windows-0.2.1-rc.5.css', import.meta.url), 'utf8');
const nativeSheets = ['WorkspaceBrowser', 'Rows', 'WorkspacePicker'];
const versions = JSON.parse(fs.readFileSync(new URL('../compatibility.json', import.meta.url), 'utf8')).dshVersions;

/** Both native compatibility CSS and the compact shell belong to this plugin.
 * Reloading the shell may replace only its own sheet, never the native fallback. */
function shellFixture(sidebarCss = currentSidebarCss) {
  const styles = [];
  const listeners = new Set();
  const mode = { value: 'inbox' };
  const element = () => ({ dataset: {}, textContent: '', remove() {
    const index = styles.indexOf(this);
    if (index >= 0) styles.splice(index, 1);
  } });
  styles.push(Object.assign(element(), { dataset: { plugin: '@deepseek-ai/dsh-client-ui-sidebar',
    pluginCss: '@deepseek-ai/dsh-client-ui-sidebar/SidebarRoot.module.css' }, textContent: sidebarCss }));
  for (const name of nativeSheets) {
    styles.push(Object.assign(element(), { dataset: { plugin: 'dsh-session-inbox',
      pluginCss: `dsh-session-inbox/${name}.module.css` }, textContent: `${name} native styles` }));
  }
  styles.push(Object.assign(element(), { dataset: { plugin: 'another-plugin' }, textContent: 'other styles' }));
  const document = {
    documentElement: { dataset: {} }, createElement: element,
    head: { appendChild(style) { styles.push(style); } },
    querySelectorAll(selector) {
      const attribute = selector.match(/^style\[data-([a-z-]+)="([^"]+)"\]$/);
      if (!attribute) throw new Error(`Unsupported selector: ${selector}`);
      const key = attribute[1].replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      return styles.filter(style => style.dataset[key] === attribute[2]);
    },
  };
  const context = vm.createContext({ document, window: {}, INBOX_CSS: template,
    inboxReadModeSnapshot: () => mode.value,
    inboxSubscribeMode: listener => { listeners.add(listener); return () => listeners.delete(listener); },
  });
  vm.runInContext(source, context);
  const start = () => {
    let dispose;
    context.inboxInstallShell({ effect(callback) { dispose = callback(); } });
    return dispose;
  };
  return { styles, document, listeners, start, switchMode(value) {
    mode.value = value;
    listeners.forEach(listener => listener());
  } };
}

test('mounting and switching layouts keep all native CSS and unrelated plugin sheets', () => {
  const fixture = shellFixture();
  const original = [...fixture.styles];
  const dispose = fixture.start();
  for (const mode of ['original', 'inbox', 'original']) {
    fixture.switchMode(mode);
    assert.equal(fixture.document.documentElement.dataset.inboxMode, mode);
    assert.ok(original.every(style => fixture.styles.includes(style)), 'native fallback CSS was removed');
  }
  dispose();
  assert.deepEqual(fixture.styles, original);
  assert.equal(fixture.listeners.size, 0);
  assert.equal(fixture.document.documentElement.dataset.inboxMode, undefined);
});

test('disposing a stale shell after replacement cannot remove the current mode or native sheets', () => {
  const fixture = shellFixture();
  const original = [...fixture.styles];
  const disposeOld = fixture.start();
  const disposeNew = fixture.start();
  disposeOld();
  assert.equal(fixture.document.documentElement.dataset.inboxMode, 'inbox');
  assert.ok(original.every(style => fixture.styles.includes(style)));
  assert.equal(fixture.styles.filter(style => style.dataset.inboxShell === 'dsh-session-inbox').length, 1);
  fixture.switchMode('original');
  assert.equal(fixture.document.documentElement.dataset.inboxMode, 'original');
  disposeNew();
  assert.deepEqual(fixture.styles, original);
});

for (const [platform, css, prefix] of [['0.2.2-rc.1 npm', currentSidebarCss, 'hHd-Xa'], ['0.2.1-rc.5 Windows fixture', windowsSidebarCss, 'wtg9ga']]) {
  test(`${platform} compact selectors use the loaded official sidebar hashes`, () => {
    const fixture = shellFixture(css);
    const dispose = fixture.start();
    const actual = fixture.styles.find(style => style.dataset.inboxShell === 'dsh-session-inbox').textContent;
    assert.ok(actual.includes(`html[data-inbox-mode="inbox"] .${prefix}_root:not(.${prefix}_collapsed)`));
    assert.ok(actual.includes(`.${prefix}_panelList{grid-area:nav;display:grid;`));
    assert.ok(actual.includes(`.${prefix}_regionArea{grid-area:region;`));
    assert.ok(!actual.includes('.dsi-shell-'), 'unresolved shell alias');
    assert.ok(!actual.includes(`.${prefix === 'wtg9ga' ? 'hHd-Xa' : 'wtg9ga'}_root`));
    dispose();
  });
}

test('the compact grid keeps the direct-child guard and the panel seats stay one row', () => {
  // 0.2.2-rc.2 nests the region inside its own scroll area. Matching only the region there
  // collapsed the scroll row to zero height and hid the whole sidebar, so the grid must stay
  // behind the direct-child guard while the panel seats still collapse into a single row.
  for (const prefix of ['hHd-Xa', 'wtg9ga']) {
    const fixture = shellFixture(prefix === 'hHd-Xa' ? currentSidebarCss : windowsSidebarCss);
    const dispose = fixture.start();
    const actual = fixture.styles.find(style => style.dataset.inboxShell === 'dsh-session-inbox').textContent;
    assert.ok(actual.includes(`.${prefix}_root:not(.${prefix}_collapsed):has(> .${prefix}_regionArea)`),
      'the compact grid lost its direct-child guard');
    for (const rule of actual.split('}')) {
      if (!rule.includes('grid-template-areas:')) continue;
      assert.ok(rule.includes(`:has(> .${prefix}_regionArea)`), 'a grid layout rule escaped the guarded scope');
    }
    assert.ok(actual.includes(':is(:has(> .'), 'the panel row scope lost its root guard');
    const panelRule = actual.split('}').find(rule => rule.includes(`.${prefix}_panelList{grid-area:nav;display:grid;`));
    assert.ok(panelRule, 'the panel seats are not laid out in one row');
    assert.ok(!panelRule.includes(`:has(> .${prefix}_regionArea)`),
      'the panel row is still tied to the grid scope, so nested shells keep the stacked list');
    assert.ok(actual.includes(`.${prefix}_panelRow{width:100%;`), 'the panel seats kept the native stacked row');
    assert.ok(actual.includes('scrollArea{display:flex;flex-direction:column;'),
      'the nested scroll area no longer lays out as a column');
    assert.ok(actual.includes('regionArea{flex:1;min-height:0}'),
      'the nested region no longer takes the leftover height, so the shelves float');
    dispose();
  }
});

test('missing and ambiguous native classes fail before replacing the current shell', () => {
  for (const invalidCss of [windowsSidebarCss.replaceAll('.wtg9ga_panelList', '.unrelated'),
    windowsSidebarCss + '\n.another_root{}']) {
    const fixture = shellFixture(invalidCss);
    const original = [...fixture.styles];
    assert.throws(() => fixture.start(), /missing or ambiguous/);
    assert.deepEqual(fixture.styles, original);
  }
});

test('another plugin cannot supply the native sidebar class map', () => {
  const fixture = shellFixture();
  fixture.styles[0].dataset.plugin = 'another-plugin';
  assert.throws(() => fixture.start(), /one loaded native SidebarRoot stylesheet/);
});


for (const version of versions) test(`${version} resolves the actual sidebar stylesheet, including older optional wrappers`, () => {
  const original = fs.readFileSync(new URL(`../vendor/sidebar-client-${version}.js`, import.meta.url), 'utf8');
  let registration;
  vm.runInNewContext(original, { window: { __ModuleLoader__: { load(value) { registration = value; } } } });
  const path = 'src/client/SidebarRoot.module.css';
  const css = registration.meta?.().stylesheets[path].text({}) ??
    [...original.matchAll(/const css(?:\$\d+)?\s*=\s*("(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)/g)]
      .map(match => vm.runInNewContext(match[1])).find(value => /\.[\w-]+_root(?![\w-])/.test(value));
  assert.ok(css, 'the current native sheet must come from the fixture');
  const fixture = shellFixture(css);
  if (registration.meta) fixture.styles[0].dataset = { plugin: registration.id, path };
  fixture.start();
  const installed = fixture.styles.find(style => style.dataset.inboxShell === 'dsh-session-inbox').textContent;
  assert.ok(!installed.includes('.dsi-shell-'));
  assert.equal(fixture.document.documentElement.dataset.inboxMode, 'inbox');
});

test('delayed 0.3 renderer styles install once and are released on dispose', () => {
  const fixture = shellFixture();
  const sheet = fixture.styles.shift();
  sheet.dataset = {plugin: '@deepseek-ai/dsh-client-ui-sidebar', path: 'src/client/SidebarRoot.module.css'};
  let ready, disconnected = false, dispose;
  const sandbox = vm.createContext({document:fixture.document,window:{},INBOX_CSS:template,
    inboxReadModeSnapshot:()=> 'inbox',inboxSubscribeMode:()=>()=>{}, setTimeout, clearTimeout,
    MutationObserver:class {constructor(cb){ready=cb} observe(){} disconnect(){disconnected=true}}});
  vm.runInContext(source,sandbox);
  sandbox.inboxInstallShell({effect(cb){dispose=cb()}});
  assert.equal(fixture.document.documentElement.dataset.inboxMode,undefined);
  fixture.styles.push(sheet);
  ready();
  assert.ok(disconnected);
  assert.equal(fixture.document.documentElement.dataset.inboxMode,'inbox');
  dispose();
  assert.ok(fixture.styles.includes(sheet));
  assert.equal(fixture.document.documentElement.dataset.inboxMode,undefined);
});
