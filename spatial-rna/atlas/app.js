'use strict';
const $ = id => document.getElementById(id);
const fmt = value => value.toLocaleString('zh-CN');
const rate = (part, whole) => (100 * part / whole).toFixed(2) + '%';
const total = r => r[1] + r[2] + r[3] + r[4];
function tableRows(rows) {
  return rows.map(values => {
    const row = document.createElement('tr');
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = typeof value === 'number' ? fmt(value) : value;
      row.append(cell);
    }
    return row;
  });
}
function option(text, value) {
  const item = document.createElement('option');
  item.value = value;
  item.textContent = text;
  return item;
}
const notes = {
  organ: '按本版来源的器官或组织分组，未报告单列。',
  disease_status: '按来源的疾病、取材或治疗状态分组，未报告单列。',
  technology: '同一平台的厂商名称和简写合并。来源仅注明 MERFISH 的矩阵单独列出。',
  species: '人源、动物、混合物种和植物分列统计。'
};
const dims = {organ:'器官与组织', disease_status:'疾病状态', species:'物种', technology:'技术平台'};
const url = new URLSearchParams(location.search);
let dimension = Object.hasOwn(dims,url.get('group')) ? url.get('group') : 'organ', page = 0;
const platform = $('platform');
const platforms = atlas.qc.map(row => row.name);
for (const name of platforms) platform.append(option(name,name));
const selected = () => platform.value ? [platform.value] : platforms;
function populations() { return platform.value ? perPlatform[platform.value].dist : atlas.dist; }
$('search').value = url.get('q') || '';
const pageSize = 8;
function groups() {
  const query = $('search').value.trim().toLowerCase();
  const isPlatform = dimension === 'technology';
  const entries = selected().flatMap(name => {
    const rows = isPlatform ? atlas.groups.technology.filter(r => r[0] === name) : perPlatform[name].groups[dimension];
    return rows.map(row => ({name,row}));
  });
  const filtered = entries.filter(({name,row}) => {
    const label = row[0] === '代谢功能障碍相关脂肪性肝病' ? row[0] + ' MASLD' : row[0];
    return (name + ' ' + label).toLowerCase().includes(query);
  }).sort((a,b) => total(b.row)-total(a.row));
  $('dimensionhead').hidden = isPlatform;
  $('dimensionhead').textContent = dims[dimension];
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  page = Math.min(last, Math.max(0, page));
  const data = filtered.slice(page * pageSize, (page + 1) * pageSize).map(({name,row}) =>
    [name, ...(isPlatform ? [] : [row[0]]), total(row), ...row.slice(1)]);
  $('groupbody').replaceChildren(...tableRows(data));
  $('matches').textContent = filtered.length ? '第 ' + (page + 1) + ' / ' + (last + 1) + ' 页　共 ' + filtered.length + ' 组' : '没有匹配的分组';
  $('prev').disabled = page === 0;
  $('next').disabled = page === last;
  $('groupnote').textContent = notes[dimension];
  $('masld-source').hidden = !(dimension === 'disease_status' && query &&
    filtered.some(({row}) => row[0] === '代谢功能障碍相关脂肪性肝病'));
}
for (const btn of $('tabs').querySelectorAll('button')) {
  btn.setAttribute('aria-pressed', String(btn.dataset.key === dimension));
  btn.addEventListener('click', () => {
    dimension = btn.dataset.key;
    $('search').placeholder = dimension === 'technology' ? '输入英文平台名' : '输入分组名称';
    for (const item of $('tabs').querySelectorAll('button')) item.setAttribute('aria-pressed', String(item === btn));
    page = 0; $('search').value = ''; groups();
  });
}
$('search').addEventListener('input', () => { page = 0; groups(); });
$('prev').addEventListener('click', () => { page--; groups(); });
$('next').addEventListener('click', () => { page++; groups(); });
atlas.thr.forEach(([c,g], i) => $('threshold').append(option(c + ' 计数 / ' + g + ' 个基因', i)));
$('threshold').value = '4';
function quality() {
  const i = Number($('threshold').value);
  const pop = populations();
  const base = pop['全部细胞'];
  const pct = rate(base.pass[i], base.n);
  $('population').textContent = (platform.value || '全库') + ' 保留细胞';
  $('denom').textContent = '分母为 ' + fmt(base.n) + ' 个细胞观测。';
  $('kept').textContent = fmt(base.pass[i]);
  $('percent').textContent = '保留率 ' + pct;
  $('fill').style.width = pct;
  $('techbody').replaceChildren(...tableRows(atlas.qc.filter(r => selected().includes(r.name)).map(r => [r.name,r.pass[i],rate(r.pass[i],r.n)])));
  $('passbody').replaceChildren(...tableRows(atlas.thr.map(([c,g],i) =>
  [c + ' / ' + g, base.pass[i], ...['全部细胞','人源','动物','混合物种','植物'].map(s => pop[s] ? rate(pop[s].pass[i], pop[s].n) : '无细胞')])));
}
$('threshold').addEventListener('change', quality);
function scopes() {
  const saved = $('scope').value, pop=populations();
  $('scope').replaceChildren(...['全部细胞','人源','动物','混合物种','植物'].filter(s=>pop[s]).map(s=>option(s,s)));
  $('scope').value = pop[saved] ? saved : '全部细胞';
}
function distribution() {
  const v = populations()[$('scope').value];
  $('distplatform').textContent = '统计平台为' + (platform.value || '全部平台');
  $('cm').textContent = fmt(v.counts[atlas.q.indexOf(50)]);
  $('gm').textContent = fmt(v.genes[atlas.q.indexOf(50)]);
  $('qbody').replaceChildren(...tableRows(atlas.q.map((p,i) =>
    [p===0?'最小值':p===100?'最大值':p===50?'中位数':'第 '+p+' 百分位',v.counts[i],v.genes[i]])));
}
$('scope').addEventListener('change', distribution);
function updatePlatform() { page=0; groups(); scopes(); quality(); distribution(); }
platform.addEventListener('change',updatePlatform);
updatePlatform();
