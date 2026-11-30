'use strict';

const units = {cell:'单细胞', spot:'空间点（spot）', bin:'固定分箱（bin）', pixel:'像素（pixel）'};
const fmt = new Intl.NumberFormat('zh-CN');
const byId = id => document.getElementById(id);
const body = byId('entries');
const pageSize = 20;
let catalog, filtered = [], page = 0;
const textCell = (row, value) => { const td = row.insertCell(); td.textContent = value; return td; };
function link(parent, name, href) {
  if (!/^https?:\/\//i.test(href || '')) return;
  const a = document.createElement('a');
  a.textContent = name; a.href = href;
  parent.append(a);
}
function line(parent, content) {
  const p = document.createElement('div'); p.textContent = content; parent.append(p); return p;
}
function scope() {return byId('scope').value;}
function exportRows() {
  const fields = ['状态','对象或矩阵 ID','来源研究','样本标识','物种','项目一区论文匹配','技术平台','观测单位','观测数','目录字节','来源页','标准化对象或下载页','公开存储地址','数据集 DOI','论文题名','论文 DOI','关联依据','公开元数据检查','许可'];
  const lines = [fields,...filtered.map(r => [r.status || r.tier,r.id,r.study,r.sample,r.species,r.q1===undefined?'':(r.q1?'已匹配':'未匹配'),r.platform,units[r.unit] || r.unit,r.n,r.bytes??'',r.source,r.object,r.uri || '',r.dataset_doi,r.papers.map(d=>catalog.titles[d] || '').join(' | '),r.papers.join(' | '),r.evidence,r.check || '',r.license || ''])];
  const csv=lines.map(values=>values.map(v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n');
  const a=document.createElement('a'), file=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  a.href=file;a.download=(scope()==='current'?'现有矩阵来源':'新增下载候选')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(file),1000);
}
function draw() {
  body.replaceChildren();
  for (const r of filtered.slice(page*pageSize,(page+1)*pageSize)) {
    const tr=body.insertRow(),dataset=textCell(tr,'');
    line(dataset,r.study);line(dataset,r.sample).className='muted';line(dataset,r.id).className='minor';
    const meta=textCell(tr,'');line(meta,r.platform);line(meta,(units[r.unit] || r.unit)+' · '+fmt.format(r.n));
    if (r.bytes!=null) line(meta,(r.bytes/1e9).toLocaleString('zh-CN',{maximumFractionDigits:3})+' GB');
    line(meta,r.status || r.tier).className='muted';
    const src=textCell(tr,'');link(src,'来源页',r.source);
    if(r.object && r.object!==r.source) link(src,'公开对象',r.object);
    if(r.dataset_doi) link(src,'数据集 DOI '+r.dataset_doi,'https://doi.org/'+r.dataset_doi);
    if(r.check) line(src,r.check).className='minor';
    const paper=textCell(tr,'');
    if(r.papers.length) for(const doi of r.papers) {
      line(paper,catalog.titles[doi] || '题名待核');
      link(paper,doi,'https://doi.org/'+doi);
    } else line(paper,'关联论文待核实');
    line(paper,r.evidence).className='minor';
  }
  byId('page-state').textContent=filtered.length?'共 '+fmt.format(filtered.length)+' 条 · 第 '+(page+1)+' / '+Math.ceil(filtered.length/pageSize)+' 页':'无匹配记录';
  byId('back').disabled=page===0;byId('next').disabled=(page+1)*pageSize>=filtered.length;byId('export').disabled=!filtered.length;
}
function filter() {
  const query=byId('query').value.trim().toLowerCase();
  const status=byId('status').value, unit=byId('unit').value;
  filtered=catalog[scope()].filter(r=>(!status||(r.status||r.tier)===status)&&(!unit||r.unit===unit)&&(!byId('species').value||r.species===byId('species').value)&&(scope()==='current'||!byId('q1').value||r.q1)&&(!query||[r.id,r.study,r.sample,r.platform,r.dataset_doi,r.species,...r.papers.flatMap(d=>[d,catalog.titles[d]])].join(' ').toLowerCase().includes(query)));
  page=0;draw();
}
function setScope() {
  byId('q1label').hidden=scope()==='current';
  const select=byId('status'); select.replaceChildren(new Option('全部状态',''));
  const states=scope()==='current'?['主表','待复核']:['优先下载','待核切片重叠','待核论文关联','待核许可','待核公开读取'];
  for (const s of states) if(catalog[scope()].some(r=>(r.status||r.tier)===s)) select.add(new Option(s,s));
  if(scope()==='candidates') select.value='优先下载';
  filter();
}
async function start(){
  const response=await fetch('sources.json'); if(!response.ok) throw Error(response.status);catalog=await response.json();
  if(location.hash==='#downloads') byId('scope').value='candidates';
  const species=byId('species');
  const aliases={'mus musculus':'mouse','homo sapiens':'human'};
  const names={human:'人源',mouse:'小鼠',mixture:'混合物种','Callithrix jacchus':'普通狨猴',macaque:'猕猴','Drosophila melanogaster':'黑腹果蝇','arabidopsis thaliana':'拟南芥',rat:'大鼠'};
  const entries=[...catalog.current,...catalog.candidates];
  for(const r of entries)r.species=aliases[String(r.species).toLowerCase()]||r.species;
  species.replaceChildren(new Option('全部物种',''));
  for(const s of [...new Set(entries.map(r=>r.species).filter(Boolean))].sort())species.add(new Option(names[s]||s,s));
  for(const id of ['unit','status','species','q1']) byId(id).addEventListener('change',filter);
  byId('scope').addEventListener('change',setScope);byId('query').addEventListener('input',filter);
  byId('back').addEventListener('click',()=>{page--;draw();});byId('next').addEventListener('click',()=>{page++;draw();});
  byId('export').addEventListener('click',exportRows);setScope();
}
start().catch(()=>{byId('page-state').textContent='来源清单读取失败，请刷新页面。';});
