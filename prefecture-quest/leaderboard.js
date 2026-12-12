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
 window.offerRanking=r=>{
  const period=month();
  const box=document.createElement("details");box.innerHTML='<summary>月間ランキングに参加</summary><label>ニックネーム（8文字まで）<input type="text" maxlength="8"></label><small>本名や学校名は入れないでね。</small><p role="status"></p>';body.append(box);
  const status=box.querySelector("p");
  const send=button("記録を送る",async()=>{
   const name=box.querySelector("input").value.trim();if(!name){status.textContent="ニックネームを入力してね。";return}
   send.disabled=true;status.textContent="送信中…";
   try{const {db,store,uid}=await connect(),ref=db.doc(store,"prefectureBoards",period+"-"+r.mode,"entries",uid);
    const value=r.correct*1000000000-Math.min(r.ms,999999999);
    const improved=await db.runTransaction(store,async tx=>{const prev=await tx.get(ref);if(prev.exists()&&prev.data().value>=value)return false;tx.set(ref,{name,correct:r.correct,ms:r.ms,value,updatedAt:db.serverTimestamp()});return true});
    status.textContent=improved?"記録を登録しました。":"今月の自己ベストを登録済みです。";
   }catch{status.textContent="月間ランキングに接続できません。端末の記録はランキングから確認できます。";send.disabled=false}
  },box);
 };
 window.monthlyBoard=async mode=>{
  screen("rank",modes[mode]+"・月間ランキング");const state=document.createElement("p");body.append(state);state.textContent="読み込み中…";button("端末のランキングへ",()=>rankings(mode));
  try{const {db,store}=await connect();const ref=db.collection(store,"prefectureBoards",month()+"-"+mode,"entries");const snap=await db.getDocsFromServer(db.query(ref,db.orderBy("value","desc"),db.limit(50)));if(!state.isConnected)return;
   state.textContent=snap.empty?"今月の記録はまだありません。":"今月の上位 "+snap.size+"人";const list=document.createElement("ol");body.append(list);snap.forEach(doc=>{const e=doc.data(),li=document.createElement("li");li.textContent=e.name+"　"+e.correct+"問　"+clock(e.ms);list.append(li)});
  }catch{state.textContent="月間ランキングを読み込めませんでした。"}
 };
})();
