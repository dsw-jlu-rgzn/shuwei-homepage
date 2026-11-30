const rows=Array.from(document.querySelectorAll('#paperlist tr'));
const search=document.querySelector('#findpaper');
const more=document.querySelector('#more');
const status=document.querySelector('#matches');
let limit=20;
function render(){
  const query=search.value.trim().toLowerCase();
  const matches=rows.filter(row=>row.textContent.toLowerCase().includes(query));
  const visible=new Set(matches.slice(0,limit));
  for(const row of rows) row.hidden=!visible.has(row);
  status.textContent='匹配 '+matches.length+' 篇，已显示 '+visible.size+' 篇';
  more.hidden=visible.size>=matches.length;
}
search.addEventListener('input',()=>{limit=20;render();});
more.addEventListener('click',()=>{limit+=30;render();});
render();
