const $=s=>document.querySelector(s);
const rand=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[(Math.random()*a.length)|0];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const TAU=Math.PI*2;
function lerpAngle(a,b,k){let d=((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;return a+d*Math.min(1,k);}
const isTouch=matchMedia('(pointer:coarse)').matches;
const __rand=Math.random;
/* ---------------- 攤位資料 ---------------- */
export const STALLS=[
 {id:'chicken',name:'阿嬤雞排',type:'food',item:'香雞排',price:80,eat:'外皮酥到會響，咬下去肉汁直接噴出來。',
  lines:['雞排現炸的喔！','要切嗎？要不要辣？','今天的雞排比你的臉還大！'],sign:['#1b1208','#ffd35a','#ff9a1f'],counter:'#b8321f',roof:'#e8432f',
  boss:{shirt:'#7d3c98',hair:'#d5d5d5',hairStyle:'bun',apron:'#f4e9d8',skin:'#dcae8a',towel:true},steam:true},
 {id:'oyster',name:'蚵仔煎',type:'food',item:'蚵仔煎',price:70,eat:'蚵仔好肥，粉漿煎得半透明，甜辣醬淋好淋滿。',
  lines:['蚵仔今天早上才到，肥喔！','要加蛋嗎？','醬多一點齁？'],sign:['#0e1a2a','#fff3d6','#3fd0ff'],counter:'#2c7fb8',roof:'#1f6fb2',
  boss:{shirt:'#27ae60',hair:'#1a1a1a',hairStyle:'short',apron:'#ffffff',skin:'#c99a72',hat:'cap',hatColor:'#e74c3c'},steam:true},
 {id:'cake',name:'雞蛋糕',type:'food',item:'原味雞蛋糕',price:50,eat:'外皮薄脆、裡面鬆軟，蛋香跟奶香一起冒出來。',
  lines:['剛出爐的，小心燙！','一包十二顆，邊走邊吃剛好。','雞蛋糕要趁熱吃最好吃！'],sign:['#1e1206','#fff0c8','#ffb000'],counter:'#c27a1a',roof:'#e8a030',
  boss:{}},
 {id:'douhua',name:'阿嬤豆花',type:'food',item:'花生粉圓豆花',price:45,eat:'豆花嫩到用湯匙一碰就散，黑糖水配花生，冰冰涼涼。',
  lines:['豆花每天現做的喔！','要冰的還是熱的？','配料可以自己選三樣。'],sign:['#0e1a12','#f0ffe8','#7aff9a'],counter:'#8a6a4a',roof:'#a08060',
  boss:{}},
 {id:'luwei',name:'老滷味',type:'food',item:'綜合滷味',price:90,eat:'滷汁熬了一整天，豆干、海帶、米血都入味，再撒點酸菜。',
  lines:['自己夾，夾好給我就好！','要辣嗎？要加酸菜嗎？','我們的滷汁是老滷，十幾年了。'],sign:['#200a06','#ffe0d0','#ff6a3a'],counter:'#5a2a1a',roof:'#7a3a20',
  boss:{}},
 {id:'misua',name:'蚵仔麵線',type:'food',item:'大腸蚵仔麵線',price:65,eat:'湯頭濃稠，蚵仔跟大腸給好給滿，加點烏醋和辣油剛剛好。',
  lines:['大腸蚵仔都有喔！','烏醋跟辣油自己加。','要大碗還是小碗？'],sign:['#1a0e06','#fff2d8','#ff9a3a'],counter:'#a0522d',roof:'#c0703a',
  boss:{}},
 {id:'fill5_phone',name:'九宮格',type:'game',game:'ninegrid',price:50,
  lines:['九顆球，打倒越多越好！','連成一條線有加碼喔！','九格全倒送一百！'],sign:['#1e1206','#fff0c8','#ffb000']},
 {id:'fill7_toys',name:'彈珠台',type:'game',game:'pachinko',price:50,
  lines:['拉桿用力一點才衝得上去！','中間那格五十塊！','十顆彈珠慢慢打。'],sign:['#06121e','#d8f4ff','#22c7ff']},
 {id:'fill8_juice',name:'夾娃娃機',type:'game',game:'claw',price:30,
  lines:['今天剛補貨，很好夾喔！','對準了再下爪！','兩次機會，加油！'],sign:['#1e061a','#ffd6f0','#ff3fb4']},
 {id:'goldfish',name:'撈金魚',type:'game',game:'goldfish',price:50,
  lines:['紙網一支 50，撈到的都算你的！','慢慢撈，紙網碰水就會軟喔。','金色那隻很難撈喔～'],sign:['#06223a','#9ff3ff','#22c7ff'],counter:'#1e88e5',roof:'#f2f2f2',
  boss:{shirt:'#f1c40f',hair:'#2b1d14',hairStyle:'short',skin:'#d4a27c',hat:'bucket',hatColor:'#34495e'}},
 {id:'boba',name:'珍珠奶茶',type:'food',item:'珍珠奶茶',price:60,eat:'珍珠 QQ 的還溫溫的，黑糖香一路吸到底。',
  lines:['珍珠剛煮好，QQ的！','甜度冰塊要怎麼調？','全糖才是夜市的靈魂啦。'],sign:['#2a1408','#ffe1b0','#ff7a3d'],counter:'#8d5a3b',roof:'#a0522d',
  boss:{shirt:'#ecf0f1',hair:'#3b2a20',hairStyle:'long',apron:'#6d4c41',skin:'#f0c8a8'}},
 {id:'tofu',name:'臭豆腐',type:'food',item:'酥炸臭豆腐',price:70,eat:'外酥內嫩，泡菜酸甜，聞起來臭吃起來香。',
  lines:['聞起來臭，吃起來香！','泡菜多給你一點。','辣醬自己加，不要客氣。'],sign:['#10200f','#e8ffd0','#6bff4a'],counter:'#4e7d32',roof:'#5d8f3a',
  boss:{shirt:'#c0392b',hair:'#111',hairStyle:'bald',apron:'#ffffff',skin:'#b98560',towel:true},steam:true},
 {id:'rings',name:'套圈圈',type:'game',game:'rings',price:50,
  lines:['八個圈圈 50 塊！','套中哪瓶就拿哪瓶的獎金！','後面那排金的，一瓶 80！'],sign:['#2a0a1e','#ffd6f0','#ff3fb4'],counter:'#c2185b',roof:'#ffcd38',
  boss:{shirt:'#16a085',hair:'#4a3020',hairStyle:'short',skin:'#d8a882',hat:'cap',hatColor:'#f39c12'}},
 {id:'pepper',name:'胡椒餅',type:'food',item:'炭烤胡椒餅',price:60,eat:'餅皮焦脆，一咬下去胡椒肉汁燙到跳腳。',
  lines:['小心燙，咬一口會噴汁！','剛出爐的，炭烤的喔！','蔥都是今天現切的。'],sign:['#1e1206','#ffe7a8','#ffb000'],counter:'#795548',roof:'#d35400',
  boss:{shirt:'#2c3e50',hair:'#555',hairStyle:'short',apron:'#e0d2bd',skin:'#c48b62'}},
 {id:'sausage',name:'大腸包小腸',type:'food',item:'大腸包小腸',price:75,eat:'糯米腸夾烤香腸，再塞一瓣蒜頭，絕配。',
  lines:['大腸包小腸，蒜頭自己夾！','要加酸菜嗎？','黑胡椒還是原味？'],sign:['#22080a','#ffd9cf','#ff4a3a'],counter:'#a93226',roof:'#922b21',
  boss:{shirt:'#f5f5f5',hair:'#222',hairStyle:'short',apron:'#c0392b',skin:'#e0b08a',hat:'bucket',hatColor:'#ecf0f1'}},
 {id:'fill4_acc',name:'推幣機',type:'game',game:'pusher',price:50,
  lines:['推推看，金幣就快掉下來了！','紅金幣一次十枚喔！','手氣好的話整排一起掉！'],sign:['#14060a','#ffe0d8','#ff3a2a']},
 {id:'balloon',name:'射氣球',type:'game',game:'darts',price:50,
  lines:['十支飛鏢，金色氣球加碼！','手不要抖，瞄準再丟！','破一顆就有錢拿！'],sign:['#1a0f2e','#e9dcff','#a066ff'],counter:'#6a1b9a',roof:'#8e44ad',
  boss:{shirt:'#e67e22',hair:'#c0392b',hairStyle:'long',skin:'#f2c9a5'}},
 {id:'corn',name:'烤玉米',type:'food',item:'醬烤玉米',price:80,eat:'沙茶醬刷了三層，玉米粒焦香又甜。',
  lines:['醬刷三層，烤到焦香！','要辣一點嗎？','排隊的都說讚！'],sign:['#1f1a06','#fff6b0','#ffd400'],counter:'#b7950b',roof:'#f1c40f',
  boss:{shirt:'#34495e',hair:'#e8e8e8',hairStyle:'short',skin:'#c9946a',towel:true,hat:'cap',hatColor:'#2c3e50'},steam:true},
 {id:'sweet',name:'地瓜球',type:'food',item:'QQ 地瓜球',price:40,eat:'外面脆脆的，裡面空心 QQ，一口一顆停不下來。',
  lines:['地瓜球壓扁再炸才會膨！','要撒梅粉嗎？','一包 40，買兩包更划算啦。'],sign:['#241004','#ffdcb0','#ff8c1a'],counter:'#d35400',roof:'#e67e22',
  boss:{shirt:'#ff7eb6',hair:'#2a1a10',hairStyle:'bun',apron:'#fff',skin:'#eec2a0'}},
 {id:'candy',name:'糖葫蘆',type:'food',item:'番茄糖葫蘆',price:50,eat:'糖衣喀滋一聲碎開，番茄夾蜜餞，酸酸甜甜。',
  lines:['番茄夾蜜餞，酸酸甜甜！','糖衣剛沾好，亮晶晶的。','小朋友最愛這個。'],sign:['#2a0610','#ffd0d8','#ff2d55'],counter:'#c0392b',roof:'#ff4d6d',
  boss:{shirt:'#1abc9c',hair:'#111',hairStyle:'long',skin:'#e5b894',hat:'bucket',hatColor:'#c0392b'}}
];
export const FOODS=STALLS.filter(s=>s.type==='food');

/* ---------------- 存檔 ---------------- */
const SAVE_KEY='moonNightMarket_v1';
let coins=300, stamps=new Set(), ach={}, stats={earned:0,rides:[],tips:[],plays:0}, quest=null;
function loadData(d){if(!d||typeof d.coins!=='number')return;coins=d.coins|0;stamps=new Set(d.stamps||[]);ach=(d.ach&&typeof d.ach==='object')?d.ach:{};
  quest=(d.quest&&typeof d.quest==='object'&&d.quest.day)?d.quest:null;
  const st=d.stats||{};stats={earned:st.earned|0,rides:Array.isArray(st.rides)?st.rides:[],tips:Array.isArray(st.tips)?st.tips:[],plays:st.plays|0};}
try{loadData(JSON.parse(localStorage.getItem(SAVE_KEY)||'null'));}catch(e){}
const hotData=(window.claude&&window.claude.hot&&window.claude.hot.data)||null;
if(hotData)loadData(hotData);
function snap(){return{coins,stamps:[...stamps],ach,stats,quest};}
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(snap()));}catch(e){}}

/* ---------------- 成就 ---------------- */
const RIDE_IDS=['ferris','cups','carousel','pirate','train'], TIP_IDS=['busker','juggler','magician'];
export const ACHIEVEMENTS=[
  {id:'firstBite',icon:'🍢',name:'第一口',desc:'在夜市吃下第一份小吃'},
  {id:'gourmet',icon:'🏮',name:'月光夜市美食家',desc:'集滿全部小吃章'},
  {id:'goldfish',icon:'🐟',name:'撈魚小手',desc:'一次撈到 5 條以上的魚'},
  {id:'goldFish',icon:'✨',name:'金魚到手',desc:'撈到一條金色的魚'},
  {id:'sharp',icon:'🎯',name:'神射手',desc:'射氣球一次射破 8 顆以上'},
  {id:'ringKing',icon:'⭕',name:'套圈高手',desc:'一次套中 4 瓶以上'},
  {id:'nineAll',icon:'🧱',name:'九格全倒',desc:'九宮格九格全部打倒'},
  {id:'claw',icon:'🧸',name:'夾娃娃達人',desc:'從夾娃娃機夾到娃娃'},
  {id:'pusher',icon:'🪙',name:'推幣狂熱',desc:'推幣機一次推下 20 枚以上'},
  {id:'pach30',icon:'🎰',name:'正中紅心',desc:'彈珠台打進中間的 30 號洞'},
  {id:'ferris',icon:'🎡',name:'俯瞰夜市',desc:'搭一次摩天輪'},
  {id:'allRides',icon:'🎢',name:'遊樂園制霸',desc:'五種遊樂設施都搭過'},
  {id:'patron',icon:'🎭',name:'街頭藝術贊助人',desc:'歌手、雜耍、魔術師都打賞過'},
  {id:'rich',icon:'💰',name:'夜市小富翁',desc:'從遊戲累計贏得 $1000'},
  {id:'photo',icon:'📷',name:'夜市攝影師',desc:'用拍照模式拍下一張夜市照片'},
];
function unlock(id){
  if(ach[id])return;const a=ACHIEVEMENTS.find(x=>x.id===id);if(!a)return;ach[id]=Date.now();save();refreshHud();
  setTimeout(()=>{try{sfx.ach();}catch(e){}toast(`<span class="ach-t">成就解鎖</span>${a.icon} <strong>${a.name}</strong><br><small>${a.desc}</small>`);},700);
}
function checkGame(game,r){
  const st=r.stats||{};stats.plays++;questEvent('game');if(r.prize>0)questEvent('prize',r.prize);
  if(game==='goldfish'&&st.caught>=3)questEvent('fish3');if(game==='claw'&&st.dolls>0)questEvent('claw');if(game==='ninegrid'&&st.down>=5)questEvent('nine5');
  if(game==='goldfish'){if(st.caught>=5)unlock('goldfish');if(st.gold>0)unlock('goldFish');}
  if(game==='darts'&&st.pops>=8)unlock('sharp');
  if(game==='rings'&&st.rings>=4)unlock('ringKing');
  if(game==='ninegrid'&&st.down===9)unlock('nineAll');
  if(game==='claw'&&st.dolls>0)unlock('claw');
  if(game==='pusher'&&st.won>=20)unlock('pusher');
  if(game==='pachinko'&&st.hit30>0)unlock('pach30');
  save();
}
/* ---------------- 今日任務 ---------------- */
// 每天（依本機日期）從題庫挑 3 個，完成一個給 $80
const QUESTS=[
  {id:'eat3',text:'今天吃 3 種不同的小吃',goal:3,ev:'eat'},
  {id:'eat5',text:'今天吃 5 種不同的小吃',goal:5,ev:'eat'},
  {id:'play3',text:'玩 3 次夜市遊戲',goal:3,ev:'game'},
  {id:'play5',text:'玩 5 次夜市遊戲',goal:5,ev:'game'},
  {id:'win100',text:'從遊戲贏得 $100',goal:100,ev:'prize'},
  {id:'win250',text:'從遊戲贏得 $250',goal:250,ev:'prize'},
  {id:'ride2',text:'搭 2 次遊樂設施',goal:2,ev:'ride'},
  {id:'ride3k',text:'搭 3 種不同的遊樂設施',goal:3,ev:'rideKind'},
  {id:'tip2',text:'打賞 2 次街頭藝人',goal:2,ev:'tip'},
  {id:'fish3',text:'撈金魚一次撈到 3 條',goal:1,ev:'fish3'},
  {id:'claw1',text:'夾娃娃機夾到 1 隻',goal:1,ev:'claw'},
  {id:'nine5',text:'九宮格一次打倒 5 格以上',goal:1,ev:'nine5'},
];
const QUEST_REWARD=80;
function today(){const d=new Date();return`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;}
function ensureQuest(){
  const day=today();if(quest&&quest.day===day)return quest;
  let h=0;for(const c of day)h=(h*31+c.charCodeAt(0))>>>0;
  const pool=QUESTS.map(q=>q.id),pickIds=[];
  // 同一類事件不重複（例如不會同時抽到吃 3 種和吃 5 種）
  while(pickIds.length<3&&pool.length){h=(h*1103515245+12345)>>>0;const id=pool.splice(h%pool.length,1)[0];const q=QUESTS.find(x=>x.id===id);
    if(!pickIds.some(p=>QUESTS.find(x=>x.id===p).ev===q.ev))pickIds.push(id);}
  quest={day,ids:pickIds,prog:{},seen:{},done:[]};save();return quest;
}
function questEvent(ev,amount=1,key){
  const q=ensureQuest();let changed=false;
  for(const id of q.ids){
    const d=QUESTS.find(x=>x.id===id);if(!d||d.ev!==ev||q.done.includes(id))continue;
    if(key!=null){const sk=id+':'+key;if(q.seen[sk])continue;q.seen[sk]=1;}
    q.prog[id]=Math.min(d.goal,(q.prog[id]||0)+amount);changed=true;
    if(q.prog[id]>=d.goal){q.done.push(id);coins+=QUEST_REWARD;
      setTimeout(()=>{try{sfx.ach();}catch(e){}toast(`<span class="ach-t">今日任務完成</span>${d.text}<br>獎勵 <strong>$${QUEST_REWARD}</strong>`+(q.done.length===q.ids.length?'　今天的任務全部完成！':''));},900);}
  }
  if(changed){save();refreshHud();}
}
function rideDone(id){
  questEvent('ride');questEvent('rideKind',1,id);
  if(!RIDE_IDS.includes(id))return;if(!stats.rides.includes(id)){stats.rides.push(id);save();}
  if(id==='ferris')unlock('ferris');if(RIDE_IDS.every(k=>stats.rides.includes(k)))unlock('allRides');
}
function tipped(id){
  questEvent('tip');
  if(!TIP_IDS.includes(id))return;if(!stats.tips.includes(id)){stats.tips.push(id);save();}
  if(TIP_IDS.every(k=>stats.tips.includes(k)))unlock('patron');
}
function refreshHud(){const at=document.getElementById('achT');if(at)at.textContent=ACHIEVEMENTS.length;const qn=document.getElementById('questN');if(qn){const q=ensureQuest();qn.textContent=q.done.length;}const an=document.getElementById('achN');if(an)an.textContent=ACHIEVEMENTS.filter(a=>ach[a.id]).length;$('#coins').textContent=coins;$('#stampN').textContent=[...stamps].filter(id=>FOODS.some(f=>f.id===id)).length;const t=document.getElementById('stampT');if(t)t.textContent=FOODS.length;}
let refillPending=false;
function spend(n){coins-=n;refreshHud();save();
  if(coins<40&&!refillPending){refillPending=true;setTimeout(()=>{coins+=200;refreshHud();save();refillPending=false;
    toast('隔壁攤阿姨看你錢包快空了，塞給你 <strong>200 元</strong>：「多吃一點啦！」');sfx.coin();},1800);}}
function earn(n){coins+=n;stats.earned+=n;refreshHud();save();if(stats.earned>=1000)unlock('rich');}

/* ---------------- 音效 ---------------- */
let AC=null,master=null,muted=false;
function audioInit(){
  if(AC)return;
  try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  master=AC.createGain();master.gain.value=muted?0:.7;master.connect(AC.destination);
  // 人聲鼎沸的底噪
  const len=AC.sampleRate*3,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);let last=0;
  for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+.02*w)/1.02;d[i]=last*3.5;}
  const src=AC.createBufferSource();src.buffer=buf;src.loop=true;
  const lp=AC.createBiquadFilter();lp.type='bandpass';lp.frequency.value=500;lp.Q.value=.6;
  const g=AC.createGain();g.gain.value=.22;
  const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=.13;lg.gain.value=.08;lfo.connect(lg);lg.connect(g.gain);lfo.start();
  src.connect(lp);lp.connect(g);g.connect(master);src.start();
}
function tone(f,d,type,v,slide,delay){
  if(!AC)return;const t=AC.currentTime+(delay||0);
  const o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*slide),t+d);
  g.gain.setValueAtTime(v||.2,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.05);
}
function noise(d,v,freq,q){
  if(!AC)return;const len=Math.max(1,AC.sampleRate*d|0),buf=AC.createBuffer(1,len,AC.sampleRate),c=buf.getChannelData(0);
  for(let i=0;i<len;i++)c[i]=(Math.random()*2-1)*(1-i/len);
  const s=AC.createBufferSource();s.buffer=buf;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=freq||1000;f.Q.value=q||1;
  const g=AC.createGain();g.gain.value=v||.3;s.connect(f);f.connect(g);g.connect(master);s.start();
}
const sfx={
  coin(){tone(1320,.08,'square',.06);tone(1980,.18,'square',.06,0,.07);},
  eat(){noise(.12,.35,2500,2);noise(.12,.3,1800,2);tone(520,.15,'triangle',.12,1.5,.15);},
  pop(){noise(.09,.6,1400,.8);tone(320,.08,'triangle',.25,.4);},
  splash(){noise(.3,.25,700,.7);},
  drip(){tone(900,.08,'sine',.08,.5);},
  tear(){noise(.35,.35,3200,1.5);tone(300,.4,'sawtooth',.06,.5);},
  clink(){tone(2600,.35,'sine',.1);tone(3500,.25,'sine',.06);},
  thunk(){tone(140,.12,'triangle',.25,.6);},
  whoosh(){noise(.2,.15,1800,.5);},
  win(){[660,880,1100,1320].forEach((f,i)=>tone(f,.18,'triangle',.12,0,i*.09));},
  ach(){[784,988,1175,1568].forEach((f,i)=>tone(f,.22,'sine',.1,0,i*.07));tone(2093,.5,'triangle',.05,0,.3);},
  sad(){[520,440,350].forEach((f,i)=>tone(f,.25,'triangle',.1,0,i*.15));},
  tink(v){tone(2400+Math.random()*1800,.06,'sine',.03+.05*(v||.5));}
};

/* ---------------- 小工具：吐司、畫布文字 ---------------- */
function toast(html){const el=document.createElement('div');el.className='toast';el.innerHTML=html;$('#toast').appendChild(el);setTimeout(()=>el.remove(),3700);}
const SIGN_FONT='"Noto Serif TC", serif';
export const FILL_NAMES={fruit:'當季水果',toys:'古早味童玩',clothes:'平價服飾',juice:'現打果汁',acc:'飾品配件',phone:'手機殼貼膜'};
export const SHOP_NAMES=['老張冰果室','明光鐘錶眼鏡','德昌中藥行','永和當舖','金福刻印','鳳凰旅社','歡唱卡拉OK','大眾藥局','新興電器行','仁愛牙科','青雲補習班','金鳳銀樓','阿珠美髮','福記餅舖'];
let started=false,panel=null;

/* ---------------- 互動 ---------------- */
let near=null;
$('#actBtn').addEventListener('click',()=>{if(near)interact(near.id);});
function interact(id){
  const d=STALLS.find(x=>x.id===id);if(!d){if(ui.onRide)ui.onRide(id);return;}
  if(d.type==='food')openFood({def:d});else openGame(d);
}
let curFood=null;
function openFood(s){
  curFood=s.def;panel='food';sync();$('#foodPanel').hidden=false;$('#prompt').hidden=true;
  $('#foodName').textContent=s.def.name;$('#foodSays').textContent='老闆：「'+pick(s.def.lines)+'」';
  $('#foodItem').textContent=s.def.item;$('#foodPrice').textContent='$'+s.def.price;
  $('#foodNote').textContent=stamps.has(s.def.id)?'這攤已經集到章了，再吃一份也可以。':'吃了就能在集章卡蓋上這攤的章。';
  const b=$('#foodBuy');b.disabled=coins<s.def.price;b.textContent=coins<s.def.price?'錢不夠':'買一份';b.focus();
}
function closeFood(){panel=null;$('#foodPanel').hidden=true;curFood=null;sync();}
$('#foodClose').addEventListener('click',closeFood);
$('#foodBuy').addEventListener('click',()=>{
  const d=curFood;if(!d||coins<d.price)return;
  const first=!stamps.has(d.id);stamps.add(d.id);unlock('firstBite');questEvent('eat',1,d.id);sfx.coin();setTimeout(sfx.eat,250);
  closeFood();spend(d.price);
  toast(`吃了<strong>${d.item}</strong>。${d.eat}`+(first?`<br>集章 +1（${stamps.size}/${FOODS.length}）`:''));
  if(first&&FOODS.every(f=>stamps.has(f.id)))setTimeout(()=>{unlock('gourmet');sfx.win();toast(`${FOODS.length} 攤全部吃過！你是<strong>月光夜市美食家</strong>。`);if(ui.onAllStamps)setTimeout(ui.onAllStamps,1500);},1200);
});
function openStamp(){
  panel='stamp';$('#stampPanel').hidden=false;sync();
  $('#stampGrid').innerHTML=FOODS.map(f=>`<div class="stamp${stamps.has(f.id)?' got':''}">${f.item}</div>`).join('');
  const allDone=FOODS.every(f=>stamps.has(f.id));$('#fwBtn').hidden=!allDone;
  $('#stampSays').textContent=allDone?`${FOODS.length} 攤全吃過了，你是月光夜市美食家。`:`${FOODS.length} 攤都吃過，就是月光夜市美食家。還差 ${FOODS.length-stamps.size} 攤。`;
}
function closeStamp(){panel=null;$('#stampPanel').hidden=true;sync();}
$('#stampBtn').addEventListener('click',()=>{if(started&&!panel)openStamp();});
function openAch(){
  panel='ach';$('#achPanel').hidden=false;$('#achReset').hidden=false;$('#achConfirm').hidden=true;sync();
  const n=ACHIEVEMENTS.filter(a=>ach[a.id]).length;
  $('#achSays').textContent=`已解鎖 ${n} / ${ACHIEVEMENTS.length}。進度會自動存在這台裝置的瀏覽器裡。`;
  const q=ensureQuest();
  $('#questList').innerHTML=q.ids.map(id=>{const d=QUESTS.find(x=>x.id===id);const p=q.prog[id]||0,ok=q.done.includes(id);
    return`<li class="quest${ok?' got':''}"><span class="qc">${ok?'✔':''}</span><span class="qt">${d.text}</span><span class="qp">${ok?'+$'+QUEST_REWARD:(d.goal>1?(d.ev==='prize'?'$':'')+p+' / '+(d.ev==='prize'?'$':'')+d.goal:'未完成')}</span></li>`;}).join('');
  $('#achList').innerHTML=ACHIEVEMENTS.map(a=>`<li class="ach${ach[a.id]?' got':''}"><span class="ai">${ach[a.id]?a.icon:'🔒'}</span><span><b>${a.name}</b><small>${a.desc}${a.id==='allRides'?`（${stats.rides.length}/5）`:a.id==='patron'?`（${stats.tips.length}/3）`:a.id==='rich'?`（$${Math.min(stats.earned,1000)}/1000）`:''}</small></span></li>`).join('');
}
function closeAch(){panel=null;$('#achPanel').hidden=true;sync();}
$('#achBtn').addEventListener('click',()=>{if(started&&!panel)openAch();});
$('#questBtn').addEventListener('click',()=>{if(started&&!panel)openAch();});
$('#achClose').addEventListener('click',closeAch);
$('#achReset').addEventListener('click',()=>{$('#achReset').hidden=true;$('#achConfirm').hidden=false;$('#achNo').focus();});
$('#achNo').addEventListener('click',()=>{$('#achReset').hidden=false;$('#achConfirm').hidden=true;});
$('#achYes').addEventListener('click',()=>{coins=300;stamps=new Set();ach={};stats={earned:0,rides:[],tips:[],plays:0};quest=null;save();refreshHud();openAch();toast('進度已重新開始，錢包回到 <strong>$300</strong>。');});
$('#stampClose').addEventListener('click',closeStamp);
$('#fwBtn').addEventListener('click',()=>{closeStamp();if(ui.onAllStamps)ui.onAllStamps();});
$('#muteBtn').addEventListener('click',()=>{muted=!muted;try{if(muted&&window.speechSynthesis)speechSynthesis.cancel();}catch(e){}if(master)master.gain.value=muted?0:.7;$('#muteBtn').textContent='聲音：'+(muted?'關':'開');});

/* ---------------- 小遊戲框架 ---------------- */
const mgC=$('#mgCanvas'),mgX=mgC.getContext('2d');
let mg=null,mgW=0,mgH=0,mgDef=null,mgState='intro',mgEndT=0;
function mgResize(){const d=Math.min(devicePixelRatio,2);mgW=innerWidth;mgH=innerHeight;mgC.width=mgW*d;mgC.height=mgH*d;mgX.setTransform(d,0,0,d,0,0);}
const GAME_INFO={
  goldfish:{title:'撈金魚',rules:['按住滑鼠或手指，紙網就會放進水裡。','移到魚的正下方再放開，就把魚撈起來。','紙網泡越久、動越快越容易破，大魚也比較重。','紙網破了就結束。一條魚 15 元，金魚 120 元。']},
  rings:{title:'套圈圈',rules:['在畫面上往上滑，把圈圈丟出去。','滑得越快丟得越遠，往左右斜滑可以調方向。','圈圈要整個套進瓶口才算。','前排 $10、往後 $20、$40，最後一排 $80。共 8 個圈。']},
  darts:{title:'射氣球',rules:['移動滑鼠或手指瞄準，放開就射出飛鏢。','準心會跟著手晃，抓好時機再放。','一顆氣球 8 元，金色氣球 30 元。','一共 10 支飛鏢。']},
  ninegrid:{title:'九宮格',rules:['移動滑鼠或手指瞄準，放開就丟出一顆球。','準心會跟著手晃，抓時機再放手。','打倒一格 $5，連成一條線（橫、直、斜）再加 $20。','九格全倒再送 $100。共 9 顆球。']},
  pachinko:{title:'彈珠台',rules:['按住蓄力，放開就把彈珠打出去。','力道不夠會掉回來（不扣彈珠），太大會衝到最左邊。','彈珠在釘子間彈跳，最後落進底下的洞。','洞的分數從 $0 到 $30，力道三到七成最容易落進中間。共 10 顆彈珠。']},
  claw:{title:'夾娃娃機',rules:['移動滑鼠或手指移動爪子，放開（點一下）就下爪。','每次有 15 秒可以瞄準，時間到會自動下爪。','爪子對準娃娃正上方最容易夾到，提起來時還是可能滑掉。','送進右前方的出口才算，每隻換 $45。一局 2 次機會。']},
  pusher:{title:'推幣機',rules:['付 $50 換 20 枚代幣。','左右移動決定投幣位置，點一下（手機放開）投下一枚。','推板會把金幣往前推，掉進前方出口就贏回代幣；從兩側掉下去就沒了。','每第 15 枚是紅金幣，推下來一次贏 10 枚。','隨時按上方「結算」，手上代幣每枚換 $2.5。']}
};
function openGame(def){
  mgDef=def;panel='game';$('#prompt').hidden=true;$('#bubble').hidden=true;$('#gamePanel').hidden=false;mgResize();sync();
  const f3=ui.games3d&&ui.games3d[def.game];
  mg=f3?f3():{goldfish:GoldfishGame,rings:RingGame,darts:DartGame}[def.game]();mg.init(mgW,mgH);mg._fresh=true;
  $('#gamePanel').style.background=mg.is3d?'transparent':'';$('#hud').style.visibility='hidden';$('#hint').style.visibility='hidden';mgX.clearRect(0,0,mgW,mgH);
  $('#mgTitle').textContent=def.name;showIntro();
}
function showIntro(){
  mgState='intro';const info=GAME_INFO[mgDef.game];const card=$('#mgCard');card.hidden=false;
  const can=coins>=mgDef.price;
  card.innerHTML=`<h2>${info.title}</h2><p class="says">老闆：「${pick(mgDef.lines)}」</p><ul class="rules">${info.rules.map(r=>`<li>${r}</li>`).join('')}</ul>
   <div class="row-btns"><button class="btn-plain" id="mgLeave">離開</button><button class="btn-red" id="mgGo" ${can?'':'disabled'}>${can?`付 $${mgDef.price} 開始`:'錢不夠'}</button></div>`;
  $('#mgLeave').onclick=closeGame;$('#mgGo').onclick=startGame;$('#mgStatus').textContent='';
  if(can)$('#mgGo').focus();
}
function startGame(){
  if(coins<mgDef.price)return;spend(mgDef.price);sfx.coin();
  if(!mg._fresh)mg.init(mgW,mgH);mg._fresh=false;mg.start();mgState='play';$('#mgCard').hidden=true;
  $('#mgCash').hidden=!mg.cashout;
}
function showResult(){
  mgState='result';$('#mgCash').hidden=true;const r=mg.result();checkGame(mgDef.game,r);if(r.prize>0){earn(r.prize);sfx.win();}else sfx.sad();
  const card=$('#mgCard');card.hidden=false;const can=coins>=mgDef.price;
  card.innerHTML=`<h2>${r.title}</h2><p class="result-num">${r.prize>0?'+$'+r.prize:'$0'}</p><p class="says">${r.msg}</p>
   <div class="row-btns"><button class="btn-plain" id="mgLeave">離開</button><button class="btn-red" id="mgGo" ${can?'':'disabled'}>${can?`再玩一次 $${mgDef.price}`:'錢不夠'}</button></div>`;
  $('#mgLeave').onclick=closeGame;$('#mgGo').onclick=startGame;
}
function closeGame(){if(mg&&mg.dispose)mg.dispose();$('#hud').style.visibility='';$('#hint').style.visibility='';panel=null;$('#gamePanel').hidden=true;$('#mgCash').hidden=true;mg=null;mgState='intro';sync();}
$('#mgCash').addEventListener('click',()=>{if(mg&&mg.cashout&&mgState==='play')mg.cashout();});
$('#mgExit').addEventListener('click',closeGame);
function mgPos(e){return{x:e.clientX,y:e.clientY};}
mgC.addEventListener('pointerdown',e=>{if(!mg||mgState!=='play')return;mgC.setPointerCapture(e.pointerId);const p=mgPos(e);mg.down(p.x,p.y);});
mgC.addEventListener('pointermove',e=>{if(!mg)return;const p=mgPos(e);mg.move(p.x,p.y,mgState==='play');});
mgC.addEventListener('pointerup',e=>{if(!mg||mgState!=='play')return;const p=mgPos(e);mg.up(p.x,p.y);});
mgC.addEventListener('pointercancel',e=>{if(mg&&mg.cancel)mg.cancel();});
function rrect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

/* ===== 撈金魚 ===== */
function GoldfishGame(){
  let W,H,P,fish,poi,caught,over,playing,parts,t,lastT=0;
  const KINDS=[['#ff6a1f','#ffb07a'],['#ff3a2c','#ff9b8a'],['#22202a','#55505e'],['#fbf4ea','#ffb0a0'],['#ff8a2a','#ffd0a0']];
  function newFish(gold){const c=gold?['#ffd23a','#fff2a8']:pick(KINDS);
    return{x:P.x+50+Math.random()*(P.w-100),y:P.y+50+Math.random()*(P.h-100),a:rand(0,TAU),sp:rand(28,55),v:0,size:gold?17:rand(11,22),c,gold,ph:rand(0,6),turn:0,patch:c[0]==='#fbf4ea'};}
  const api={
    init(w,h){W=w;H=h;P={x:16,y:64,w:w-32,h:h-64-96};fish=[];for(let i=0;i<15;i++)fish.push(newFish(i===0));
      poi={x:W/2,y:P.y+P.h*.7,down:false,dura:100,spd:0,torn:false,r:Math.min(44,Math.max(32,W*.07))};caught=[];over=false;playing=false;parts=[];t=0;},
    start(){playing=true;},
    down(x,y){if(!playing)return;api.move(x,y,true);if(y>P.y&&y<P.y+P.h){poi.down=true;sfx.splash();ripple(poi.x,poi.y);}},
    move(x,y){const now=performance.now(),dt=Math.max(.008,(now-lastT)/1000);lastT=now;
      const d=Math.hypot(x-poi.x,y-poi.y);poi.spd=Math.max(poi.spd*.5,d/dt);poi.x=clamp(x,P.x,P.x+P.w);poi.y=clamp(y,P.y,P.y+P.h);},
    up(){if(poi.down){poi.down=false;lift();}},
    cancel(){poi.down=false;},
    update(dt){
      t+=dt;
      for(const f of fish){
        f.ph+=dt*(5+f.v*.08);
        const dx=f.x-poi.x,dy=f.y-poi.y,dist=Math.hypot(dx,dy);
        if(poi.down&&dist<140&&playing){f.a=lerpAngle(f.a,Math.atan2(dy,dx),dt*(f.gold?6:3.5));f.v+=(f.sp*(f.gold?2.8:2)-f.v)*dt*4;}
        else{f.turn+=(Math.random()-.5)*dt*4;f.turn*=.97;f.a+=f.turn*dt;f.v+=(f.sp-f.v)*dt*2;}
        const m=40,cx=P.x+P.w/2,cy=P.y+P.h/2;
        if(f.x<P.x+m||f.x>P.x+P.w-m||f.y<P.y+m||f.y>P.y+P.h-m)f.a=lerpAngle(f.a,Math.atan2(cy-f.y,cx-f.x),dt*3);
        f.x=clamp(f.x+Math.cos(f.a)*f.v*dt,P.x+12,P.x+P.w-12);f.y=clamp(f.y+Math.sin(f.a)*f.v*dt,P.y+12,P.y+P.h-12);
      }
      if(poi.down&&playing){poi.dura-=dt*(3.2+Math.min(poi.spd,1800)*.012);if(Math.random()<dt*3)ripple(poi.x,poi.y);if(poi.dura<=0)tear();}
      poi.spd*=Math.pow(.02,dt);
      for(const p of parts){p.t+=dt;if(p.kind==='fly'){p.x+=(p.tx-p.x)*dt*4;p.y+=(p.ty-p.y)*dt*4;}}
      parts=parts.filter(p=>p.t<p.life);
      if(over){mgEndT-=dt;}
    },
    draw(g){
      g.fillStyle='#24140f';g.fillRect(0,0,W,H);
      // 塑膠水池
      rrect(g,P.x-8,P.y-8,P.w+16,P.h+16,22);g.fillStyle='#6fc0f2';g.fill();
      rrect(g,P.x,P.y,P.w,P.h,16);const wg=g.createLinearGradient(0,P.y,0,P.y+P.h);wg.addColorStop(0,'#3aa2e8');wg.addColorStop(1,'#1460a8');g.fillStyle=wg;g.fill();
      g.save();rrect(g,P.x,P.y,P.w,P.h,16);g.clip();
      g.strokeStyle='rgba(255,255,255,.07)';g.lineWidth=3;
      for(let i=0;i<14;i++){g.beginPath();const yy=P.y+(i/14)*P.h;for(let x=P.x;x<=P.x+P.w;x+=20){g.lineTo(x,yy+Math.sin(x*.02+t*1.4+i)*8);}g.stroke();}
      for(const f of fish){g.globalAlpha=.25;drawFish(g,f.x+6,f.y+9,f.a,f.size,['#06213a','#06213a'],f.ph,false);g.globalAlpha=1;}
      for(const f of fish)drawFish(g,f.x,f.y,f.a,f.size,f.c,f.ph,f.patch,f.gold&&t);
      for(const p of parts){if(p.kind==='ripple'){g.strokeStyle=`rgba(255,255,255,${.5*(1-p.t/p.life)})`;g.lineWidth=2;g.beginPath();g.ellipse(p.x,p.y,10+p.t*80,(10+p.t*80)*.6,0,0,TAU);g.stroke();}}
      g.restore();
      // 撈到的魚（塑膠袋）
      const by=H-88;g.fillStyle='rgba(255,255,255,.08)';rrect(g,16,by,W-32,76,14);g.fill();
      g.fillStyle='#f6ead2';g.font='700 16px "LXGW WenKai TC", sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText(`撈到 ${caught.length} 條`,30,by+38);
      caught.forEach((f,i)=>{const x=130+i*34;if(x<W-30)drawFish(g,x,by+38,-Math.PI/2+Math.sin(t*3+i)*.3,f.size*.6,f.c,t*6+i,f.patch,f.gold&&t);});
      for(const p of parts)if(p.kind==='fly')drawFish(g,p.x,p.y,p.t*8,p.f.size,p.f.c,p.t*10,p.f.patch,false);
      if(playing||over)drawPoi(g);
    },
    status(){return playing?`紙網 ${Math.max(0,poi.dura|0)}%　　撈到 ${caught.length} 條`:'';},
    get done(){return over&&mgEndT<=0;},
    result(){const g=caught.filter(f=>f.gold).length,n=caught.length-g,prize=n*15+g*120;
      return{stats:{caught:caught.length,gold:g},title:caught.length?`撈到 ${caught.length} 條！`:'紙網破了…',prize,
        msg:g?'連金魚都撈到了，老闆臉都綠了。':caught.length>=5?'手很穩喔，老闆說你是高手。':caught.length?'不錯喔，慢慢移動紙網會撐更久。':'紙網放進水裡別動太快，等魚游過來再撈。'};}
  };
  function ripple(x,y){parts.push({kind:'ripple',x,y,t:0,life:.8});}
  function lift(){
    let best=null,bd=1e9;for(const f of fish){const d=Math.hypot(f.x-poi.x,f.y-poi.y);if(d<poi.r*.85&&d<bd){bd=d;best=f;}}
    if(!best){poi.dura-=3;sfx.drip();return;}
    const cost=best.size*1.75*(best.gold?1.3:1);
    if(poi.dura>cost*.9){poi.dura-=cost*.55;fish.splice(fish.indexOf(best),1);caught.push(best);sfx.splash();setTimeout(sfx.coin,120);
      parts.push({kind:'fly',f:best,x:poi.x,y:poi.y,tx:130+(caught.length-1)*34,ty:H-50,t:0,life:.6});
      if(!fish.length){playing=false;over=true;mgEndT=1;}}
    else{best.v=best.sp*3;tear();}
  }
  function tear(){poi.torn=true;poi.down=false;over=true;playing=false;mgEndT=1.4;sfx.tear();}
  function drawPoi(g){
    const {x,y,r}=poi;g.save();
    g.strokeStyle='#ff5aa0';g.lineCap='round';g.lineWidth=9;g.beginPath();g.moveTo(x+r*.7,y+r*.7);g.lineTo(x+r*2.2,y+r*2.4);g.stroke();
    g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=poi.down?'rgba(255,255,255,.28)':'rgba(255,255,255,.62)';
    if(poi.torn){g.save();g.clip();g.fill();g.globalCompositeOperation='destination-out';g.beginPath();g.moveTo(x-r*.5,y-r*.2);g.lineTo(x+r*.1,y-r*.6);g.lineTo(x+r*.6,y+r*.1);g.lineTo(x+r*.2,y+r*.5);g.lineTo(x-r*.4,y+r*.4);g.closePath();g.fill();g.restore();}
    else g.fill();
    if(!poi.torn&&poi.dura<65){g.strokeStyle='rgba(120,120,120,.6)';g.lineWidth=1.5;const k=Math.ceil((65-poi.dura)/12);
      for(let i=0;i<k;i++){const a=i*2.3;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*r*.8,y+Math.sin(a)*r*.8);g.stroke();}}
    g.strokeStyle='#ff5aa0';g.lineWidth=5;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();g.restore();
  }
  return api;
}
function drawFish(g,x,y,a,L,c,ph,patch,shine){
  g.save();g.translate(x,y);g.rotate(a);const Wd=L*.48,w=Math.sin(ph)*.5;
  if(shine){g.shadowColor='#ffe066';g.shadowBlur=14+Math.sin(shine*6)*6;}
  g.fillStyle=c[1];g.beginPath();g.moveTo(-L*.65,0);g.quadraticCurveTo(-L*1.2,-Wd*1.2+w*L*.3,-L*1.55,-Wd*1.3+w*L*.6);g.quadraticCurveTo(-L*1.15,w*L*.3,-L*1.55,Wd*1.3+w*L*.6);g.quadraticCurveTo(-L*1.2,Wd*1.2+w*L*.3,-L*.65,0);g.fill();
  g.beginPath();g.ellipse(-L*.05,-Wd*.95,L*.3,Wd*.35,-.5+w*.3,0,TAU);g.ellipse(-L*.05,Wd*.95,L*.3,Wd*.35,.5-w*.3,0,TAU);g.fill();
  g.fillStyle=c[0];g.beginPath();g.ellipse(0,0,L*.85,Wd,0,0,TAU);g.fill();g.shadowBlur=0;
  if(patch){g.fillStyle='#ff4a32';g.beginPath();g.ellipse(L*.15,-Wd*.1,L*.35,Wd*.55,.4,0,TAU);g.fill();}
  g.fillStyle='#111';g.beginPath();g.arc(L*.55,-Wd*.5,L*.09,0,TAU);g.arc(L*.55,Wd*.5,L*.09,0,TAU);g.fill();
  g.restore();
}

/* ===== 套圈圈 ===== */
function RingGame(){
  let W,H,F,cx,hy,bottles,rings,left,score,over,playing,swipe,t,pops,readyT;
  const CAMY=1.7,TOP=.32,START={x:0,y:1.0,z:1.25};
  const VALS=[10,20,40,80],ZS=[3.3,4.3,5.3,6.3],COLS={10:'#2e8b57',20:'#8b5a2b',40:'#2e6db4',80:'#d4a017'};
  const RC=['#ff3b30','#ffcc00','#34c7ff','#5cff6a'];
  const proj=(x,y,z)=>{const s=F/z;return{x:cx+x*s,y:hy+(CAMY-y)*s,s};};
  const api={
    init(w,h){W=w;H=h;cx=w/2;hy=h*.2;F=Math.min((w/2-20)*3.3/1.55,(h-150-hy)*2.6/1.7);
      bottles=[];ZS.forEach((z,r)=>{for(let i=0;i<5;i++)bottles.push({x:-1.2+i*.6+rand(-.06,.06),z:z+rand(-.08,.08),val:VALS[r],ringed:false});});
      rings=[];left=8;score=0;over=false;playing=false;swipe=null;t=0;pops=[];readyT=0;},
    start(){playing=true;},
    down(x,y){if(!playing||left<=0||readyT>0)return;swipe={x0:x,y0:y,x,y,t0:performance.now(),pts:[[x,y]]};},
    move(x,y){if(swipe){swipe.x=x;swipe.y=y;swipe.pts.push([x,y]);if(swipe.pts.length>12)swipe.pts.shift();}},
    up(x,y){
      if(!swipe)return;const s=swipe;swipe=null;
      // 只看最後一段，避免慢慢拖完再甩
      const p0=s.pts[0],dtS=Math.max(.05,Math.min(.6,(performance.now()-s.t0)/1000));
      const dy=(s.y0-y),dx=(x-s.x0);if(dy<25)return;
      const vy0=dy/dtS,vx0=dx/dtS;
      const vz=clamp(vy0/H*3.3,2.4,10),vx=clamp(vx0/W*1.5*(vz/5),-2.6,2.6),vy=1.55+vz*.33;
      rings.push({x:START.x,y:START.y,z:START.z,vx,vy,vz,state:'fly',col:RC[(8-left)%4],tilt:0});left--;readyT=.45;sfx.whoosh();
    },
    cancel(){swipe=null;},
    update(dt){
      t+=dt;if(readyT>0)readyT-=dt;
      const N=6,d=dt/N;
      for(const r of rings){
        if(r.state==='on'){r.y+=(0.06-r.y)*dt*6;continue;}
        if(r.state!=='fly')continue;
        for(let k=0;k<N&&r.state==='fly';k++){
          const py=r.y;r.vy-=9.8*d;r.x+=r.vx*d;r.y+=r.vy*d;r.z+=r.vz*d;
          for(const b of bottles){
            const dd=Math.hypot(r.x-b.x,r.z-b.z);
            if(py>=TOP&&r.y<TOP){
              if(dd<.1&&!b.ringed){b.ringed=true;r.state='on';r.x=b.x;r.z=b.z;r.y=TOP;score+=b.val;sfx.clink();setTimeout(sfx.coin,150);pops.push({x:b.x,z:b.z,txt:'+$'+b.val,t:0});break;}
              else if(dd<.21){const nx=(r.x-b.x)/(dd||1),nz=(r.z-b.z)/(dd||1);r.vx=nx*1.8+r.vx*.25;r.vz=nz*1.8+r.vz*.25;r.vy=1.4;sfx.clink();}
            }
          }
          if(r.state==='fly'&&r.y<=.02){r.y=.02;if(Math.abs(r.vy)>1.4){r.vy=-r.vy*.25;r.vx*=.45;r.vz*=.45;sfx.thunk();}else{r.state='rest';r.vx=r.vz=0;}}
          if(r.z>7.3||Math.abs(r.x)>1.9||r.z<.6){if(r.z>7.3&&r.y<1.4){r.state='lost';}else if(Math.abs(r.x)>1.9&&r.y<.4){r.state='lost';}}
          if(r.y<-1)r.state='lost';
        }
      }
      for(const p of pops)p.t+=dt;pops=pops.filter(p=>p.t<1.2);
      if(playing&&left<=0&&!rings.some(r=>r.state==='fly')){playing=false;over=true;mgEndT=1.2;}
      if(over)mgEndT-=dt;
    },
    draw(g){
      // 背板
      const back=proj(0,0,7.2).y;
      const bg=g.createLinearGradient(0,0,0,back);bg.addColorStop(0,'#3b0d1c');bg.addColorStop(1,'#6a1830');g.fillStyle=bg;g.fillRect(0,0,W,back);
      for(let i=0;i<14;i++){const x=(i+.5)*W/14,y=hy*.55+Math.sin(i*1.3)*6;g.fillStyle=['#ffd27a','#ff6a5a','#7ae0ff'][i%3];g.shadowColor=g.fillStyle;g.shadowBlur=14;g.beginPath();g.arc(x,y,5,0,TAU);g.fill();}
      g.shadowBlur=0;g.fillStyle='#1c0e0a';g.fillRect(0,back,W,H-back);
      // 桌面
      const c1=proj(-1.75,0,2.5),c2=proj(1.75,0,2.5),c3=proj(1.75,0,7.2),c4=proj(-1.75,0,7.2);
      g.fillStyle='#2f6b3a';g.beginPath();g.moveTo(c1.x,c1.y);g.lineTo(c2.x,c2.y);g.lineTo(c3.x,c3.y);g.lineTo(c4.x,c4.y);g.closePath();g.fill();
      g.strokeStyle='rgba(255,255,255,.15)';g.lineWidth=2;
      ZS.forEach((z,i)=>{const a=proj(-1.75,0,z+.5),b=proj(1.75,0,z+.5);g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
        const lp=proj(-1.62,0,z);g.fillStyle='#ffe9a8';g.font=`900 ${Math.max(11,lp.s*.14)|0}px ${SIGN_FONT}`;g.textAlign='left';g.textBaseline='middle';g.fillText('$'+VALS[i],lp.x,lp.y);});
      // 依深度排序
      const items=[];bottles.forEach(b=>items.push({z:b.z+.001,b}));rings.forEach(r=>{if(r.state!=='lost')items.push({z:r.z,r});});
      items.sort((a,b)=>b.z-a.z);
      for(const it of items){if(it.b)drawBottle(g,it.b);else drawRing(g,it.r);}
      for(const p of pops){const q=proj(p.x,.6+p.t*.4,p.z);g.globalAlpha=1-p.t/1.2;g.fillStyle='#ffe066';g.font=`900 ${Math.max(18,q.s*.22)|0}px ${SIGN_FONT}`;g.textAlign='center';g.fillText(p.txt,q.x,q.y);g.globalAlpha=1;}
      // 手上的圈
      if(playing&&left>0&&readyT<=0){const q=proj(START.x,START.y,START.z);g.strokeStyle=RC[(8-left)%4];g.lineWidth=q.s*.035;g.beginPath();g.ellipse(q.x,Math.min(q.y,H-60),q.s*.17,q.s*.17*.38,0,0,TAU);g.stroke();
        if(!swipe&&rings.length===0){g.fillStyle='rgba(246,234,210,.85)';g.font='700 18px "LXGW WenKai TC", sans-serif';g.textAlign='center';g.fillText('↑ 往上滑把圈圈丟出去',W/2,Math.min(q.y,H-60)-q.s*.17-14);}}
      if(swipe&&swipe.pts.length>1){g.strokeStyle='rgba(255,255,255,.4)';g.lineWidth=4;g.beginPath();swipe.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();}
      // 剩下的圈
      for(let i=0;i<left;i++){g.strokeStyle=RC[(8-left+i)%4];g.lineWidth=4;g.beginPath();g.ellipse(W-24-i*20,H-24,8,4,0,0,TAU);g.stroke();}
    },
    status(){return playing||over?`剩 ${left} 個圈　　獎金 $${score}`:'';},
    get done(){return over&&mgEndT<=0;},
    result(){const n=bottles.filter(b=>b.ringed).length;return{stats:{rings:n},title:n?`套中 ${n} 瓶！`:'一瓶都沒套中',prize:score,
      msg:score>=120?'後排都套得到，老闆開始緊張了。':n?'丟出去的時候手腕放輕一點，圈圈比較穩。':'滑的速度決定距離，先試試前排的瓶子。'};}
  };
  function drawBottle(g,b){
    const base=proj(b.x,0,b.z),mid=proj(b.x,.2,b.z),top=proj(b.x,TOP,b.z),s=base.s,col=COLS[b.val];
    g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.ellipse(base.x,base.y,s*.07,s*.025,0,0,TAU);g.fill();
    g.fillStyle=col;g.globalAlpha=.92;rrect(g,base.x-s*.045,mid.y,s*.09,base.y-mid.y,s*.02);g.fill();
    g.beginPath();g.moveTo(base.x-s*.045,mid.y+s*.01);g.quadraticCurveTo(base.x-s*.045,mid.y-s*.04,base.x-s*.018,mid.y-s*.05);g.lineTo(base.x-s*.018,top.y);g.lineTo(base.x+s*.018,top.y);g.lineTo(base.x+s*.018,mid.y-s*.05);g.quadraticCurveTo(base.x+s*.045,mid.y-s*.04,base.x+s*.045,mid.y+s*.01);g.fill();
    g.globalAlpha=1;g.fillStyle='rgba(255,255,255,.35)';g.fillRect(base.x-s*.03,mid.y+s*.02,s*.012,(base.y-mid.y)*.7);
    g.fillStyle='#f6ead2';g.fillRect(base.x-s*.04,mid.y+(base.y-mid.y)*.35,s*.08,(base.y-mid.y)*.3);
    if(b.ringed){g.shadowColor='#ffe066';g.shadowBlur=12;g.strokeStyle='#ffe066';g.lineWidth=2;g.beginPath();g.arc(top.x,top.y,s*.02,0,TAU);g.stroke();g.shadowBlur=0;}
  }
  function drawRing(g,r){
    const q=proj(r.x,r.y,r.z),sh=proj(r.x,0,r.z);
    if(r.state==='fly'){g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(sh.x,sh.y,q.s*.15,q.s*.05,0,0,TAU);g.fill();}
    g.strokeStyle=r.col;g.lineWidth=Math.max(2,q.s*.032);g.beginPath();g.ellipse(q.x,q.y,q.s*.17,q.s*.17*.38,0,0,TAU);g.stroke();
  }
  return api;
}

/* ===== 射氣球 ===== */
function DartGame(){
  let W,H,B,balloons,stuck,flying,left,score,over,playing,aim,t,parts,r;
  const COLS=['#ff3b30','#00c7be','#34c759','#007aff','#ff2d95','#af52de','#ff9500'];
  const api={
    init(w,h){W=w;H=h;B={x:20,y:70,w:w-40,h:h-70-160};
      const cols=clamp(Math.floor(B.w/64),5,9),rows=clamp(Math.floor(B.h/78),4,6);const cw=B.w/cols,ch=B.h/rows;r=Math.min(cw,ch)*.36;
      balloons=[];for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)balloons.push({x:B.x+cw*(i+.5)+rand(-4,4),y:B.y+ch*(j+.5)+rand(-4,4),c:pick(COLS),gold:false,alive:true,ph:rand(0,6)});
      for(let k=0;k<3;k++)pick(balloons).gold=true;
      stuck=[];flying=null;left=10;score=0;over=false;playing=false;aim={x:W/2,y:B.y+B.h/2};t=0;parts=[];},
    start(){playing=true;},
    down(x,y){aim.x=x;aim.y=y;},
    move(x,y){aim.x=x;aim.y=y;},
    up(x,y){if(!playing||flying||left<=0)return;aim.x=x;aim.y=y;const s=sway();
      flying={tx:aim.x+s.x,ty:aim.y+s.y+10,t:0,dur:.3};left--;sfx.whoosh();},
    update(dt){
      t+=dt;
      if(flying){flying.t+=dt;if(flying.t>=flying.dur){hit(flying.tx,flying.ty);flying=null;if(left<=0){playing=false;over=true;mgEndT=1.2;}}}
      for(const p of parts){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=600*dt;p.a+=p.va*dt;}
      parts=parts.filter(p=>p.t<1);
      if(over)mgEndT-=dt;
    },
    draw(g){
      g.fillStyle='#2a1810';g.fillRect(0,0,W,H);
      for(let i=0;i<H;i+=26){g.fillStyle=i/26%2?'#33201a':'#2d1b14';g.fillRect(0,i,W,26);}
      rrect(g,B.x-8,B.y-8,B.w+16,B.h+16,10);g.fillStyle='#5a3418';g.fill();
      rrect(g,B.x,B.y,B.w,B.h,6);g.fillStyle='#c8955a';g.fill();
      g.fillStyle='rgba(90,52,24,.25)';for(let i=0;i<260;i++){const x=B.x+((i*97)%B.w),y=B.y+((i*61)%B.h);g.fillRect(x,y,2,2);}
      for(const b of balloons)if(b.alive)drawBalloon(g,b);
      for(const s of stuck)drawDart(g,s.x,s.y,1,0);
      for(const p of parts){g.save();g.translate(p.x,p.y);g.rotate(p.a);g.globalAlpha=1-p.t;g.fillStyle=p.c;g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore();}
      g.globalAlpha=1;
      if(flying){const k=flying.t/flying.dur,x=W/2+(flying.tx-W/2)*k,y=H+30+(flying.ty-H-30)*k-Math.sin(k*Math.PI)*40;drawDart(g,x,y,1.8-k*.8,(flying.tx-W/2)/W*.6);}
      if(playing){const s=sway(),x=aim.x+s.x,y=aim.y+s.y;g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=2;g.beginPath();g.arc(x,y,16,0,TAU);g.moveTo(x-24,y);g.lineTo(x-8,y);g.moveTo(x+8,y);g.lineTo(x+24,y);g.moveTo(x,y-24);g.lineTo(x,y-8);g.moveTo(x,y+8);g.lineTo(x,y+24);g.stroke();
        g.fillStyle='#ff3b30';g.beginPath();g.arc(x,y,2.5,0,TAU);g.fill();}
      for(let i=0;i<left;i++)drawDart(g,W-22-i*16,H-40,.7,0);
      if(playing&&left===10&&!flying){g.fillStyle='rgba(246,234,210,.85)';g.font='700 18px "LXGW WenKai TC", sans-serif';g.textAlign='center';g.fillText(isTouch?'手指拖曳瞄準，放開射出':'移動滑鼠瞄準，點一下射出',W/2,H-100);}
    },
    status(){return playing||over?`剩 ${left} 支飛鏢　　獎金 $${score}`:'';},
    get done(){return over&&mgEndT<=0;},
    result(){const n=balloons.filter(b=>!b.alive).length;return{stats:{pops:n},title:n?`射破 ${n} 顆！`:'一顆都沒破',prize:score,
      msg:n>=8?'百發百中，老闆要去補氣球了。':n?'準心晃到中間時放開最準。':'準心會晃，等它晃回中間再放手。'};}
  };
  function sway(){return{x:Math.sin(t*1.7)*16+Math.sin(t*3.3)*7,y:Math.cos(t*1.3)*13+Math.sin(t*2.9)*6};}
  function hit(x,y){
    let hitB=null;for(const b of balloons){if(!b.alive)continue;const by=b.y+Math.sin(t*1.5+b.ph)*3;if(Math.hypot(b.x-x,by-y)<r*1.05){hitB=b;break;}}
    if(hitB){hitB.alive=false;const v=hitB.gold?30:8;score+=v;sfx.pop();
      for(let i=0;i<14;i++){const a=rand(0,TAU),s=rand(80,260);parts.push({x:hitB.x,y:hitB.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-120,a:rand(0,6),va:rand(-10,10),s:rand(6,12),c:hitB.gold?'#ffd23a':hitB.c,t:0});}}
    else sfx.thunk();
    stuck.push({x,y});
  }
  function drawBalloon(g,b){
    const y=b.y+Math.sin(t*1.5+b.ph)*3,c=b.gold?'#ffd23a':b.c;
    g.strokeStyle='rgba(60,30,10,.5)';g.lineWidth=1;g.beginPath();g.moveTo(b.x,y+r*1.1);g.lineTo(b.x,y+r*1.5);g.stroke();
    const gr=g.createRadialGradient(b.x-r*.35,y-r*.4,r*.1,b.x,y,r*1.15);gr.addColorStop(0,'#fff');gr.addColorStop(.2,c);gr.addColorStop(1,shade(c));
    if(b.gold){g.shadowColor='#ffe066';g.shadowBlur=12+Math.sin(t*5)*6;}
    g.fillStyle=gr;g.beginPath();g.ellipse(b.x,y,r*.92,r*1.08,0,0,TAU);g.fill();g.shadowBlur=0;
    g.fillStyle=shade(c);g.beginPath();g.moveTo(b.x,y+r*1.02);g.lineTo(b.x-4,y+r*1.18);g.lineTo(b.x+4,y+r*1.18);g.fill();
  }
  function drawDart(g,x,y,s,rot){g.save();g.translate(x,y);g.rotate(rot);g.scale(s,s);
    g.strokeStyle='#ccc';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(0,-6);g.stroke();
    g.fillStyle='#333';g.fillRect(-2,-22,4,16);g.fillStyle='#ff3b30';g.beginPath();g.moveTo(0,-20);g.lineTo(-7,-32);g.lineTo(0,-28);g.lineTo(7,-32);g.closePath();g.fill();g.restore();}
  return api;
}
function shade(hex){const n=parseInt(hex.slice(1),16),r=(n>>16)*.55|0,g=((n>>8)&255)*.55|0,b=(n&255)*.55|0;return`rgb(${r},${g},${b})`;}

export const ui={started:false,panel:null,mgResize:()=>{if(mg)mgResize();}};
ui.toast=toast;
ui.isMuted=()=>muted;
ui.sfx=sfx;
ui.trySpend=n=>{if(coins<n){toast('錢不夠了，先去吃點東西或玩遊戲賺一點吧。');return false;}spend(n);sfx.coin();return true;};
ui.audio=()=>({AC,master});
ui.setRiding=r=>{$('#prompt').hidden=true;$('#hint').style.opacity=r?'1':'0';$('#hint').textContent=r?(isTouch?'拖曳畫面四處看・按「下車」離開':'拖曳轉頭四處看・按 E 或「下車」離開'):$('#hint').textContent;};
function sync(){ui.started=started;ui.panel=panel;}
ui.interact=id=>{interact(id);};
ui.rideDone=rideDone;
ui.hasStamp=id=>stamps.has(id);
/* ---------------- 拍照模式 ---------------- */
let photoUrl=null,photoBlob=null,photoName='',dlApi=null;
// 在 artifact 檢視器裡一般下載連結會被擋，改用平台的 downloads；其他地方（GitHub Pages）用一般連結
try{if(window.claude&&window.claude.use)window.claude.use('downloads').then(d=>{dlApi=d;},()=>{});}catch(e){}
function stampText(){const d=new Date(),z=n=>String(n).padStart(2,'0');return{label:`${d.getFullYear()}/${z(d.getMonth()+1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`,file:`moon-night-market-${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.png`};}
ui.photo=src=>{
  // 必須在 WebGL 畫完的同一個畫格內 drawImage，所以這段是同步的
  const W=src.width,H=src.height,pad=Math.round(Math.max(12,W*0.018)),strip=Math.round(Math.max(40,H*0.08));
  const c=document.createElement('canvas');c.width=W+pad*2;c.height=H+pad+strip;const g=c.getContext('2d');
  g.fillStyle='#f6ead2';g.fillRect(0,0,c.width,c.height);g.drawImage(src,pad,pad,W,H);
  const st=stampText(),fs=Math.round(strip*0.42);
  g.fillStyle='#b3261e';g.font=`700 ${fs}px "Noto Serif TC", serif`;g.textBaseline='middle';g.fillText('月光夜市',pad,pad+H+strip/2);
  g.fillStyle='#5a4636';g.font=`${Math.round(fs*0.8)}px "LXGW WenKai TC", sans-serif`;g.textAlign='right';g.fillText(st.label,pad+W,pad+H+strip/2);
  try{noise(.08,.25,3000,.7);tone(1800,.05,'square',.04,0,.02);}catch(e){}
  const flash=$('#photoFlash');flash.hidden=false;flash.style.animation='none';void flash.offsetWidth;flash.style.animation='';setTimeout(()=>{flash.hidden=true;},450);
  const done=blob=>{
    if(!blob){toast('這次沒拍成功，再試一次看看。');return;}
    if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=URL.createObjectURL(blob);photoBlob=blob;photoName=st.file;
    $('#photoImg').src=photoUrl;const a=$('#photoSave');a.href=photoUrl;a.download=st.file;
    panel='photo';$('#photoPanel').hidden=false;$('#prompt').hidden=true;sync();unlock('photo');
  };
  if(c.toBlob)c.toBlob(done,'image/png');else{fetch(c.toDataURL('image/png')).then(r=>r.blob()).then(done,()=>done(null));}
};
function closePhoto(){panel=null;$('#photoPanel').hidden=true;sync();}
$('#photoBtn').addEventListener('click',()=>{if(started&&!panel&&ui.onPhoto)ui.onPhoto();});
$('#photoClose').addEventListener('click',closePhoto);
$('#photoSave').addEventListener('click',e=>{
  if(!dlApi||!photoBlob)return; // 交給一般下載連結
  e.preventDefault();
  dlApi.save({filename:photoName,data:photoBlob}).then(()=>toast('照片存好了。'),err=>{
    const c=err&&err.code;if(c==='declined')return;
    if(c==='rate_limited')toast('存檔視窗已經開著，稍等一下再試。');
    else toast('這裡沒辦法直接存檔，請在照片上按右鍵（手機長按）另存。');
  });
});
$('#photoAgain').addEventListener('click',()=>{closePhoto();if(ui.onPhoto)setTimeout(ui.onPhoto,60);});
ui.tipped=tipped;
ui.setPrompt=s=>{
  near=s;const pr=$('#prompt');
  if(s){pr.hidden=false;$('#promptName').textContent=s.name;$('#actText').textContent=s.type==='food'?`點一份（$${s.price}）`:s.type==='ride'?`搭乘（$${s.price}）`:s.type==='tip'?`打賞（$${s.price}）`:`玩${s.name}（$${s.price}）`;$('#actBtn').querySelector('kbd').hidden=isTouch;}
  else pr.hidden=true;
};
ui.bubble=(text,x,y)=>{const b=$('#bubble');if(!text){b.hidden=true;return;}b.hidden=false;b.textContent=text;b.style.left=x+'px';b.style.top=(y-6)+'px';};
ui.game3d=()=>mg&&mg.is3d?mg:null;
ui.mgTick=dt=>{
  if(!mg)return;
  if(mg.is3d){if(mgState==='play'){mg.update(dt);if(mg.done)showResult();}else mg.update(dt*0.6);$('#mgStatus').textContent=mg.status();return;}
  if(mgState==='play'){mg.update(dt);if(mg.done)showResult();}else mg.update(dt*0.5);
  mg.draw(mgX);$('#mgStatus').textContent=mg.status();
};
addEventListener('keydown',e=>{if(e.code==='Escape'){if(panel==='food')closeFood();else if(panel==='stamp')closeStamp();else if(panel==='ach')closeAch();else if(panel==='photo')closePhoto();else if(panel==='game')closeGame();}});
export function initUI(opt){
  refreshHud();
  const qb=$('#qualityBtn');qb.textContent='畫質：'+(opt.qLabel||(opt.high?'高':'低'));qb.onclick=()=>opt.onQuality();
  if(isTouch){$('#ctrlText').innerHTML='左下搖桿走路，右半邊拖曳轉頭<br>走到攤位前按按鈕跟老闆互動';$('#hint').textContent='左下搖桿走路　右邊拖曳轉頭';}
  $('#startBtn').addEventListener('click',()=>{
    started=true;sync();$('#start').hidden=true;audioInit();if(AC&&AC.state==='suspended')AC.resume();
    if(isTouch){const j=$('#joy');j.hidden=false;}
    setTimeout(()=>{$('#hint').style.opacity='0';},9000);
    if(!stamps.size)setTimeout(()=>toast('歡迎來到<strong>月光夜市</strong>！走到攤位前面就能點餐或玩遊戲。'),600);
    {const q=ensureQuest();if(q.done.length<q.ids.length)setTimeout(()=>toast(`今天有 <strong>${q.ids.length-q.done.length} 個任務</strong>可以做，點左上「任務」看看。`),stamps.size?900:4600);}
  });
  if(window.claude&&window.claude.hot&&window.claude.hot.snapshot){try{window.claude.hot.snapshot(snap);}catch(e){}}
}
