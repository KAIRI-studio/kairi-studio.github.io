"use strict";
(()=>{
 let connection;
 const month=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit"}).format(new Date());
 function connect(){
  connection??=Promise.all(["app","auth","firestore"].map(m=>import("https://www.gstatic.com/firebasejs/12.18.0/firebase-"+m+".js"))).then(async([apps,auths,db])=>{
   const app=apps.initializeApp({projectId:"castor-kanji-quest-8def2",apiKey:"AIzaSyC_pFjqjfzpxexW9t4swhaNJoXZOlDeDbc",appId:"1:314149178071:web:17ff623bf02b5f59babe92"},"prefecture-ranking");
   const auth=auths.getAuth(app);await auth.authStateReady();if(!auth.currentUser)await auths.signInAnonymously(auth);
   return {db,store:db.getFirestore(app),uid:auth.currentUser.uid};
  }).catch(e=>{connection=null;throw e});return connection;
 }
 const nameKey="kairi.prefectureQuest.rankingName";
 let playerName="";
 try{playerName=localStorage.getItem(nameKey)||""}catch{}
 const nameDialog=document.createElement("dialog");
 nameDialog.className="ranking-name-dialog";
 nameDialog.setAttribute("aria-labelledby","ranking-name-heading");
 nameDialog.innerHTML='<form><h2 id="ranking-name-heading">ランキングの なまえ</h2>'+
  '<p id="ranking-name-help">なまえを きめると、記録が月間ランキングに自動で登録され、なまえと成績がみんなに見えるよ。本名や学校名は入れないでね。</p>'+
  '<label>ニックネーム（8文字まで）<input type="text" autocomplete="off" aria-describedby="ranking-name-help" autofocus></label>'+
  '<p>空欄にして保存すると、自動登録を止められます。</p><p role="status"></p>'+
  '<button type="submit" data-save>保存する</button><button type="button" data-cancel>キャンセル</button></form>';
 document.body.append(nameDialog);
 const nameForm=nameDialog.querySelector("form");
 const nameInput=nameForm.querySelector("input");
 const nameStatus=nameForm.querySelector('[role="status"]');
 let onNameSaved=null;
 nameForm.querySelector("[data-cancel]").onclick=()=>nameDialog.close();
 function editName(onSaved=null){
  onNameSaved=onSaved;
  nameInput.value=playerName;
  nameStatus.textContent="";
  nameDialog.showModal();
 }
 window.getRankingName=()=>playerName;
 window.editRankingName=editName;
 function saveName(){
  const name=nameInput.value.trim();
  if(Array.from(name).length>8){nameStatus.textContent="ニックネームは8文字までです。";return}
  try{localStorage.setItem(nameKey,name)}catch{
   nameStatus.textContent="このブラウザに なまえを 保存できませんでした。";
   return;
  }
  playerName=name;
  const callback=onNameSaved;
  onNameSaved=null;
  nameDialog.close();
  if(callback)callback(name);
 }
 nameForm.querySelector("[data-save]").onclick=event=>{event.preventDefault();saveName()};
 nameForm.onsubmit=event=>{event.preventDefault();saveName()};
 window.offerRanking=r=>{
  const period=month();
  const box=document.createElement("section");
  const status=document.createElement("p");
  status.setAttribute("role","status");
  box.append(status);
  body.append(box);
  const nameButton=button("なまえを きめる",()=>editName(name=>{
   if(name)void send(name);else askForName();
  }),box);
  const retry=button("ランキングに もう一度送る",()=>void send(playerName),box);
  retry.hidden=true;
  function askForName(){
   status.textContent="なまえを きめると、月間ランキングに 自動でのるよ。";
   nameButton.hidden=false;
   retry.hidden=true;
  }
  async function send(name){
   if(!name){askForName();return}
   nameButton.hidden=true;
   retry.hidden=true;
   status.textContent="ランキングに 自動で送っています…";
   try{
    const {db,store,uid}=await connect(),ref=db.doc(store,"prefectureBoards",period+"-"+r.mode,"entries",uid);
    const value=r.correct*1000000000-r.ms;
    const improved=await db.runTransaction(store,async tx=>{
     const prev=await tx.get(ref);
     if(prev.exists()&&prev.data().value>=value)return false;
     tx.set(ref,{name,correct:r.correct,ms:r.ms,value,updatedAt:db.serverTimestamp()});
     return true;
    });
    status.textContent=improved?"月間ランキングに 登録しました。":"今月の自己ベストを 登録ずみです。";
   }catch{
    status.textContent="月間ランキングに 接続できませんでした。";
    retry.hidden=false;
   }
  }
  if(playerName)void send(playerName);else askForName();
 };
 window.monthlyBoard=async (mode,standings)=>{
  standings.replaceChildren();
  const status=document.createElement("p");
  status.setAttribute("role","status");
  status.textContent="読み込み中…";
  standings.append(status);
  try{
   const {db,store}=await connect();
   const ref=db.collection(store,"prefectureBoards",month()+"-"+mode,"entries");
   const snap=await db.getDocsFromServer(db.query(ref,db.orderBy("value","desc"),db.limit(50)));
   if(!standings.isConnected)return;
   status.textContent=snap.empty?"今月の記録はまだありません。":"今月の上位 "+snap.size+"人";
   if(snap.empty)return;
   const table=document.createElement("table");
   table.setAttribute("aria-label","今月の順位");
   table.innerHTML='<thead><tr><th scope="col">順位</th><th scope="col">なまえ</th><th scope="col">正解</th><th scope="col">タイム</th></tr></thead>';
   const rows=table.createTBody();
   let rank=0;
   snap.forEach(doc=>{
    const entry=doc.data(),row=rows.insertRow();
    for(const value of [++rank,entry.name,entry.correct+"問",clock(entry.ms)]){
     row.insertCell().textContent=value;
    }
   });
   standings.append(table);
  }catch{
   if(!standings.isConnected)return;
   status.textContent="月間ランキングを読み込めませんでした。";
   button("読みなおす",()=>void window.monthlyBoard(mode,standings),standings);
  }
 };
})();
