
let DATA=null,CUR={week:'',ind:''};
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n>=10000?(n/10000).toFixed(1)+'w':String(n||0);
function b64ToBytes(b64){const bin=atob(b64),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a;}
async function deriveKey(p,s,it){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),{name:'PBKDF2'},false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:it,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['decrypt']);}
async function unlock(password){
  const p=await fetch('data.enc').then(r=>{if(!r.ok)throw new Error('data.enc 加载失败');return r.json()});
  const k=await deriveKey(password,b64ToBytes(p.salt),p.iter);
  const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64ToBytes(p.iv)},k,b64ToBytes(p.ct));
  DATA=JSON.parse(new TextDecoder().decode(buf));sessionStorage.setItem('atlas_pwd',password);
  $('#lock-screen').classList.add('hidden');init();
}
function curItems(){return DATA.items.filter(x=>x.week===CUR.week&&x.industry===CUR.ind);}
function bars(el,rows,color){const max=Math.max(...rows.map(r=>r.v),1);
  el.innerHTML=rows.length?rows.map(r=>`<div class="bar-row"><div class="name" title="${esc(r.k)}">${esc(r.k)}</div><div class="bar-track"><div class="bar-fill" data-w="${(r.v/max*100).toFixed(1)}" style="${color?'background:'+color:''}"></div></div><div class="num">${r.v}</div></div>`).join(''):'<div class="empty">暂无数据</div>';
  requestAnimationFrame(()=>el.querySelectorAll('.bar-fill').forEach(b=>b.style.width=b.dataset.w+'%'));}
function countDim(arr,k){const g={};arr.forEach(x=>{(x[k]||[]).forEach(v=>{g[v]=(g[v]||0)+1})});return Object.entries(g).map(([k,v])=>({k,v})).sort((a,b)=>b.v-a.v).slice(0,8);}
function init(){
  const m=DATA.meta;
  $('#s-week').innerHTML=m.weeks.map(w=>`<option value="${w}">${w}</option>`).join('');
  $('#s-ind').innerHTML=m.industries.map((c,i)=>`<span class="chip ${i===0?'active':''}" data-ind="${c}">${c}</span>`).join(' ');
  CUR.week=m.weeks[m.weeks.length-1];CUR.ind=m.industries[0];$('#s-week').value=CUR.week;
  $('#s-week').onchange=e=>{CUR.week=e.target.value;applyFilter();};
  $('#s-ind').querySelectorAll('.chip').forEach(c=>c.onclick=()=>{
    CUR.ind=c.dataset.ind;$('#s-ind').querySelectorAll('.chip').forEach(x=>x.classList.toggle('active',x===c));applyFilter();});
  [['#f-person','person'],['#f-scene','scene'],['#f-sell','sell']].forEach(([sel,k])=>{
    $(sel).innerHTML='<option value="">'+$(sel).textContent+'</option>'+DATA.dimensions[k].map(v=>`<option value="${v}">${v}</option>`).join('');});
  ['#q','#f-person','#f-scene','#f-sell','#f-deep','#f-sort'].forEach(s=>$(s).addEventListener('input',applyFilter));
  $('#reset').onclick=()=>{['#q','#f-person','#f-scene','#f-sell','#f-deep'].forEach(s=>$(s).value='');$('#f-sort').value='rank';applyFilter();};
  $('#footer').innerHTML=`数据来源：${esc(m.source)}；前 ${m.clip_sec}s 1fps 抽帧（ffmpeg）+ RapidOCR + faster-whisper，提示词基于开头 ${m.hook_sec}s。<br>
    ${esc(m.rank_note)}。「AI创作」口径含官方播放页声明与「疑似使用 AI 生成技术」，样本含热点新闻素材挂车类；飞瓜与抖音公开数据仅供参考。`;
  applyFilter();
}
function renderScope(){
  const m=DATA.meta,arr=curItems(),deep=arr.filter(x=>x.deep).length;
  $('#site-sub').textContent=`${m.source} · 覆盖 ${m.weeks.length} 周 / ${m.industries.length} 个品类 · 当前 ${CUR.week} × ${CUR.ind}`;
  $('#site-tag').textContent=`◈ ${m.clips} 条素材 / ${m.deep} 条深度解析 / 每类每周 200 条 / 点击素材即得 AI 提示词`;
  $('#scope-note').textContent=arr.length?`本范围 ${arr.length} 条，其中 ${deep} 条有前 30s 逐帧证据`:'本范围暂无数据';
  $('#kpis').innerHTML=[
    [arr.length,'当前范围素材','周 × 品类'],
    [deep,'深度解析素材',`前 ${m.clip_sec}s OCR + ASR`],
    [m.weeks.length,'数据周','每周一自动更新'],
    [m.industries.length,'覆盖品类','眼镜 / 时尚饰品 / 珠宝文玩'],
    [arr.filter(x=>x.prompt).length,'可用 AI 提示词',`基于开头 ${m.hook_sec}s`]
  ].map(k=>`<div class="kpi"><div class="v">${k[0]}</div><div class="l">${k[1]}</div><div class="s">${k[2]}</div></div>`).join('');
}
function renderInsight(){
  const I=DATA.insights[CUR.week+'|'+CUR.ind]||{};
  if(!I.headline){$('#insight').innerHTML='<div class="ln">本范围暂无分析结论</div>';return;}
  const dims=I.dims||{},card=(t,d)=>`<div class="dim-card"><h4>${t}</h4>${(d||[]).slice(0,6).map(r=>`<div class="dim-row"><span class="k" title="${esc(r.title)}">${esc(r.k)}</span><span class="v">${r.count} 条 · TOP20 ${r.top20}</span></div>`).join('')||'<div class="dim-row">暂无命中</div>'}</div>`;
  $('#insight').innerHTML=`
    <div class="badge-top">${CUR.week} · ${CUR.ind} · 销量榜归因</div>
    <h3>${esc(I.headline)}</h3>
    <div class="ln">${I.lines.map(l=>'<div>'+esc(l)+'</div>').join('')}</div>
    <div class="ln" style="margin-top:10px;color:var(--dim)">口径：${esc(DATA.meta.rank_note)}；本周该品类 ${I.count} 条素材、${I.deep_count} 条有逐秒证据。</div>
    <div class="dim-grid">${card('人物 · 谁跑得好',dims.person)}${card('场地 · 哪儿跑得好',dims.scene)}${card('卖点 · 什么跑得好',dims.sell)}</div>
    <div class="ln" style="margin-top:18px"><b>本周 TOP 10 素材（点击查看并复制 AI 提示词）</b></div>
    <div class="best-list">${(I.top||[]).map(x=>`<div class="best-row" data-id="${x.id}"><span class="rk">#${x.rank}</span><span class="tt">${esc(x.title)}</span><span class="tg">${esc(x.hook)}${x.deep?' · 已解析':''}</span></div>`).join('')}</div>`;
  $('#insight').querySelectorAll('.best-row').forEach(r=>r.onclick=()=>openDetail(r.dataset.id));
  bars($('#chart-person'),countDim(curItems(),'person'));
  bars($('#chart-scene'),countDim(curItems(),'scene'),'linear-gradient(90deg,#3FC8C0,#6C8CFF)');
  bars($('#chart-sell'),countDim(curItems(),'sell'),'linear-gradient(90deg,#E2C35A,#E86AB0)');
}
function applyFilter(){
  if(!DATA)return;renderScope();renderInsight();
  const q=$('#q').value.trim().toLowerCase(),fp=$('#f-person').value,fs=$('#f-scene').value,fe=$('#f-sell').value,
        fd=$('#f-deep').value,sort=$('#f-sort').value;
  let list=curItems().filter(x=>{
    if(fp&&!x.person.includes(fp))return false;if(fs&&!x.scene.includes(fs))return false;
    if(fe&&!x.sell.includes(fe))return false;if(fd&&!x.deep)return false;
    if(!q)return true;
    return [x.title,x.raw_title,x.desc,x.author,x.id,x.hook_type,x.person.join(' '),x.scene.join(' '),
      x.sell.join(' '),(x.plot||''),x.ocr.map(o=>o[1]).join(' '),x.asr.map(a=>a.text).join(' ')].join(' ').toLowerCase().includes(q);
  });
  const key=sort==='duration'?'duration':['like','fav','share'].includes(sort)?sort:null;
  if(key)list.sort((a,b)=>sort==='duration'?b.duration-a.duration:b.stats[key]-a.stats[key]);else list.sort((a,b)=>a.rank-b.rank);
  $('#count').textContent=`显示 ${list.length} / ${curItems().length} 条`;
  $('#empty').classList.toggle('hidden',list.length>0);
  $('#grid').innerHTML=list.slice(0,300).map(x=>`<div class="card" data-id="${x.id}">
    <img class="thumb" src="${esc(x.sheet)}" loading="lazy" onerror="this.style.opacity=.12">
    <div class="body"><div class="rk">#${x.rank} · ${CUR.ind} · ${x.duration||'—'}s · ${esc(x.author||'—')}</div>
    <h3>${esc(x.title)}</h3>
    <div class="badges"><span class="badge hl">${esc(x.hook_type)}</span>${x.plot?`<span class="badge">${esc(x.plot)}</span>`:''}${x.person.slice(0,1).map(v=>`<span class="badge">${esc(v)}</span>`).join('')}${x.scene.slice(0,1).map(v=>`<span class="badge">${esc(v)}</span>`).join('')}${x.sell.slice(0,1).map(v=>`<span class="badge">${esc(v)}</span>`).join('')}${x.deep?'<span class="badge">前30s已解析</span>':''}</div>
    <div class="metrics"><span>赞 <b>${fmt(x.stats.like)}</b></span><span>藏 <b>${fmt(x.stats.fav)}</b></span><span>享 <b>${fmt(x.stats.share)}</b></span></div>
    <div class="prompt-hint">▸ 点击拿 AI 生成提示词（开头 15s）</div></div></div>`).join('');
  $('#grid').querySelectorAll('.card').forEach(c=>c.onclick=()=>openDetail(c.dataset.id));
  if(list.length>300)$('#count').textContent+=`（卡片仅渲染前 300 条，可用筛选缩小范围）`;
}
function openDetail(id){
  const x=DATA.items.find(i=>i.id===id);if(!x)return;
  $('#dr-eye').textContent=`#${x.rank} · ${x.week} · ${x.industry} · ${x.hook_type}`;
  $('#dr-title').textContent=x.title;
  $('#dr-sub').textContent=`${esc(x.author||'—')} ｜ ${x.duration||'—'}s ｜ ${x.deep?'前 30s 逐帧解析':'榜单信息'}`;
  $('#dr-body').innerHTML=`
    ${x.sheet?`<img src="${esc(x.sheet)}" onerror="this.style.display='none'">`:''}
    <div class="kv">
      <div><div class="l">销量榜排名</div><div class="v">#${x.rank}</div></div>
      <div><div class="l">点赞</div><div class="v">${fmt(x.stats.like)}</div></div>
      <div><div class="l">收藏</div><div class="v">${fmt(x.stats.fav)}</div></div>
      <div><div class="l">分享</div><div class="v">${fmt(x.stats.share)}</div></div>
    </div>
    <div class="tabs">
      <button class="tab active" data-t="prompt">AI 生成提示词</button>
      <button class="tab" data-t="ocr">画面文字 ${x.ocr.length}</button>
      <button class="tab" data-t="asr">口播 ${x.asr.length}</button>
      <button class="tab" data-t="seg">脚本结构</button>
      <button class="tab" data-t="meta">素材信息</button>
    </div>
    <div id="dr-content"></div>
    <button class="btn" id="copy-prompt">复制提示词</button>
    <a class="btn ghost" href="${esc(x.link)}" target="_blank" rel="noopener">打开抖音素材 ↗</a>`;
  const show=t=>{
    $('#dr-body').querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.t===t));
    const c=$('#dr-content');
    if(t==='prompt')c.innerHTML=`<pre class="prompt" id="prompt-text">${esc(x.prompt)}</pre>`;
    else if(t==='ocr'||t==='asr'){
      const rows=t==='ocr'?x.ocr.map(o=>[o[0]+'s',o[1]]):x.asr.map(a=>[a.start+'s',a.text]);
      c.innerHTML=`<div class="scrollbox">${rows.length?rows.map(r=>`<div class="line"><div class="ts">${esc(r[0])}</div><div class="tx">${esc(r[1])}</div></div>`).join(''):'<div class="empty">无识别内容（该素材尚未完成前 30s 抽帧/口播识别）</div>'}</div>`;
    } else if(t==='seg')c.innerHTML=x.segments.map(s=>`<div class="seg"><span class="sn">${esc(s.name)}</span><span class="sr">${s.start}-${s.end}s</span><div class="st">${esc(s.text)}</div></div>`).join('');
    else c.innerHTML=`<div class="seg"><div class="st">榜单原始标题：${esc(x.raw_title)}</div></div>
      <div class="seg"><div class="st">开头画面：${esc(x.visual||'未目视核实，见画面文字与口播')}</div></div>
      <div class="seg"><div class="st">判定口径：第一个场景 0-${x.scene_end||15}s 用于判断人物/场地/卖点/剧情；分析、截屏与提示词覆盖完整开头 15s。</div></div>
      <div class="seg"><div class="st">剧情套路：${esc(x.plot||'未归纳到明确剧情')} ｜ 画面依据：${esc(x.visual_src||'未核实')}</div></div>
      <div class="seg"><div class="st">人物：${esc(x.person.join('、')||'未识别')} ｜ 场地：${esc(x.scene.join('、')||'未识别')}</div></div>
      <div class="seg"><div class="st">卖点：${esc(x.sell.join('、')||'未识别')} ｜ 品类词：${esc(x.cat.join('、')||'—')}</div></div>
      ${x.visual_note?`<div class="seg"><div class="st">判定说明：${esc(x.visual_note)}</div></div>`:''}`;
    $('#copy-prompt').style.display=t==='prompt'?'inline-block':'none';
  };
  show('prompt');
  $('#dr-body').querySelectorAll('.tab').forEach(b=>b.onclick=()=>show(b.dataset.t));
  $('#copy-prompt').onclick=async()=>{
    try{await navigator.clipboard.writeText(x.prompt);$('#copy-prompt').textContent='✓ 已复制';setTimeout(()=>$('#copy-prompt').textContent='复制提示词',1600);}
    catch(e){const ta=document.createElement('textarea');ta.value=x.prompt;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();$('#copy-prompt').textContent='✓ 已复制';setTimeout(()=>$('#copy-prompt').textContent='复制提示词',1600);}
  };
  $('#drawer').classList.add('on');$('#overlay').classList.add('on');
}
function closeDrawer(){$('#drawer').classList.remove('on');$('#overlay').classList.remove('on');}
$('#dr-close').onclick=closeDrawer;$('#overlay').onclick=closeDrawer;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()});
(async function(){const c=sessionStorage.getItem('atlas_pwd');if(c){try{await unlock(c);return}catch(e){sessionStorage.removeItem('atlas_pwd')}}})();
$('#lock-btn').onclick=async()=>{const p=$('#lock-input').value.trim(),e=$('#lock-err'),b=$('#lock-btn');
  if(!p){e.textContent='请输入口令';return}e.textContent='';b.disabled=true;b.textContent='解锁中…';
  try{await unlock(p)}catch(err){e.textContent='口令错误或数据加载失败';b.disabled=false;b.textContent='解锁查看'}};
$('#lock-input').addEventListener('keydown',e=>{if(e.key==='Enter')$('#lock-btn').click()});
