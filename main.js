'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const root = document.documentElement;
const zh = () => root.lang === 'zh-CN';
const localized = (en, cn) => zh() ? cn : en;
const remember = (key, value) => {
  try { localStorage.setItem('yx-' + key, value); } catch {}
};

function renderLanguage() {
  for (const [key, property] of [['zh', 'textContent'], ['link', 'href'], ['label', 'ariaLabel'], ['alt', 'alt']]) {
    for (const node of all('[data-' + key + ']')) {
      const source = 'original' + key;
      node.dataset[source] ??= node[property];
      node[property] = localized(node.dataset[source], node.dataset[key]);
    }
  }
  document.title = localized('Yunhao Xiao · Power Electronics | Tsinghua University', '肖云昊 · 电力电子 | 清华大学');
  $('#query').placeholder = localized('Search papers, awards and more', '搜索研究方向、论文、专利与荣誉');
}
$('#language').onclick = () => {
  const active = document.getElementById(location.hash.slice(1));
  const inView = active && active.getBoundingClientRect().top >= 0 && active.getBoundingClientRect().top < innerHeight;
  root.lang = localized('zh-CN', 'en');
  remember('language', root.lang);
  renderLanguage();
  if (inView && active.id !== 'home') active.scrollIntoView({behavior: 'instant'});
  updateNav();
};

function renderTheme() {
  const dark = root.dataset.theme === 'dark';
  $('#theme').setAttribute('aria-pressed', dark);
  $('#theme use').setAttribute('href', dark ? '#sun' : '#moon');
}
$('#theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  remember('theme', root.dataset.theme);
  renderTheme();
};

const nav = $('nav');
const links = all('nav a');
const sections = all('main section');
function menu(open) {
  nav.classList.toggle('open', open);
  $('#toggle').setAttribute('aria-expanded', open);
  $('#toggle use').setAttribute('href', open ? '#close' : '#menu');
}
$('#toggle').onclick = () => menu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (!event.target.closest('#toggle')) menu(false);
});
function updateNav() {
  const cutoff = $('header').offsetHeight + 50;
  let current = sections.filter(s => s.getBoundingClientRect().top <= cutoff).pop() || sections[0];
  if (window.innerHeight + window.scrollY >= root.scrollHeight - 2) {
    const target = document.getElementById(location.hash.slice(1));
    current = target && target.getBoundingClientRect().top >= $('header').offsetHeight - 1
      ? target.closest('main section') || $('#contact') : $('#contact');
  }
  for (const link of links) {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', updateNav, {passive: true});
window.addEventListener('resize', updateNav);
function filterPapers(kind) {
  for (const button of all('[data-filter]')) button.setAttribute('aria-pressed', kind === button.dataset.filter);
  for (const paper of all('.paper')) paper.hidden = kind !== 'all' && paper.dataset.kind !== kind;
  updateNav();
}
for (const button of all('[data-filter]')) button.onclick = () => filterPapers(button.dataset.filter);
function revealHash() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('.paper[hidden]')) {
    filterPapers('all');
    target.scrollIntoView();
  }
  if (target?.id === 'home') window.scrollTo({top: 0});
  updateNav();
}
window.addEventListener('hashchange', revealHash);
for (const home of all('a[href="#home"]')) home.onclick = event => {
  event.preventDefault();
  history.replaceState(null, '', '#home');
  $('#home').focus({preventScroll: true});
  window.scrollTo({top: 0});
};

const bib = $('#citation');
let toastTimer;
async function copyText(value, button) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(value);
    copied = true;
  } catch {
    const field = document.createElement('textarea');
    field.value = value;
    field.style.cssText = 'position:fixed;top:0;left:-9999px';
    (button.closest('dialog') || document.body).append(field);
    field.select();
    try { copied = document.execCommand('copy'); } catch {}
    field.remove();
    button.focus();
  }
  const msg = copied ? localized('Copied', '已复制') : localized('Select the text to copy it manually', '请选中文字手动复制');
  if (bib.open) {
    const label = button.querySelector('span');
    label.textContent = msg;
    clearTimeout(button.reset);
    button.reset = setTimeout(() => { label.textContent = localized('Copy citation', '复制引用'); }, 1800);
  } else {
    $('.toast').textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('.toast').textContent = ''; }, 1800);
  }
}
for (const button of all('.cite')) {
  button.onclick = () => {
    const text = button.closest('article').querySelector('pre').textContent;
    $('#citation pre').textContent = text;
    $('#citation a').href = 'data:application/x-bibtex;charset=utf-8,' + encodeURIComponent(text + '\n');
    $('#citation a').download = text.split('{')[1].split(',')[0] + '.bib';
    $('#citation .copy span').textContent = localized('Copy citation', '复制引用');
    bib.showModal();
  };
}
$('#citation .copy').onclick = event => copyText($('#citation pre').textContent, event.currentTarget);
$('.address .copy').onclick = event => copyText($('.address a').textContent, event.currentTarget);

const finder = $('#finder');
const input = $('#query');
const results = $('#matches');
const targets = all('section, article');
const searchIndex = new Map(targets.map(item => {
  const area = item.matches('section') && !item.matches('#home, #education, #contact') ? item.querySelector('h2') : item;
  const terms = [area.textContent, area.dataset.zh, item.dataset.keywords, ...Array.from(area.querySelectorAll('[data-zh]'), n => n.dataset.zh)];
  return [item, terms.join(' ').toLowerCase().replace(/\s+/g, ' ')];
}));
function findMatches() {
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  results.replaceChildren();
  for (const [item, text] of searchIndex) {
    if (!words.length && !item.matches('section')) continue;
    if (!words.every(word => text.includes(word))) continue;
    const link = document.createElement('a');
    link.href = '#' + item.id;
    if (item.matches('article')) {
      const category = document.createElement('small');
      category.textContent = item.closest('section').querySelector('h2').textContent;
      if (item.querySelector('.year')) category.textContent += ' · ' + item.querySelector('.year').textContent;
      link.append(category);
    }
    link.append(item.querySelector('h2,h3').textContent.trim());
    link.onclick = () => {
      finder.close();
      if (item.hidden) filterPapers('all');
      if (item.id === 'home') {
        window.scrollTo({top: 0});
        history.replaceState(null, '', '#home');
        return false;
      }
    };
    results.append(link);
  }
  if (!results.children.length) {
    const empty = document.createElement('p');
    empty.textContent = localized('No results found.', '没有找到匹配结果。');
    results.append(empty);
  }
  results.scrollTop = 0;
}
function search() {
  menu(false);
  input.value = '';
  findMatches();
  finder.showModal();
  input.focus();
}
$('#search').onclick = search;
input.oninput = findMatches;
input.onkeydown = event => {
  if (event.key === 'Escape' && !event.isComposing) {
    event.preventDefault();
    finder.close();
    return;
  }
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    results.querySelector('a')?.click();
  }
  if (event.key === 'ArrowDown') results.querySelector('a')?.focus();
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    menu(false);
    $('#toggle').focus();
  }
  if (!document.querySelector('dialog[open]') &&
      (event.key === '/' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'))) {
    event.preventDefault();
    search();
  }
});
for (const dialog of [bib, finder]) dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
renderLanguage();
renderTheme();
revealHash();
