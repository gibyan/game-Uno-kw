const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true } });
app.use(express.static("public"));

const rooms = new Map();
const COLORS = ["red", "blue", "green", "yellow"];
const COLOR_NAMES = {red:"Merah",blue:"Biru",green:"Hijau",yellow:"Kuning"};
const makeId = () => crypto.randomBytes(3).toString("hex").toUpperCase();
const makeDeck = () => {
  const d = [];
  for (const color of COLORS) {
    d.push({color,value:"0"});
    for (let n=1;n<=9;n++) { d.push({color,value:String(n)},{color,value:String(n)}); }
    for (const value of ["skip","reverse","+2"]) for(let i=0;i<2;i++) d.push({color,value});
  }
  for(let i=0;i<4;i++) d.push({color:"wild",value:"wild"},{color:"wild",value:"+4"});
  return d;
};
const shuffle = a => { for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
function publicState(room) {
  return {
    code: room.code, players: room.players.map((p,i)=>({id:p.id,name:p.name,count:p.hand.length,host:i===0})),
    started: room.started, turn: room.turn, direction: room.direction,
    top: room.discard.at(-1), chosenColor: room.chosenColor, drawCount: room.deck.length,
    winner: room.winner, message: room.message,
    myHand: null
  };
}
function emitRoom(room) {
  room.players.forEach(p => {
    const state = publicState(room); state.myHand = p.hand;
    io.to(p.id).emit("state", state);
  });
}
function say(room, message) { room.message = message; emitRoom(room); }
function nextTurn(room, steps=1) {
  room.turn = (room.turn + room.direction*steps + room.players.length*2) % room.players.length;
}
function drawOne(room, p) {
  if (!room.deck.length) {
    if (room.discard.length > 1) {
      const top = room.discard.pop();
      room.deck = shuffle(room.discard.splice(0));
      room.discard = [top];
    } else return null;
  }
  const card = room.deck.pop(); if(card) p.hand.push(card); return card;
}
function canPlay(card, top, chosenColor) {
  return card.color==="wild" || card.color===chosenColor || card.value===top.value;
}
function current(room) { return room.players[room.turn]; }
function start(room) {
  if(room.players.length<2) return false;
  room.deck=shuffle(makeDeck()); room.discard=[]; room.players.forEach(p=>p.hand=[]);
  for(let n=0;n<7;n++) room.players.forEach(p=>drawOne(room,p));
  let first=room.deck.pop();
  while(first.color==="wild"){room.deck.unshift(first);first=room.deck.pop();}
  room.discard.push(first); room.chosenColor=first.color; room.turn=0; room.direction=1;
  room.started=true; room.winner=null; room.message="Game dimulai! Giliran "+room.players[0].name;
  return true;
}
io.on("connection", socket => {
  socket.on("create", ({name}, cb) => {
    name=String(name||"Pemain").trim().slice(0,16)||"Pemain";
    const code=makeId();
    const room={code,players:[{id:socket.id,name,hand:[]}],started:false,turn:0,direction:1,deck:[],discard:[],chosenColor:null,winner:null,message:"Menunggu teman bergabung…"};
    rooms.set(code,room); socket.join(code); cb?.({ok:true,code}); emitRoom(room);
  });
  socket.on("join", ({name,code}, cb) => {
    name=String(name||"Pemain").trim().slice(0,16)||"Pemain"; code=String(code||"").trim().toUpperCase();
    const room=rooms.get(code);
    if(!room) return cb?.({ok:false,error:"Room tidak ditemukan."});
    if(room.started) return cb?.({ok:false,error:"Game sudah dimulai."});
    if(room.players.length>=6) return cb?.({ok:false,error:"Room penuh (maksimal 6 pemain)."});
    if(room.players.some(p=>p.id===socket.id)) return cb?.({ok:true,code});
    room.players.push({id:socket.id,name,hand:[]}); socket.join(code);
    cb?.({ok:true,code}); say(room,name+" bergabung!");
  });
  socket.on("start", ({code}, cb) => {
    const r=rooms.get(String(code||"").toUpperCase());
    if(!r || r.players[0]?.id!==socket.id) return cb?.({ok:false,error:"Hanya host yang bisa memulai."});
    if(!start(r)) return cb?.({ok:false,error:"Butuh minimal 2 pemain."});
    cb?.({ok:true}); emitRoom(r);
  });
  socket.on("play", ({code,index,color}, cb) => {
    const r=rooms.get(String(code||"").toUpperCase());
    if(!r || !r.started || r.winner) return cb?.({ok:false,error:"Game tidak aktif."});
    const p=current(r); if(!p || p.id!==socket.id) return cb?.({ok:false,error:"Belum giliranmu."});
    const card=p.hand[index], top=r.discard.at(-1);
    if(!card || !canPlay(card,top,r.chosenColor)) return cb?.({ok:false,error:"Kartu itu belum bisa dimainkan."});
    if(card.color==="wild" && !COLORS.includes(color)) return cb?.({ok:false,error:"Pilih warna."});
    p.hand.splice(index,1); r.discard.push(card);
    r.chosenColor=card.color==="wild"?color:card.color;
    let skip=0, draw=0;
    if(card.value==="skip") skip=1;
    if(card.value==="reverse") { r.direction*=-1; if(r.players.length===2) skip=1; }
    if(card.value==="+2") {draw=2;skip=1;}
    if(card.value==="+4") {draw=4;skip=1;}
    if(p.hand.length===0){r.winner=p.id;r.message=p.name+" MENANG! 🎉";emitRoom(r);return cb?.({ok:true});}
    nextTurn(r,1+skip);
    if(draw){const target=current(r);for(let i=0;i<draw;i++)drawOne(r,target);r.message=p.name+" memainkan "+card.value+" — "+target.name+" ambil "+draw+" kartu.";}
    else r.message=p.name+" memainkan "+(card.color==="wild"?"Wild":card.value)+". Giliran "+current(r).name;
    cb?.({ok:true});emitRoom(r);
  });
  socket.on("draw", ({code}, cb) => {
    const r=rooms.get(String(code||"").toUpperCase());
    if(!r || !r.started || r.winner) return cb?.({ok:false,error:"Game tidak aktif."});
    const p=current(r);if(!p || p.id!==socket.id) return cb?.({ok:false,error:"Belum giliranmu."});
    const card=drawOne(r,p);
    if(!card) return cb?.({ok:false,error:"Deck kosong."});
    nextTurn(r);r.message=p.name+" mengambil satu kartu. Giliran "+current(r).name;
    cb?.({ok:true});emitRoom(r);
  });
  socket.on("disconnect", () => {
    for(const [code,r] of rooms){
      const idx=r.players.findIndex(p=>p.id===socket.id);
      if(idx<0) continue;
      const [gone]=r.players.splice(idx,1);
      if(!r.players.length){rooms.delete(code);continue;}
      if(r.started && !r.winner){
        if(idx<r.turn) r.turn--;
        if(r.turn>=r.players.length) r.turn=0;
        if(r.players.length<2){r.started=false;r.winner=null;r.message="Pemain lain keluar. Buat room baru untuk bermain lagi.";}
        else r.message=gone.name+" terputus.";
      } else r.message=gone.name+" keluar dari room.";
      emitRoom(r);
    }
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log("Kartu Rusuh jalan di port "+PORT));