"use strict";
const names = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split(" ");
const readings = "ほっかいどう あおもりけん いわてけん みやぎけん あきたけん やまがたけん ふくしまけん いばらきけん とちぎけん ぐんまけん さいたまけん ちばけん とうきょうと かながわけん にいがたけん とやまけん いしかわけん ふくいけん やまなしけん ながのけん ぎふけん しずおかけん あいちけん みえけん しがけん きょうとふ おおさかふ ひょうごけん ならけん わかやまけん とっとりけん しまねけん おかやまけん ひろしまけん やまぐちけん とくしまけん かがわけん えひめけん こうちけん ふくおかけん さがけん ながさきけん くまもとけん おおいたけん みやざきけん かごしまけん おきなわけん".split(" ");
const regions = ["北海道","東北","関東","中部","近畿","中国","四国","九州・沖縄"];
const ends = [1,7,14,23,30,35,39,47];
const ids = names.map((_,i)=>i+1);
const region = id=>ends.findIndex(end=>id<=end);
const members = r=>ids.filter(id=>region(id)===r);
const regionReadings=["ほっかいどう","とうほく","かんとう","ちゅうぶ","きんき","ちゅうごく","しこく","きゅうしゅう・おきなわ"];
const modeReadings={all:"ぜんこくせいは",review:"ふくしゅう",settings:"せってい"};
const modes={learn:"おぼえる",ten:"チャレンジ",all:"全国制覇",review:"復習",rank:"ランキング",settings:"設定"};
const keys={store:"kairi.prefectureQuest.v1"};
const fresh=()=>({version:1,seen:[],missed:[],scores:{ten:[],all:[]},sound:true});
function valid(s){
  const group=a=>Array.isArray(a)&&a.length<=47&&a.every(id=>ids.includes(id))&&new Set(a).size===a.length;
  return s?.version===1&&group(s.seen)&&group(s.missed)&&typeof s.sound==="boolean"&&["ten","all"].every(m=>Array.isArray(s.scores?.[m])&&s.scores[m].length<=50&&s.scores[m].every(e=>Number.isInteger(e.correct)&&e.correct>=0&&e.correct<=(m==="ten"?10:47)&&Number.isSafeInteger(e.ms)&&e.ms>=0));
}
let records=fresh(), storageError=false;
try{const s=JSON.parse(localStorage.getItem(keys.store));if(valid(s))records=s;}catch{storageError=true}
function save(){try{localStorage.setItem(keys.store,JSON.stringify(records));document.dispatchEvent(new Event("kairi-save"));}catch{storageError=true}}
function add(list,id){if(!list.includes(id))list.push(id)}
function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const $=s=>document.querySelector(s), body=$("#body"), home=$("#home"),panel=$("#panel");
const reading=(word,kana)=>kana?'<ruby>'+word+'<rt>'+kana+'</rt></ruby>':word;
const ruby=id=>'<ruby>'+names[id-1]+'<rt>'+readings[id-1]+'</rt></ruby>';
const clock=ms=>(ms/1000).toFixed(1)+"秒";
const compare=(a,b)=>b.correct-a.correct||Number(b.answerOnly===true)-Number(a.answerOnly===true)||a.ms-b.ms;
let round=null, active="", audio, timer, enlarged=true;
function button(text,fn,parent=body,kind="btn"){const b=document.createElement("button");b.type="button";b.className=kind;if(["次の問題へ","次の県へ","結果を見る"].includes(text))b.classList.add("nav-next");if(text==="タイトルへ")b.classList.add("nav-home");b.innerHTML=text;b.onclick=fn;parent.append(b);return b}
function menu(){
 clearInterval(timer);round=null;active="";panel.hidden=true;home.hidden=false;home.querySelector("button").focus({preventScroll:true});
}
function screen(mode,title,count=""){
 active=mode;panel.classList.remove("quiz-panel");panel.dataset.screen=mode;home.hidden=true;panel.hidden=false;$("#mode").innerHTML=reading(modes[mode],modeReadings[mode]);$("#count").textContent=count;body.innerHTML='<h1 tabindex="-1">'+title+'</h1>';panel.scrollTop=0;body.firstChild.focus({preventScroll:true});
}
const leaveDialog=document.createElement("dialog");
leaveDialog.className="leave-dialog";
leaveDialog.setAttribute("aria-labelledby","leave-title");
leaveDialog.setAttribute("aria-describedby","leave-description");
leaveDialog.innerHTML=companions("map")+
 '<h2 id="leave-title">タイトルにもどる？</h2>'+
 '<p id="leave-description">このチャレンジは ここでおわるよ。</p>'+
 '<div class="leave-actions"><button type="button" value="leave">タイトルへ</button>'+
 '<button type="button" value="stay" autofocus>つづける</button></div>';
document.body.append(leaveDialog);
let pausedRound=null, pausedAt=0;
$("#back").onclick=()=>{
 if(!round){menu();return}
 if(leaveDialog.open)return;
 pausedRound=round;
 pausedAt=performance.now();
 leaveDialog.dataset.screen=active;
 leaveDialog.showModal();
};
leaveDialog.querySelector('[value="stay"]').onclick=()=>leaveDialog.close();
leaveDialog.querySelector('[value="leave"]').onclick=()=>{leaveDialog.close();menu()};
leaveDialog.addEventListener("close",()=>{
 if(round&&round===pausedRound&&round.questionStarted!==null)round.questionStarted+=performance.now()-pausedAt;
 pausedRound=null;
});
function chime(ok){
 if(!records.sound)return;
 try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});(ok?[659,880,1047]:[349,294]).forEach((freq,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.075;o.frequency.value=freq;o.connect(g);g.connect(audio.destination);g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.001,t+.15);o.start(t);o.stop(t+.16)})}catch{}
}
function map(target,onPick,highlight,wrong=0,lockedRegion=null){
 const selectable=id=>lockedRegion===null||region(id)===lockedRegion;
 const box=document.createElement("div");box.className="map";box.append($("#atlas").content.cloneNode(true));body.append(box);
 const svg=box.firstElementChild, areas=[...svg.querySelectorAll(".prefecture")];
 // Resolve the actual touch coordinates before mobile browsers adjust small targets.
 if(onPick){
  let start=null;
  svg.addEventListener("pointerdown",e=>{if(e.pointerType==="touch")start=[e.clientX,e.clientY]});
  svg.addEventListener("pointerup",e=>{
   if(e.pointerType!=="touch"||!start)return;
   const moved=Math.hypot(e.clientX-start[0],e.clientY-start[1]);start=null;
   if(moved>10)return;
   const area=document.elementFromPoint(e.clientX,e.clientY)?.closest(".prefecture");
   if(area&&svg.contains(area)&&selectable(Number(area.dataset.code)))onPick(Number(area.dataset.code));
  });
 }
 const base=svg.getScreenCTM().inverse();
 const points=[], answerMarkers=[];
 function markAnswer(id,isWrong){
  const area=areas.find(g=>Number(g.dataset.code)===id);
  const shapes=[...area.querySelectorAll("path,polygon")];
  const shape=shapes.reduce((best,node)=>{
   const a=best.getBBox(),b=node.getBBox();
   return b.width*b.height>a.width*a.height?node:best;
  });
  const bounds=shape.getBBox(),matrix=svg.getScreenCTM().inverse().multiply(shape.getScreenCTM());
  const point=new DOMPoint(bounds.x+bounds.width/2,bounds.y+bounds.height/2).matrixTransform(matrix);
  const marker=document.createElementNS(svg.namespaceURI,"g");
  marker.setAttribute("class","map-answer-mark"+(isWrong?" is-wrong":""));
  marker.setAttribute("aria-hidden","true");
  marker.innerHTML='<circle r="9"></circle><path d="'+(isWrong?'M-3.5 -3.5 3.5 3.5 M3.5 -3.5 -3.5 3.5':'M-4 0 -1 3 4 -3')+'"></path>';
  svg.append(marker);
  answerMarkers.push({marker,point});
 }
 function positionMarkers(){
  if(!answerMarkers.length)return;
  const view=svg.viewBox.baseVal;
  const scale=Math.max(view.width,view.height)/295;
  for(const {marker,point} of answerMarkers){
   marker.setAttribute("transform",`translate(${point.x} ${point.y}) scale(${scale})`);
  }
 }
 svg.showAnswerMarks=(correct,incorrect)=>{
  markAnswer(correct,false);
  if(incorrect)markAnswer(incorrect,true);
  positionMarkers();
 };
 for(const g of areas){
  const id=Number(g.dataset.code);
  g.classList.toggle("target",id===highlight);g.classList.toggle("wrong",id===wrong);
  g.classList.toggle("outside-region",!selectable(id));
  if(onPick&&selectable(id)){g.setAttribute("role","button");g.setAttribute("tabindex","0");g.setAttribute("aria-label",names[id-1]);g.onclick=()=>onPick(id);g.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onPick(id)}}}
  if(region(id)===region(target)){
   const shapes=[...g.querySelectorAll("polygon,path")];const shape=shapes.sort((a,b)=>{const x=a.getBBox(),y=b.getBBox();return y.width*y.height-x.width*x.height})[0];
   const b=shape.getBBox(),t=base.multiply(shape.getScreenCTM());points.push(new DOMPoint(b.x,b.y).matrixTransform(t),new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(t));
  }
 }
 // Okinawa is drawn in an inset. Focus that inset separately from mainland Kyushu.
 function fit(){
  if(!enlarged){svg.setAttribute("viewBox","0 0 1000 1000");return}
  let pts=points;
  if(region(target)===7){
   const group=areas.find(g=>+g.dataset.code===target);
   const shapes=target===47?[group]:areas.filter(g=>+g.dataset.code>=40&&+g.dataset.code<=46).map(g=>[...g.querySelectorAll("polygon,path")].sort((a,b)=>{const x=a.getBBox(),y=b.getBBox();return y.width*y.height-x.width*x.height})[0]);
   svg.setAttribute("viewBox","0 0 1000 1000");
   pts=shapes.flatMap(s=>{const b=s.getBBox(),m=svg.getScreenCTM().inverse().multiply(s.getScreenCTM());return [new DOMPoint(b.x,b.y).matrixTransform(m),new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(m)]});
  }
  const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  svg.setAttribute("viewBox",[x-w*.14-4,y-h*.14-4,w*1.28+8,h*1.28+8].join(" "));
 }
 fit();
 const tools=document.createElement("div");tools.className="map-tools";body.append(tools);const label=document.createElement("strong");label.className="tag";tools.append(label);
 const zoom=button("",()=>{enlarged=!enlarged;fit();positionMarkers();update()},tools);function update(){label.innerHTML=enlarged?reading(regions[region(target)],regionReadings[region(target)])+"の地図":"全国の地図";zoom.textContent=enlarged?"全国を見る":"地方を大きく見る"}update();
 return svg;
}
function companions(pose){
 return '<span aria-hidden="true" class="companions companions-'+pose+'"></span>';
}
function showAnswerBurst(mapBox,correct){
 const burst=document.createElement("div");
 burst.className="answer-burst "+(correct?"answer-burst-correct":"answer-burst-wrong");
 burst.setAttribute("aria-hidden","true");
 burst.innerHTML='<div class="burst-art"><span class="burst-mark"></span><span class="burst-characters"></span></div>';
 mapBox.append(burst);
 window.setTimeout(()=>burst.remove(),1300);
}
function learnMenu(){
 screen("learn","どの地方を おぼえる？");
 body.firstElementChild.classList.add("with-companions");
 body.firstElementChild.insertAdjacentHTML("beforeend",companions("guide"));
 const grid=document.createElement("div");grid.className="region-grid";body.append(grid);
 regions.forEach((name,r)=>{
  const group=members(r);
  const unit=["道","県","都県","県","府県","県","県","県"][r];
  const card=button('<span class="region-name">'+reading(name,regionReadings[r])+'</span> <span class="region-size">'+group.length+unit+'</span>',()=>{enlarged=true;learn(group[0])},grid,"btn region-card");
  card.dataset.region=r;
  const svg=$("#atlas").content.firstElementChild.cloneNode(true);
  svg.setAttribute("aria-hidden","true");
  const outline=document.createElementNS(svg.namespaceURI,"g");
  for(const pref of svg.querySelectorAll(".prefecture"))if(group.includes(Number(pref.dataset.code)))outline.append(pref);
  svg.replaceChildren(outline);
  card.prepend(svg);
  for(const pref of outline.children){
   const paths=[...pref.querySelectorAll("path")];
   const size=path=>{const box=path.getBBox();return box.width*box.height};
   const largest=paths.reduce((a,b)=>size(a)>=size(b)?a:b);
   pref.replaceChildren(largest);
  }
  const okinawa=outline.querySelector('[data-code="47"]');
  if(okinawa){
   const box=okinawa.getBBox();
   okinawa.setAttribute("transform",`translate(${52-box.x} ${943-box.y})`);
  }
  const bounds=outline.getBBox();
  svg.setAttribute("viewBox",[bounds.x-14,bounds.y-14,bounds.width+28,bounds.height+28].join(" "));
 });
}
function learn(id){
 add(records.seen,id);save();screen("learn",ruby(id),regions[region(id)]);
 body.firstElementChild.classList.add("with-companions");
 body.firstElementChild.insertAdjacentHTML("beforeend",companions("map"));
 map(id,learn,id,0,region(id));const row=document.createElement("div");row.className="compact";body.append(row);
 const group=members(region(id)),i=group.indexOf(id);
 if(i===group.length-1){
  button("地方えらびへ",learnMenu,body,"btn primary");
  row.remove();
 }else{
  button("地方をえらぶ",learnMenu,row);
  button("次の県へ",()=>learn(group[i+1]),row,"btn primary");
 }
}
function begin(mode,reviewIds=records.missed){
 const order=shuffle(mode==="review"?reviewIds:ids).slice(0,mode==="ten"?10:47);
 if(!order.length){screen(mode,"おさらいは ばっちり！");body.insertAdjacentHTML("beforeend","<p>まちがえた都道府県が、ここに集まるよ。</p>");button("10問にチャレンジ",()=>begin("ten"));return}
 round={mode,order,index:0,correct:0,missed:[],elapsed:0,questionStarted:null,answered:false,tapFirst:Math.random()<.5};enlarged=true;question();
 clearInterval(timer);
 timer=setInterval(()=>{if(round&&!pausedRound&&round.questionStarted!==null)showQuizTime(round,round.elapsed+performance.now()-round.questionStarted)},200);
}
function showQuizTime(r,ms){
 $("#count").textContent=(r.index+1)+" / "+r.order.length+"　"+clock(ms);
}
function question(){
 const r=round,id=r.order[r.index],tap=(r.index%2===0)===r.tapFirst;r.answered=false;
 screen(r.mode,tap?ruby(id)+"は どこ？":"色がついたのは どこ？",(r.index+1)+" / "+r.order.length);
 body.firstElementChild.classList.add("with-companions");
 body.firstElementChild.insertAdjacentHTML("beforeend",companions("guide"));
 panel.classList.add("quiz-panel");
 const svg=map(id,tap?answer:null,tap?0:id);
 const choices=document.createElement("div");
 choices.className="buttons quiz-controls";
 body.append(choices);
 if(!tap){
 const near=shuffle(members(region(id)).filter(n=>n!==id));const others=[...near,...shuffle(ids.filter(n=>region(n)!==region(id)))].slice(0,2);
 shuffle([id,...others]).forEach(n=>button(ruby(n),()=>answer(n),choices,"btn answer"));
 }else choices.innerHTML='<p class="tag">地図の上で 場所をタップしよう。</p>';
 r.questionStarted=performance.now();
 showQuizTime(r,r.elapsed);
 function answer(n){
 if(r!==round||r.answered||pausedRound===r)return;
 r.elapsed+=performance.now()-r.questionStarted;
 r.questionStarted=null;
 r.answered=true;
 showQuizTime(r,r.elapsed);
 if(r.index===r.order.length-1){clearInterval(timer);r.ms=Math.round(r.elapsed)}
 const ok=n===id;chime(ok);
 if(ok){r.correct++;if(r.mode==="review")records.missed=records.missed.filter(x=>x!==id)}else{add(r.missed,id);add(records.missed,id)}
 save();svg.querySelector('[data-code="'+id+'"]')?.classList.add("target");if(!ok)svg.querySelector('[data-code="'+n+'"]')?.classList.add("wrong");
 body.firstElementChild.querySelector('.companions').className='companions companions-'+(ok?'cheer':'map');
 svg.showAnswerMarks(id,ok?0:n);
 svg.parentElement.classList.add("has-answer");
 showAnswerBurst(svg.parentElement,ok);
 const keyboardAnswer=document.activeElement?.matches(":focus-visible");
 choices.style.minBlockSize=getComputedStyle(choices).blockSize;
 choices.classList.add("has-result");
 choices.innerHTML='<div role="status" class="feedback '+(ok?"good":"bad")+'"><div class="feedback-line"><strong>○ せいかい</strong>'+ruby(id)+'</div>'+
  (ok?"":'<div class="feedback-line"><strong>× えらんだ答え</strong>'+ruby(n)+'</div>')+'</div>';
 const next=button(r.index+1===r.order.length?"結果を見る":"次の問題へ",()=>{if(++r.index===r.order.length)finish(r);else question()},choices,"btn primary");
 if(keyboardAnswer)next.focus({preventScroll:true});
 }
}
function finish(r){
 clearInterval(timer);round=null;let best=false;
 if(r.mode!=="review"){const line={correct:r.correct,ms:r.ms,answerOnly:true},history=records.scores[r.mode];const previous=history.find(entry=>entry.answerOnly===true);best=!previous||compare(line,previous)<0;history.push(line);history.sort(compare);history.splice(50);save()}
 screen(r.mode,best?"じこベスト！":r.mode==="all"?"日本一周！":"ゴール！");
 body.firstElementChild.classList.add("with-companions","companions-finish");
 body.firstElementChild.insertAdjacentHTML("beforeend",companions(r.mode==="all"?"finish":"cheer"));
 body.insertAdjacentHTML("beforeend",'<dl class="result-stats"><div><dt>せいかいした数</dt><dd class="stat">'+r.correct+' / '+r.order.length+'</dd></div><div><dt>タイム</dt><dd>'+clock(r.ms)+'</dd></div></dl>');
 if(storageError)body.insertAdjacentHTML("beforeend",'<p class="warn">このブラウザには きろくを残せません。せっていで、ファイルに残せます。</p>');
 if(r.missed.length){
  body.insertAdjacentHTML("beforeend",'<h2>今回まちがえた都道府県</h2><p class="result-missed">'+r.missed.map(ruby).join("・")+'</p>');
 }
 const actions=document.createElement("div");actions.className="result-actions";body.append(actions);
 if(r.missed.length)button("今回のまちがいを もう一度",()=>begin("review",r.missed),actions,"btn primary");
 button("もう一度あそぶ",()=>begin(r.mode,r.order),actions,r.missed.length?"btn":"btn primary");
 button("タイトルへ",menu,actions);
 if(r.mode!=="review")window.offerRanking(r);
}
function rankings(mode="ten"){
 screen("rank","今月のランキング");
 const row=document.createElement("div");
 row.className="compact ranking-modes";
 body.append(row);
 for(const m of ["ten","all"]){
  const tab=button("<span>"+reading(modes[m],modeReadings[m])+"</span>",()=>rankings(m),row,m===mode?"btn primary":"btn");
  tab.setAttribute("aria-pressed",String(m===mode));
 }
 const history=records.scores[mode];
 const best=history.find(e=>e.answerOnly===true)??history[0];
 const summary=document.createElement("section");
 summary.className="personal-best";
 summary.innerHTML='<h2>じぶんのベスト</h2><p>'+(best?'<strong>'+best.correct+'問正解　'+clock(best.ms)+'</strong>'+(best.answerOnly===true?"":"（旧タイム）"):"まだ きろくがありません")+'</p>';
 body.append(summary);
 const board=document.createElement("section");
 board.className="rank-standings";
 board.innerHTML="<h2>みんなの順位</h2><div></div>";
 body.append(board);
 const standings=board.lastElementChild;
 void window.monthlyBoard(mode,standings);
}
function settings(){
 screen("settings","音と きろく");button("セーブ・復元コード",()=>window.openCloudSave());button("ゲームの音　"+(records.sound?"オン":"オフ"),()=>{records.sound=!records.sound;save();chime(true);settings()});
 const nickname=button('<span>ランキングの なまえ</span><strong></strong><small></small>',()=>window.editRankingName(updateNickname),body,"btn ranking-name-setting");
 function updateNickname(){
  const name=window.getRankingName();
  nickname.querySelector("strong").textContent=name||"未設定";
  nickname.querySelector("small").textContent=name?"自動登録オン · かえる":"自動登録オフ · なまえを きめる";
 }
 updateNickname();
 body.insertAdjacentHTML("beforeend","<p>このブラウザに記録を保存します。機種変更の前に、きろくを ファイルに残してね。</p>");
 button("きろくを ファイルに残す",()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(records)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="kairi-prefecture-quest.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 const picker=document.createElement("input");
 picker.type="file";picker.accept=".json,application/json";picker.hidden=true;
 body.append(picker);
 button("ファイルから きろくを もどす",()=>{picker.value="";picker.click()});
 body.insertAdjacentHTML("beforeend",'<p role="status" id="restore"></p><a href="about.html">ゲーム紹介・地図の出典</a>');
 picker.onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw Error();const data=JSON.parse(await file.text());if(!valid(data))throw Error();if(!confirm("このファイルの きろくに 入れかえる？"))return;records=data;Object.values(records.scores).forEach(a=>a.sort(compare));save();$("#restore").textContent=storageError?"読みこんだよ。このブラウザには きろくを残せません。":"きろくを もどしました。"}catch{$("#restore").textContent="都道府県クエストの記録ファイルを選んでね。"}};
}
home.querySelectorAll("button").forEach(b=>b.onclick=()=>{const m=b.dataset.mode;if(m==="learn")learnMenu();else if(m==="rank")rankings();else if(m==="settings")settings();else begin(m)});

function fitGamePanel(){
 const app=document.getElementById("app");
 const viewport=window.visualViewport;
 const available=viewport?.scale===1?Math.min(app.clientHeight,viewport.height):app.clientHeight;
 const portraitCanvas=window.matchMedia("(pointer:coarse) and (orientation:landscape) and (max-height:600px)").matches;
 const mobile=portraitCanvas||window.matchMedia("(max-width:600px)").matches;
 const scale=Math.min(1,available/(mobile?650:740));
 if(!scale)return;
 app.classList.toggle("fit-portrait",portraitCanvas);
 app.style.setProperty("--panel-scale",scale);
 app.style.setProperty("--panel-width",(portraitCanvas?390:app.clientWidth/scale)+"px");
 app.style.setProperty("--panel-height",available/scale+"px");
}
fitGamePanel();
window.addEventListener("resize",fitGamePanel);
window.addEventListener("pageshow",fitGamePanel);
window.visualViewport?.addEventListener("resize",fitGamePanel);
