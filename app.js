const socket=io();
const $=id=>document.getElementById(id);
let roomCode=null, me=null, state=null, pendingWildIndex=null, soundOn=false, audioCtx=null;
const colors=["red","blue","green","yellow"];
const symbols={skip:"⊘",reverse:"↻","+2":"+2","+4":"+4",wild:"W"};
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
function show(id){["lobby","waiting","game"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function call(event,data){return new Promise(resolve=>socket.emit(event,data,resolve))}
function sfx(freq=500){if(!soundOn)return;try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.connect(g);g.connect(audioCtx.destination);o.frequency.value=freq;g.gain.value=.04;o.start();g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.12);o.stop(audioCtx.currentTime+.12)}catch{}}
function cardText(c){return symbols[c.value]||c.value}
function makeCard(c,small=false){const el=document.createElement("div");el.className="card "+c.color;el.textContent=cardText(c);return el}
function setError(id,msg){$(id).textContent=msg||""}
async function enterRoom(event,payload){const r=await call(event,payload);if(!r?.ok){setError(event==="create"?"lobbyError":"lobbyError",r?.error||"Koneksi bermasalah.");return}roomCode=r.code;show("waiting");$("codeDisplay").textContent=roomCode;setError("lobbyError","")}
$("create").onclick=()=>{me=$("name").value.trim()||"Pemain";enterRoom("create",{name:me})};
$("join").onclick=()=>{me=$("name").value.trim()||"Pemain";enterRoom("join",{name:me,code:$("roomCode").value})};
$("roomCode").addEventListener("input",e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""));
$("copy").onclick=$("copyGame").onclick=()=>{if(roomCode)navigator.clipboard?.writeText(roomCode).then(()=>toast("Kode room disalin!")).catch(()=>toast("Kode: "+roomCode))};
$("start").onclick=async()=>{const r=await call("start",{code:roomCode});if(!r?.ok)setError("waitError",r?.error)};
$("leave").onclick=()=>location.reload();
$("backLobby").onclick=()=>location.reload();
$("sound").onclick=()=>{soundOn=!soundOn;$("sound").textContent=soundOn?"♫ ON":"♫";if(soundOn)sfx()};
$("draw").onclick=async()=>{if(!state)return;const r=await call("draw",{code:roomCode});if(!r?.ok)toast(r.error);else sfx(330)};
$("colorModal").querySelectorAll("button").forEach(b=>b.onclick=async()=>{const color=b.dataset.color;$("colorModal").classList.add("hidden");const r=await call("play",{code:roomCode,index:pendingWildIndex,color});if(!r?.ok)toast(r.error);else sfx(720)});
socket.on("state",s=>{
 state=s;
 if(!s.started){show("waiting");$("codeDisplay").textContent=s.code;$("waitingPlayers").innerHTML="";s.players.forEach(p=>{const d=document.createElement("div");d.className="player-chip";d.textContent=(p.host?"♛ ":"")+p.name;$("waitingPlayers").append(d)});$("start").disabled=!s.players[0]||s.players[0].id!==socket.id;$("start").style.opacity=$("start").disabled?".45":"1";$("waitError").textContent=s.message;return}
 show("game");$("gameCode").textContent=s.code;$("turnText").textContent=s.winner?"Game selesai":(s.players[s.turn]?.id===socket.id?"GILIRAN KAMU":"Giliran "+(s.players[s.turn]?.name||"pemain"));
 $("notice").textContent=s.message||"";$("opponents").innerHTML="";
 s.players.filter(p=>p.id!==socket.id).forEach(p=>{const d=document.createElement("div");d.className="opponent"+(s.players[s.turn]?.id===p.id?" active":"");d.innerHTML=`<b></b><small>${p.count} kartu</small>`;d.querySelector("b").textContent=p.name;$("opponents").append(d)});
 $("topCard").className="card pile-card "+s.top.color;$("topCard").textContent=cardText(s.top);
 $("chosen").textContent="Warna aktif: "+({red:"🔴 Merah",blue:"🔵 Biru",green:"🟢 Hijau",yellow:"🟡 Kuning"}[s.chosenColor]||"");
 $("hand").innerHTML="";$("handCount").textContent=s.myHand.length;
 const myTurn=s.players[s.turn]?.id===socket.id&&!s.winner;
 s.myHand.forEach((c,i)=>{const el=makeCard(c);if(myTurn&&(c.color==="wild"||c.color===s.chosenColor||c.value===s.top.value))el.classList.add("playable");el.onclick=()=>{if(!myTurn)return toast("Tunggu giliranmu!");if(!(c.color==="wild"||c.color===s.chosenColor||c.value===s.top.value))return toast("Kartu tidak cocok.");if(c.color==="wild"){pendingWildIndex=i;$("colorModal").classList.remove("hidden")}else socket.emit("play",{code:roomCode,index:i},r=>{if(!r?.ok)toast(r.error);else sfx(650)})};$("hand").append(el)});
 $("draw").disabled=!myTurn;$("draw").style.opacity=myTurn?"1":".5";
 if(s.winner){const winner=s.players.find(p=>p.id===s.winner);$("winnerText").textContent=s.winner===socket.id?"KAMU MENANG! 🎉":(winner?.name||"Pemain")+" MENANG!";$("winModal").classList.remove("hidden");sfx(880)}
});
socket.on("connect",()=>{});socket.on("disconnect",()=>toast("Koneksi terputus. Muat ulang untuk masuk lagi."));
