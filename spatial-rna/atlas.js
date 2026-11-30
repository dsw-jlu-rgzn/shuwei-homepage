'use strict';
const el=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('zh-CN');
const names={human:'人', 'homo sapiens':'人', mouse:'小鼠','mus musculus':'小鼠','callithrix jacchus':'普通狨猴',macaque:'猕猴','drosophila melanogaster':'黑腹果蝇',rat:'大鼠',cow:'牛',chicken:'鸡','arabidopsis thaliana':'拟南芥'};
const speciesName=s=>names[(s||'').toLowerCase()]||s||'未标注';
const text=(tag,value)=>{const node=document.createElement(tag);node.textContent=value;return node};
function csv(items,columns){
 const escape=value=>{let s=String(value??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 return '\uFEFF'+[columns,...items.map(r=>columns.map(k=>r[k]))].map(row=>row.map(escape).join(',')).join('\r\n')+'\r\n';
}
async function init(){
 const response=await fetch('catalog.json');if(!response.ok)throw Error('索引读取失败');const data=await response.json(),all=data.records;
 el('date').textContent='已复核版本　'+data.date.slice(0,16).replace('T',' ')+' 北京时间';
 el('cells').textContent=fmt(data.cells);el('matrices').textContent=fmt(all.length);el('bytes').textContent=(data.bytes/1e9).toFixed(2)+' GB';el('version').textContent=data.version;
 el('countnote').textContent='观测数按矩阵中的细胞行累加。按同研究同名标本仅取一个面板时，合计 '+fmt(data.conservative)+' 条。'+data.panels+' 份额外面板的物理细胞重叠程度仍待核实。';
 const groups=data.increase.slice().sort((a,b)=>b.cells-a.cells);
 el('delta').textContent='新增 '+fmt(groups.reduce((n,g)=>n+g.matrices,0))+' 份矩阵，共 '+fmt(groups.reduce((n,g)=>n+g.cells,0))+' 条细胞观测。';
 for(const g of groups){const row=text('div',g.name+' · '+fmt(g.cells));row.className='bar';const bar=text('i','');bar.style.width=(100*g.cells/groups[0].cells)+'%';row.append(bar);el('bars').append(row)}
 for(const [id,values] of [['species',all.map(r=>speciesName(r.species))],['source',all.map(r=>r.collection)]]){
  for(const v of [...new Set(values)].sort((a,b)=>a.localeCompare(b,'zh-CN')))el(id).add(new Option(v,v));
 }
 const detail=el('detail');el('close').onclick=()=>detail.close();
 function show(r){
  el('dtitle').textContent=r.sample||r.id;const fields=el('fields'),links=el('links');fields.replaceChildren();links.replaceChildren();
  const items=[['矩阵编号',r.id],['研究',r.study],['来源',r.collection],['物种 / 组织',speciesName(r.species)+' / '+(r.tissue||'未标注')],['技术',r.technology],['观测 / 基因',fmt(r.cells)+' / '+fmt(r.genes)],['正式文件大小',fmt(r.bytes)+' 字节'],['正式文件 SHA-256',r.sha256],['来源使用条款',r.terms]];
  if(r.public_source.startsWith('s3://'))items.push(['公开 Zarr 地址',r.public_source]);
  for(const [key,val] of items)if(val)fields.append(text('dt',key),text('dd',val));
  const seen=new Set();for(const [name,url] of [['上游数据入口',r.public_source],['研究数据页',r.study_page],['论文',r.paper]]){
   if(!url.startsWith('https://')||seen.has(url))continue;seen.add(url);const a=text('a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
  }
  detail.showModal();
 }
 let list=all,page=0;const size=20;
 function render(){
  const body=el('rows');body.replaceChildren();
  for(const r of list.slice(page*size,(page+1)*size)){const tr=document.createElement('tr'),a=text('td',r.sample||r.id),b=text('td',speciesName(r.species)),n=text('td',fmt(r.cells)),action=text('td',''),button=text('button','详情');a.append(text('small',r.id));b.append(text('small',r.tissue||'未标注'));n.className='num';button.onclick=()=>show(r);button.setAttribute('aria-label','查看 '+r.id+' 详情');action.append(button);tr.append(a,b,text('td',r.technology||'未标注'),n,action);body.append(tr)}
  if(!list.length){const tr=text('tr',''),td=text('td','未找到匹配矩阵，请调整筛选条件。');td.colSpan=5;tr.append(td);body.append(tr)}
  el('summary').textContent=fmt(list.length)+' 份矩阵 · '+fmt(list.reduce((n,r)=>n+r.cells,0))+' 条观测';
  el('page').textContent=list.length?(page+1)+' / '+Math.ceil(list.length/size):'0 / 0';el('prev').disabled=page===0;el('next').disabled=(page+1)*size>=list.length;el('export').disabled=!list.length;
 }
 function filter(){const needle=el('search').value.trim().toLowerCase();list=all.filter(r=>(!el('species').value||speciesName(r.species)===el('species').value)&&(!el('source').value||r.collection===el('source').value)&&(!el('scope').value||r.added)&&(!needle||[r.id,r.sample,r.study,r.tissue,r.collection,r.technology,r.species,speciesName(r.species)].join(' ').toLowerCase().includes(needle)));page=0;render()}
 for(const id of ['species','source','scope'])el(id).onchange=filter;el('search').oninput=filter;el('reset').onclick=()=>{for(const id of ['species','source','scope','search'])el(id).value='';filter()};
 el('prev').onclick=()=>{page--;render()};el('next').onclick=()=>{page++;render()};el('export').onclick=()=>{const url=URL.createObjectURL(new Blob([csv(list,Object.keys(all[0]))],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='spatial-rna-filtered.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
 render();
}
init().catch(()=>{el('summary').textContent='索引载入失败，可下载完整 CSV 清单。'});
