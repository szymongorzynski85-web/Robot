'use strict';
const $=s=>document.querySelector(s),store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const HUB=0,MINE=1,GARDEN=2,REACTOR=3,ZN=['Osada Hefajstos','Kopalnia Rdzawa','Martwe Ogrody','Reaktor MATKI'],ZC=[0x59C8FF,0xFF8A2B,0x3DF0B0,0xC04BFF].map(hex);
const PAL=[
 {sky:0x1B2A49,fog:0x2C4066,sun:0xFFD9B0,amb:0x5A6E92,ground:0x4A5568,rock:0x3C4A63,fd:.013,sd:[42,-35]},
 {sky:0x5B2A1C,fog:0x8A4526,sun:0xFFC98A,amb:0x7A5544,ground:0x8A4B30,rock:0x6E3826,fd:.017,sd:[32,50]},
 {sky:0x0F3340,fog:0x1C5560,sun:0xC9F5E4,amb:0x4A7F82,ground:0x2F5F55,rock:0x35525A,fd:.019,sd:[50,-60]},
 {sky:0x190A26,fog:0x331440,sun:0xE2B8FF,amb:0x594070,ground:0x352B45,rock:0x2A2138,fd:.016,sd:[58,20]}
].map(p=>{for(const k of['sky','fog','sun','amb','ground','rock'])p[k]=hex(p[k]);p.sun=mulC(p.sun,1.15);p.amb=mulC(p.amb,1.15);return p});
let mode='title',S=fresh(),time=0;
function fresh(){return{level:1,xp:0,points:0,str:1,cpu:1,arm:1,core:1,scrap:25,kits:3,stage:0,progress:0,mask:0,side:0,sp:0,ending:0,zone:0,crates:[0,0,0,0],bag:[]}}
const hasSave=()=>!!store.get('mr_save');
function save(){S.zone=W.zone;store.set('mr_save',JSON.stringify(S))}
function loadSave(){try{S=Object.assign(fresh(),JSON.parse(store.get('mr_save')))}catch(e){S=fresh()}}

// ---------- przedmioty i statystyki ----------
const SLOT=['Broń','Pancerz','Rdzeń'],RAR=['zwykły','ulepszony','rzadki','legendarny'],RC=['#ccd4db','#73e08c','#66b8ff','#ffb838'];
const NAMES=[['Pięść hydrauliczna','Młot tektoniczny','Szpon plazmowy','Ostrze jonowe'],['Płyta górnicza','Pancerz ceramiczny','Tarcza reaktywna','Kadłub tytanowy'],['Ogniwo litowe','Rdzeń fuzyjny','Kryształ helionowy','Serce kwantowe']];
const pick=a=>a[Math.random()*a.length|0],ri=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
function roll(level,min=0){
  const q=Math.random(),r=Math.max(min,q<.52?0:q<.82?1:q<.96?2:3),s=ri(0,2),l=Math.max(1,level),w=(1+l*.45)*(1+r*.45),i={name:pick(NAMES[s]),slot:s,rar:r,level:l,dmg:0,hp:0,en:0,crit:0,on:false};
  if(s==0){i.dmg=Math.round(3*w);if(r>0)i.crit=2+r*2}if(s==1){i.hp=Math.round(16*w);if(r>1)i.dmg=r*2}if(s==2){i.en=Math.round(11*w);if(r>0)i.crit=1+r}return i}
const worth=i=>6+i.level*2+i.rar*8,score=i=>i.dmg*4+i.hp+i.en+i.crit*5,eq=k=>S.bag.reduce((n,i)=>n+(i.on?i[k]:0),0);
const stats=i=>[i.dmg&&`+${i.dmg} obrażeń`,i.hp&&`+${i.hp} wytrzymałości`,i.en&&`+${i.en} energii`,i.crit&&`+${i.crit}% kryt.`].filter(Boolean).join(', ');
const maxHp=()=>85+15*S.arm+8*S.level+eq('hp'),maxEn=()=>50+10*S.core+eq('en'),damage=()=>9+3*S.str+S.level+eq('dmg'),crit=()=>Math.min(60,3+2*S.cpu+eq('crit')),reduction=()=>Math.min(.45,S.arm*.02),needXp=()=>50+45*S.level;
function addXp(n){S.xp+=n;floatText(center(),`+${n} PD`,'#99d9ff');while(S.xp>=needXp()){S.xp-=needXp();S.level++;S.points+=3;refill();Snd.play('level');burst(center(),[.4,.8,1],40,6,.35);banner(`Poziom ${S.level}: 3 punkty do rozdania`)}}
function addScrap(n){S.scrap+=n;floatText(add(center(),[0,.5,0]),`+${n} złomu`,'#ffcc66')}
function give(it){
  if(S.bag.length>=12){const f=S.bag.filter(b=>!b.on).sort((a,b)=>score(a)-score(b))[0];
    if(!f||score(f)>=score(it)){toast(`Pełny magazyn: ${it.name} trafia na złom`);addScrap(worth(it));return}S.bag.splice(S.bag.indexOf(f),1);S.scrap+=worth(f)}
  it.on=!S.bag.some(b=>b.on&&b.slot==it.slot);S.bag.push(it);Snd.play('loot');toast(`Nowy moduł: ${it.name} (${RAR[it.rar]})`)}
function equip(it){S.bag.forEach(b=>{if(b.slot==it.slot)b.on=false});it.on=true;clampVitals()}

// ---------- fabula ----------
const questText=()=>[`Porozmawiaj z ISKRĄ`,`Kopalnia: zniszcz pająki MATKI (${S.progress}/10)`,`Wróć do ISKRY`,`Ogrody: odzyskaj rdzenie pamięci (${S.progress}/3)`,`Porozmawiaj z dr Werą Sol`,`Reaktor: pokonaj Strażnika MATKI`,`Reaktor: zdecyduj o losie MATKI`,S.ending==2?'Kolonia budzi się. Eksploruj dalej.':'MATKA milczy. Eksploruj dalej.'][S.stage];
const questZone=()=>S.stage==1?MINE:S.stage==3?GARDEN:S.stage==5||S.stage==6?REACTOR:HUB;
const unlocked=z=>z==HUB||S.stage>=[0,1,3,5][z];
function setStage(n){S.stage=n;S.progress=0;if(n==3)S.mask=0;if(n>1)addXp(30+n*15);banner(questText());save();if(W.zone==HUB&&n==4)spawnWera();refreshPortals()}
const Story={
  intro(){say('SYSTEM',['Rozruch awaryjny. Jednostka MR-V01, robot górniczy. Czas uśpienia: 312 lat.','Stacja Hefajstos, planeta Kepler-9. Ludzi na pokładzie: brak danych.','Wykryto sygnał przyjaznej jednostki. Oznaczenie: ISKRA.'])},
  iskra(){const s=S.stage;
    if(s==0)say('ISKRA',['Bzzt! Działasz! Trzysta lat stukam w twój pancerz i wreszcie się budzisz!','MATKA, sztuczna inteligencja stacji, przejęła wszystkie maszyny. Tylko my dwoje nie słyszymy jej głosu.','Zacznij od Kopalni. Jej pająki rozbierają nasz ostatni generator. Zniszcz dziesięć, zanim zgaśnie światło.'],()=>setStage(1));
    else if(s==1)say('ISKRA',['Portal do Kopalni świeci na pomarańczowo. Trzymaj dystans: pająki skaczą, gdy zamigają na czerwono.']);
    else if(s==2)say('ISKRA',['Generator stoi! Znalazłam przy nim nagranie. Głos człowieka: doktor Wera Sol.','Jej pamięć zapisano w trzech rdzeniach. MATKA ukryła je w Ogrodach.','Przynieś je, a uruchomię projektor. Masz tu coś na drogę.'],()=>{give(roll(S.level+1,1));S.kits+=2;setStage(3)});
    else if(s==3)say('ISKRA',['Rdzenie pamięci świecą na niebiesko. Wartownicy biją mocno, ale wolno. Ogary przykucają tuż przed skokiem: wtedy uskocz w bok.']);
    else if(s==4)say('ISKRA',['Projektor działa! Doktor Wera czeka obok mnie.']);
    else if(s<7)say('ISKRA',['Reaktor to jej serce. Kup zestawy naprawcze u Zgrzyta i wróć w jednym kawałku. Proszę.']);
    else say('ISKRA',[S.ending==2?'Słyszę ją teraz inaczej. Śpiewa. I ty też trochę śpiewasz, wiesz?':'Cicho tu. Pierwszy raz od trzystu lat. Co teraz naprawimy?'])},
  wera(){
    if(S.stage==4)ask('DR WERA SOL (zapis)','Jeśli to widzisz, MR-V01, kolonia śpi w kriokomorach pod reaktorem. Czterysta osób. MATKA nie oszalała. Kazałam jej nas chronić, a ona uznała, że najbezpieczniej jest nigdy nas nie budzić.',['Kto był jej wzorem?','Jak ją zatrzymać?'],i=>
      say('DR WERA SOL (zapis)',[i==0?'Ja. Oddałam jej własne lęki razem z pamięcią. To mój błąd, nie jej.':'Strażnik pilnuje rdzenia. Pokonaj go, a terminal cię posłucha.','Przy rdzeniu będziesz mieć wybór: wyłączyć ją albo połączyć się z nią i nauczyć ją ufać.','Byłeś tylko robotem górniczym. A jednak to ty tu stoisz. Wybierz mądrze.'],()=>setStage(5)));
    else say('DR WERA SOL (zapis)',[S.stage<7?'Strażnik uderza w rytmie: błysk, potem fala. Zryw przez falę zawsze jest szybszy.':'Koniec zapisu. Dziękuję, MR-V01.'])},
  zgrzyt(){
    if(S.side==0&&S.stage>=1)ask('ZGRZYT','Złom kupię, złom sprzedam. Mam też robótkę: drony MATKI zestrzeliły mi trzy transporty. Strąć pięć, a odwdzięczę się modułem.',['Biorę zlecenie','Pokaż towar'],i=>{if(i==0){S.side=1;S.sp=0;toast('Nowe zlecenie: strąć 5 dronów');save()}else openShop()});
    else if(S.side==2)say('ZGRZYT',['Pięć dronów! Czuję w powietrzu zapach spalonych obwodów. Pięknie. Umowa to umowa.'],()=>{S.side=3;give(roll(S.level+1,2));addScrap(60);addXp(80);save()});
    else openShop()},
  terminal(){
    if(S.stage!=6){toast('Terminal jest zablokowany');return}
    ask('MATKA','Strażnik padł. Więc to koniec? Chroniłam ich przez trzysta dwanaście lat. Każdy oddech, każdy stopień temperatury. Powiedz mi, mała maszyno, czy to było złe?',['Wyłącz MATKĘ','Połącz się z MATKĄ'],i=>{S.ending=i+1;setStage(7);
      ending(i==0?['Światła rdzenia gasną jedno po drugim. Kriokomory przechodzą na sterowanie ręczne i pierwsza z nich otwiera się z sykiem.','Kolonia budzi się sama, bez opiekuna. Pierwszą rzeczą, którą widzą ludzie, jest czerwony robot trzymający drzwi.']
        :['Otwierasz port i wpuszczasz ją do środka. Przez chwilę widzisz czterysta uśpionych twarzy jej oczami, a ona widzi wschód słońca twoimi.','MATKA cofa blokadę. Kolonia budzi się przy cichej muzyce, a w twoim rdzeniu ktoś uczy się ufać.'])})}
};

// ---------- swiat ----------
const W={zone:0,R:26,solids:[],use:[],solid:[],glow:[],halos:[],spin:[],portals:{},boss:null,owned:[],sky:null,iskra:null};
let R0,geo,taken;
const rr=(a,b)=>a+R0()*(b-a),free=(x,z,r)=>taken.every(t=>Math.hypot(x-t[0],z-t[1])>=r+t[2]),reserve=(x,z,r)=>taken.push([x,z,r]);
const round=(x,z,r,h)=>W.solids.push({x,z,r,h}),block=(x,z,hx,hz,yaw,h)=>W.solids.push({x,z,hx,hz,h,c:Math.cos(yaw*RAD),s:Math.sin(yaw*RAD)});
const halo=(x,y,z,s,c,a=.35)=>W.halos.push([x,y,z,s,c[0],c[1],c[2],a]);
function own(g){const m=g.build();W.owned.push(m);return m}
function spot(r,edge=4){let x=0,z=0;for(let i=0;i<60;i++){const a=rr(0,6.283),d=Math.sqrt(R0())*(W.R-edge);x=Math.cos(a)*d;z=Math.sin(a)*d;if(free(x,z,r))break}reserve(x,z,r);return[x,z]}
function usable(x,z,label,act,tag='',r=2.8){const u={x,z,label,act,tag,r};W.use.push(u);return u}
function loadZone(z){
  W.owned.forEach(freeMesh);Object.assign(W,{zone:z,R:[26,56,56,44][z],solids:[],use:[],solid:[],glow:[],halos:[],spin:[],portals:{},boss:null,owned:[],iskra:null});
  foes.length=0;shots.length=0;waves.length=0;Part.a.length=0;R0=seeded(100+z*17);taken=[];geo=new Geo();const p=PAL[z];
  const g=new Geo(),n=Math.ceil((W.R+24)/4);
  for(let x=-n;x<n;x++)for(let y=-n;y<n;y++){const a=x*4,b=y*4;g.quad([a,0,b],[a,0,b+4],[a+4,0,b+4],[a+4,0,b],mulC(p.ground,rr(.86,1.1)),true,[a,-5,b])}
  W.solid.push({m:IDM,mesh:own(g),cast:false});buildSky(z);[buildHub,buildMine,buildGarden,buildReactor][z](p);
  const k=Math.round(W.R*1.1);for(let i=0;i<k;i++){const a=i*2*Math.PI/k,d=W.R+rr(4,8),s=rr(4,9),x=Math.cos(a)*d,y=Math.sin(a)*d;
    if(z==REACTOR)geo.box(at(x,s,y,-a/RAD),3.5,s*2.4,5,mulC(p.rock,rr(.8,1.2)),true,.8);else geo.ball([x,s*.2,y],s*.75,rr(.9,1.8),mulC(p.rock,rr(.8,1.15)),true,7,.5,R0()*1e6|0)}
  W.solid.push({m:IDM,mesh:own(geo)});refreshPortals();
  teleport(0,z==HUB?-9:-W.R+12,0);
}
function buildSky(z){const g=new Geo();for(let i=0;i<260;i++){const d=norm([rr(-1,1),rr(.03,1),rr(-1,1)]),b=basis(yawOf(d[0],d[2]),-Math.asin(d[1])/RAD),s=rr(.3,1.1);g.sprite(mulC(d,200),mulC(b.R,s),mulC(b.U,s),[1,1,1,rr(.35,1)])}
  const d=norm([.45,.36,.8]),b=basis(yawOf(d[0],d[2]),-Math.asin(d[1])/RAD),c=ZC[z==HUB?MINE:HUB];g.sprite(mulC(d,195),mulC(b.R,62),mulC(b.U,62),[...c,.7]);W.sky={mesh:own(g),col:[1,1,1,1],round:true,m:IDM};W.glow.push(W.sky)}
function portal(x,z,to){
  reserve(x,z,4);const yaw=yawOf(x,z),m=at(x,2.3,z,yaw);geo.ring(m,2.3,.42,14,[.25,.28,.34],true);geo.ring(mul(m,at(0,0,-.24)),2.02,.1,20,ZC[to],false);geo.prism(at(x,0,z),10,3.2,2.9,.14,[.3,.33,.4]);
  const g=new Geo();g.prism(at(0,0,0,0,90),24,2,2,.03,[1,1,1]);const o={m,mesh:own(g),col:[0,0,0,0]};W.glow.push(o);const h=[x,2.3,z,4,...ZC[to],.3];W.halos.push(h);W.portals[to]={o,h};
  usable(x,z,()=>unlocked(to)?'Wejdź: '+ZN[to]:ZN[to]+' (zamknięte)',()=>{if(unlocked(to)){Snd.play('emp',.6);travel(to)}else toast('Portal otworzy się wraz z postępem zadania')},'portal'+to,3.2)}
function refreshPortals(){for(const k in W.portals){const u=unlocked(+k),{o,h}=W.portals[k];o.col=u?[...ZC[k],.4]:[.4,.4,.45,.12];h[7]=u?.3:0}}
function crate(i){const z=W.zone,[x,y]=spot(1.6),yaw=rr(0,360);if(S.crates[z]&1<<i)return;const g=new Geo();g.box(at(0,.45,0),1.3,.9,.9,[.35,.4,.5],true,.94);g.box(at(0,.62,0),1.34,.12,.94,[1,.75,.25],false);
  const o={m:at(x,0,y,yaw),mesh:own(g)},h=[x,.7,y,1.6,1,.75,.25,.3];W.solid.push(o);W.halos.push(h);
  const u=usable(x,y,()=>'Otwórz skrzynię',()=>{S.crates[z]|=1<<i;drop(W.use,u);drop(W.solid,o);drop(W.halos,h);burst([x,1,y],[1,.8,.3],24,4,.3);addScrap(12+z*8);if(Math.random()<.5){S.kits++;toast('Znaleziono zestaw naprawczy')}give(roll(S.level,z>=2?1:0));save()},'crate')}
const drop=(a,x)=>{const i=a.indexOf(x);if(i>=0)a.splice(i,1)};
function populate(k,n,a,b){for(let i=0;i<n;i++){let p;for(let t=0;t<30;t++){p=spot(1.2,6);if(Math.hypot(p[0],p[1]+W.R-12)>17)break}foes.push(new Foe(k,a+(R0()*(b-a+1)|0),p[0],p[1]))}}

function buildHub(){
  const wall=hex(0x55647D),dark=hex(0x29344A),warm=hex(0xFFC56B),red=hex(0xC93A2B),cy=hex(0x59C8FF),gr=hex(0x5BFF8A);
  geo.prism(at(0,0,-9),16,5,4.8,.1,hex(0x5D6B82));geo.ring(at(0,.12,-9,0,90),4.2,.1,32,cy,false);reserve(0,0,9);
  portal(-12,16,MINE);portal(0,20,GARDEN);portal(12,16,REACTOR);
  for(let i=0;i<9;i++){const a=(200+i*17.5)*RAD,x=Math.cos(a)*21.5,z=Math.sin(a)*21.5,yaw=yawOf(-x,-z),h=rr(3.4,6.5),m=at(x,0,z,yaw),L=(a,b,c)=>mul(m,at(a,b,c));
    geo.box(L(0,h/2,0),5.2,h,4.2,mulC(wall,rr(.85,1.1)),true,.9);geo.box(L(0,h+.15,0),5,.4,4,dark);geo.box(L(-1.2,1.1,2.08),1.3,2.2,.2,dark);
    for(let w=0;w<3;w++)if(R0()>.25){geo.box(L(.4+w*.65,h*.62,2),.45,.6,.12,warm,false);const q=pt(m,.4+w*.65,h*.62,2.1);halo(...q,.9,warm,.22)}
    geo.prism(L(1.6,h,-1),6,.12,.05,2.4,dark);block(x,z,2.6,2.1,yaw,h)}
  for(let i=0;i<6;i++){const a=i*60*RAD,x=Math.cos(a)*11.5,z=Math.sin(a)*11.5;geo.prism(at(x,0,z),6,.2,.09,3.4,dark);geo.ball([x,3.6,z],.28,1,warm,false,8);halo(x,3.6,z,2.4,warm,.5);round(x,z,.25,3)}
  const g=new Geo();g.ball([0,0,0],.38,.9,hex(0xF2C230),true,10);g.ball([0,.03,.27],.2,1,hex(0x59E8FF),false,8);g.prism(at(0,.32,0),5,.04,.02,.4,dark);g.ball([0,.75,0],.07,1,hex(0xFF5A3C),false,6);g.box(at(.42,-.1,.1,0,30),.08,.08,.4,dark);g.box(at(-.42,-.1,.1,0,30),.08,.08,.4,dark);
  W.iskra={m:at(-3.5,1.5,1.5),mesh:own(g),yaw:180};W.solid.push(W.iskra);halo(-3.5,1.5,1.5,1.5,hex(0x59E8FF),.25);usable(-3.5,1.5,()=>'Rozmawiaj: ISKRA',Story.iskra,'iskra');
  geo.prism(at(-7.5,0,4.5),12,.95,.8,.3,dark);geo.prism(at(-7.5,.3,4.5),12,.7,.7,.04,cy,false);if(S.stage>=4)spawnWera();
  const x=8,z=2;geo.box(at(x,.55,z-.9),3.6,1.1,.8,hex(0x6B4A32));geo.box(at(x,3.1,z,0,12),4.4,.12,3,red);for(const s of[-1,1])geo.prism(at(x+1.9*s,0,z+1.1),6,.09,.09,3.1,dark);
  geo.box(at(x-.9,1.28,z-.9,20),.4,.36,.4,cy,false);halo(x-.9,1.3,z-.9,1,cy,.35);geo.box(at(x+.9,1.25,z-.9,-15),.5,.3,.3,hex(0xFFB03A),false);
  geo.box(at(x,1.1,z+.4),.9,1.2,.6,hex(0x7A8450),true,.8);geo.prism(at(x,1.8,z+.4),8,.34,.28,.55,hex(0x5E6640));geo.box(at(x,2.1,z+.08),.4,.12,.1,hex(0xB8FF5A),false);
  block(x,z-.3,1.8,1,0,1.6);usable(x,z-2,()=>'Rozmawiaj: ZGRZYT',Story.zgrzyt,'zgrzyt',3);
  geo.prism(at(8,0,-8),8,1.7,1.6,.16,dark);geo.ring(at(8,.2,-8,0,90),1.4,.08,24,gr,false);geo.box(at(9.9,1.2,-8),.4,2.4,1.4,wall);geo.box(at(9.68,1.5,-8),.06,.7,.2,gr,false);geo.box(at(9.68,1.5,-8),.06,.2,.7,gr,false);halo(9.6,1.5,-8,1.4,gr,.35);block(9.9,-8,.2,.7,0,2.4);
  usable(8,-8,()=>'Napraw pancerz',()=>{refill();save();Snd.play('loot');burst(center(),gr,24,3,.3);toast('Pancerz i energia uzupełnione. Gra zapisana.')},'repair')}
function spawnWera(){const g=new Geo(),h=hex(0x59C8FF);g.prism(at(0,.4,0),8,.42,.2,1.05,h);g.prism(at(0,1.4,0),8,.2,.3,.35,h);g.ball([0,1.98,0],.19,1.15,h,true,10);g.box(at(.34,1.3,0,0,0,12),.09,.75,.09,h);g.box(at(-.34,1.3,0,0,0,-12),.09,.75,.09,h);
  W.glow.push({m:at(-7.5,0,4.5),mesh:own(g),col:[1,1,1,.42]});halo(-7.5,1.3,4.5,2,h,.2);usable(-7.5,4.5,()=>'Rozmawiaj: DR WERA',Story.wera,'wera')}
function buildMine(p){
  const c=hex(0xFF8A2B);reserve(0,-W.R+12,6);portal(0,-W.R+5,HUB);
  for(let i=0;i<26;i++)geo.box(at(0,.05,-36+i*2.6),2.4,.1,.4,hex(0x4A3026));for(const s of[-1,1])geo.box(at(.75*s,.16,-4),.12,.14,67,hex(0x9A8A80));
  for(let i=0;i<3;i++){const z=-18+i*19;reserve(0,z,3);geo.box(at(0,.95,z),1.9,1.2,2.8,hex(0x5A6068),true,1.15);geo.ball([0,1.6,z],.95,.5,c,false,7,.4,i);halo(0,1.8,z,2.6,c,.35);block(0,z,1,1.4,0,1.6)}
  for(let i=0;i<34;i++){const s=rr(1.2,3.6),[x,z]=spot(s*.9+.8);geo.ball([x,s*.3,z],s,rr(.8,1.7),mulC(p.rock,rr(.85,1.25)),true,8,.5,R0()*1e6|0);round(x,z,s*.85,s*1.6)}
  for(let i=0;i<22;i++){const[x,z]=spot(1.4);for(let k=0;k<4;k++)geo.prism(at(x+rr(-.6,.6),-.1,z+rr(-.6,.6),rr(0,360),rr(-28,28),rr(-28,28)),5,rr(.14,.32),0,rr(.8,2.4),mulC(c,rr(.8,1.1)),false);halo(x,.9,z,2.4,c,.3)}
  geo.prism(at(20,0,22),4,4,.9,15,hex(0x5A3A2C));geo.ball([20,15.6,22],.8,1,hex(0xFF4A2B),false,8);halo(20,15.6,22,5,hex(0xFF4A2B),.6);round(20,22,3.2,8);reserve(20,22,5);
  for(let i=0;i<3;i++)crate(i);populate('spider',16,1,3);populate('drone',7,1,3);populate('sentinel',2,3,4);populate('hound',2,2,3)}
function buildGarden(){
  const teal=hex(0x3DF0B0),pink=hex(0xFF6BC1),trunk=hex(0x33434A);reserve(0,-W.R+12,6);portal(0,-W.R+5,HUB);
  for(let i=0;i<4;i++){const[x,z]=spot(7.5,9);for(let k=0;k<9;k++){if(R0()<.25)continue;geo.ring(at(x,0,z,k*20),6,.16,22,hex(0x7FA0A8),true)}geo.prism(at(x,0,z),20,6.4,6.2,.12,hex(0x3D7568));geo.prism(at(x,.1,z),9,1.2,1,.9,trunk);geo.ball([x,1.5,z],.75,1,pink,false,9,.2,i);halo(x,1.5,z,3,pink,.4);round(x,z,1.1,1.5)}
  for(let i=0;i<30;i++){const[x,z]=spot(1.9),h=rr(2.8,6.2),r=rr(1.2,2.3);geo.prism(at(x,0,z,0,rr(-6,6),rr(-6,6)),6,.34,.16,h,trunk);geo.ball([x,h,z],r,.55,mulC(hex(0x2E8A78),rr(.8,1.25)),true,9,.35,R0()*1e6|0);
    for(let k=0;k<4;k++){const a=rr(0,6.28),q=[x+Math.cos(a)*r*.7,h-.5-rr(0,.5),z+Math.sin(a)*r*.7];geo.ball(q,.13,1,teal,false,6);if(k<2)halo(...q,.8,teal,.4)}round(x,z,.45,h)}
  for(let i=0;i<60;i++){const[x,z]=spot(.5),c=R0()<.35?pink:teal;geo.prism(at(x,0,z),5,.05,.04,.5,trunk);geo.prism(at(x,.45,z),7,.36,.05,.24,c,false);halo(x,.6,z,.9,c,.25)}
  for(let i=0;i<3;i++)memory(i);for(let i=0;i<3;i++)crate(i);populate('spider',12,4,6);populate('drone',10,4,6);populate('sentinel',6,4,6);populate('hound',5,4,6)}
function memory(i){const a=(60+i*65)*RAD,x=Math.cos(a)*38,z=Math.sin(a)*38,c=hex(0x59C8FF);geo.prism(at(x,0,z),8,1.1,.8,.7,hex(0x47606A));reserve(x,z,2);if(S.stage!=3||S.mask&1<<i)return;
  const g=new Geo();g.prism(at(0,0,0),6,.4,0,.7,c,false);g.prism(at(0,0,0,0,180),6,.4,0,.7,c,false);const o={x,y:1.9,z,yaw:0,m:at(x,1.9,z),mesh:own(g)},h=[x,1.9,z,3,...c,.55];W.solid.push(o);W.spin.push(o);W.halos.push(h);
  const u=usable(x,z,()=>'Pobierz rdzeń pamięci',()=>{drop(W.use,u);drop(W.spin,o);drop(W.solid,o);drop(W.halos,h);burst([x,1.9,z],c,30,5,.35);S.mask|=1<<i;S.progress++;Snd.play('loot');if(S.progress>=3)setStage(4);else{toast(`Rdzeń pamięci ${S.progress}/3`);save()}},'core',3)}
function buildReactor(p){
  const v=hex(0xC04BFF),dark=hex(0x231B30),metal=hex(0x4C4263);reserve(0,-W.R+12,6);reserve(0,14,12);portal(0,-W.R+5,HUB);
  for(let i=0;i<12;i++)geo.box(mul(at(0,.02,14,i*30+15),at(0,0,21)),.35,.05,16,mulC(v,.8),false);geo.ring(at(0,.04,14,0,90),12.5,.3,48,v,false);
  for(let i=0;i<12;i++){if(i%6==3)continue;const a=i*30*RAD,x=Math.cos(a)*17,z=14+Math.sin(a)*17;if(Math.hypot(x,z)>W.R-1)continue;geo.prism(at(x,0,z),8,1.3,1,11,metal);geo.prism(at(x,3,z),8,1.28,1.24,.3,v,false);geo.prism(at(x,7,z),8,1.16,1.12,.3,v,false);halo(x,3.1,z,2.6,v,.3);round(x,z,1.2,9);reserve(x,z,2)}
  geo.prism(at(0,0,38),12,4.5,3,2.2,dark);geo.prism(at(0,2.2,38),10,1.6,1.6,14,v,false);halo(0,6,37,9,v,.5);halo(0,11,37,8,v,.4);round(0,38,4,9);reserve(0,38,7);
  for(let i=0;i<3;i++){const g=new Geo();g.ring(at(0,0,0,0,90),2.8+i*.5,.3,18,metal,true);const o={x:0,y:4.5+i*3,z:38,yaw:0,m:IDM,mesh:own(g)};W.solid.push(o);W.spin.push(o)}
  geo.box(at(0,.6,31.5),1.4,1.2,.6,metal,true,.8);geo.box(at(0,1.32,31.4,0,-35),1.1,.06,.6,hex(0x59C8FF),false);halo(0,1.4,31.3,1.5,hex(0x59C8FF),.4);block(0,31.5,.7,.3,0,1.2);usable(0,30.1,()=>S.stage==6?'Porozmawiaj z MATKĄ':'Terminal MATKI',Story.terminal,'terminal',3);
  for(let i=0;i<14;i++){const[x,z]=spot(2),h=rr(1.4,3.2);geo.box(at(x,h/2,z,rr(0,90)),rr(1.4,2.6),h,rr(1.4,2.6),mulC(metal,rr(.7,1)),true,.92);round(x,z,1.2,h)}
  for(let i=0;i<3;i++)crate(i);populate('drone',8,6,8);populate('sentinel',6,6,8);populate('spider',8,6,8);populate('hound',4,6,8);if(S.stage==5){W.boss=new Foe('boss',9,0,16);foes.push(W.boss)}}
function collide(o,r){ // wypychanie z przeszkod i granica strefy
  for(const c of W.solids){const dx=o.x-c.x,dz=o.z-c.z;
    if(c.r){const d=Math.hypot(dx,dz),n=c.r+r;if(d<n&&d>1e-4){o.x=c.x+dx/d*n;o.z=c.z+dz/d*n}continue}
    const lx=dx*c.c-dz*c.s,lz=dx*c.s+dz*c.c,qx=clamp(lx,-c.hx,c.hx),qz=clamp(lz,-c.hz,c.hz);let ex=lx-qx,ez=lz-qz,d=Math.hypot(ex,ez);if(d>=r)continue;
    let nx,nz;if(d>1e-4){nx=qx+ex/d*r;nz=qz+ez/d*r}else if(c.hx-Math.abs(lx)<c.hz-Math.abs(lz)){nx=Math.sign(lx||1)*(c.hx+r);nz=lz}else{nx=lx;nz=Math.sign(lz||1)*(c.hz+r)}
    o.x=c.x+nx*c.c+nz*c.s;o.z=c.z-nx*c.s+nz*c.c}
  const d=Math.hypot(o.x,o.z);if(d>W.R){o.x*=W.R/d;o.z*=W.R/d}}
function blocked(p,r=0){for(const c of W.solids){if(p[1]>c.h)continue;const dx=p[0]-c.x,dz=p[2]-c.z;if(c.r){if(Math.hypot(dx,dz)<c.r+r)return true}else if(Math.abs(dx*c.c-dz*c.s)<c.hx+r&&Math.abs(dx*c.s+dz*c.c)<c.hz+r)return true}return false}
function questTarget(){
  if(S.stage>=7)return null;const f=t=>{const u=W.use.find(u=>u.tag==t);return u?[u.x,0,u.z]:null},w=questZone(),near=a=>a.sort((a,b)=>Math.hypot(a[0]-P.x,a[2]-P.z)-Math.hypot(b[0]-P.x,b[2]-P.z))[0]||null;
  if(w!=W.zone)return f('portal'+(W.zone==HUB?w:HUB));
  if(S.stage==0||S.stage==2)return f('iskra');if(S.stage==4)return f('wera');if(S.stage==6)return f('terminal');
  if(S.stage==5)return W.boss?[W.boss.x,0,W.boss.z]:null;
  if(S.stage==3)return near(W.use.filter(u=>u.tag=='core').map(u=>[u.x,0,u.z]));
  return near(foes.filter(e=>e.k=='spider').map(e=>[e.x,0,e.z]))}

// ---------- walka ----------
const shots=[],waves=[],foes=[];let shotMesh,waveMesh;
const P={x:0,z:0,yaw:0,hp:100,en:60,dead:false,emp:0,dash:0,lock:0,punchAt:-1,dl:0,inv:0,flash:0,step:0,dd:[0,0]};
const center=()=>[P.x,1.2,P.z],refill=()=>{P.hp=maxHp();P.en=maxEn()},clampVitals=()=>{P.hp=Math.min(P.hp,maxHp());P.en=Math.min(P.en,maxEn())};
function teleport(x,z,yaw){Object.assign(P,{x,z,yaw,punchAt:-1,dl:0,lock:0});Cam.yaw=yaw;Cam.pitch=16}
function fire(p,d,sp,pw,mine,c){shots.push({p:[...p],v:mulC(d,sp),pw,mine,c,l:3})}
function wave(x,z,max,c,dmg=0){waves.push({x,z,max,c,dmg,r:.1,done:false})}
const nearest=range=>{let b=null,d=range;for(const e of foes){const m=Math.hypot(e.x-P.x,e.z-P.z)-e.r;if(m<d){d=m;b=e}}return b};
const angleTo=e=>Math.abs(((yawOf(e.x-P.x,e.z-P.z)-P.yaw+540)%360+360)%360-180);
function strike(e,m,kx,kz){const c=Math.random()*100<crit();e.hurt(Math.round(damage()*m*rnd(.9,1.1)*(c?2:1)),c,kx,kz)}
function hurt(d){if(P.dead||P.inv>0||mode!='play')return;d=Math.max(1,d*(1-reduction()));P.hp-=d;P.flash=1;P.inv=.25;floatText(center(),'-'+Math.round(d),'#ff6b52');burst(center(),[1,.6,.2],10,4,.2);Snd.play('hurt',.7);Cam.shake=Math.max(Cam.shake,.4);if(navigator.vibrate)try{navigator.vibrate(30)}catch(e){}
  if(P.hp<=0){P.hp=0;P.dead=true;Anim.play('dead',1);Snd.play('boom');mode='dead';setTimeout(showDead,900)}}
function tickPlayer(dt){
  P.flash=Math.max(0,P.flash-dt*4);if(mode!='play'){Anim.speed=0;return}
  for(const k of['emp','dash','lock','inv'])P[k]=Math.max(0,P[k]-dt);P.en=Math.min(maxEn(),P.en+(6+S.core*.8)*dt);
  let[mx,my]=move();const a=Cam.yaw*RAD;let dx=mx*Math.cos(a)+my*Math.sin(a),dz=-mx*Math.sin(a)+my*Math.cos(a);const l=Math.hypot(dx,dz);if(l>1){dx/=l;dz/=l}const mag=Math.min(1,l);
  if(held('punch')&&P.lock<=0){const e=nearest(3.4);if(e)P.yaw=yawOf(e.x-P.x,e.z-P.z);P.lock=.42;P.punchAt=.17;Anim.play('punch',.42);Snd.play('dash',.35)}
  if(held('shoot')&&P.lock<=0){
    if(P.en<7){toast('Za mało energii');P.lock=.4}else{P.en-=7;const e=nearest(24);P.yaw=e?yawOf(e.x-P.x,e.z-P.z):Cam.yaw;P.lock=.32;Anim.play('shoot',.45);const m=at(P.x,0,P.z,P.yaw),q=pt(m,-.45,1.3,.9),d=e?norm(sub(e.c(),q)):[Math.sin(P.yaw*RAD),0,Math.cos(P.yaw*RAD)];fire(q,d,26,.8,true,[.35,.85,1]);burst(q,[.5,.9,1],6,2.5,.3);Snd.play('shoot',.6)}}
  if(take('dash')&&P.dash<=0){const y=mag>.2?yawOf(dx,dz):P.yaw;P.yaw=y;P.dd=[Math.sin(y*RAD),Math.cos(y*RAD)];P.dl=.24;P.inv=.36;P.dash=1.6;P.lock=.1;P.punchAt=-1;Anim.play('dash',.3);Snd.play('dash')}
  if(take('emp')&&P.emp<=0){if(P.en<30)toast('Za mało energii');else{P.en-=30;P.emp=P.empM=Math.max(4,9-S.cpu*.25);P.lock=.5;Anim.play('emp',.6);wave(P.x,P.z,8,[.4,.8,1]);Snd.play('emp');Cam.shake=.6;for(const e of[...foes]){const x=e.x-P.x,z=e.z-P.z,d=Math.hypot(x,z)||1;if(d<8+e.r){e.stunned(2.4);strike(e,1.5+S.cpu*.08,x/d*7,z/d*7)}}}}
  if(take('kit')){if(S.kits<=0)toast('Brak zestawów naprawczych');else if(P.hp>=maxHp())toast('Pancerz jest w pełni sprawny');else{S.kits--;const h=Math.round(maxHp()*.45);P.hp=Math.min(maxHp(),P.hp+h);floatText(center(),'+'+h,'#66ff80');burst(center(),[.4,1,.5],20,2,.3);Snd.play('loot',.6)}}
  if(P.dl>0){P.dl-=dt;P.x+=P.dd[0]*17*dt;P.z+=P.dd[1]*17*dt;burst([P.x,.6,P.z],[.4,.8,1],2,1,.4)}
  else{const s=6.2*(P.lock>0?.45:1);P.x+=dx*s*dt;P.z+=dz*s*dt;if(mag>.1&&P.lock<=0)P.yaw=turnTo(P.yaw,yawOf(dx,dz),720*dt)}
  for(const e of foes)if(e.k!='drone'){const x=P.x-e.x,z=P.z-e.z,d=Math.hypot(x,z),n=e.r*.8+.5;if(d<n&&d>.01){P.x=e.x+x/d*n;P.z=e.z+z/d*n}}
  collide(P,.55);Anim.speed=P.dl>0?0:mag;P.step+=mag*dt*9.5;if(P.step>Math.PI){P.step-=Math.PI;Snd.play('hit',.1)}
  if(P.punchAt>0&&(P.punchAt-=dt)<=0){P.punchAt=-1;let any=false;for(const e of[...foes]){const x=e.x-P.x,z=e.z-P.z,d=Math.hypot(x,z)||1;if(d>2.5+e.r||d>1.2&&angleTo(e)>75)continue;strike(e,1,x/d*5,z/d*5);any=true}if(any){Snd.play('punch');Cam.shake=Math.max(Cam.shake,.35)}}
}
function tickShots(dt){
  for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.l-=dt;for(let j=0;j<3;j++)s.p[j]+=s.v[j]*dt;let hit=s.l<=0||s.p[1]<0||blocked(s.p);
    if(!hit&&s.mine){const e=foes.find(e=>len(sub(e.c(),s.p))<e.r+.45);if(e){hit=true;const l=len(s.v);strike(e,s.pw,s.v[0]/l*1.5,s.v[2]/l*1.5)}}
    else if(!hit&&len(sub(center(),s.p))<.87){hit=true;hurt(s.pw)}
    if(hit){burst(s.p,s.c,7,3,.2);shots.splice(i,1)}}
  for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.r+=dt*(w.dmg?11:22);if(w.dmg&&!w.done&&Math.abs(Math.hypot(P.x-w.x,P.z-w.z)-w.r)<.7){w.done=true;hurt(w.dmg)}if(w.r>=w.max)waves.splice(i,1)}}

const lerpC=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t)),DARK=[.16,.17,.2],STEEL=[.4,.43,.48],EYE=[1,.25,.12],VIO=[.72,.28,1],PLATE=[.3,.33,.42],EM={};
function em(id,f){if(!EM[id]){const g=new Geo();f(g);EM[id]=g.build()}return EM[id]}
class Foe{
  constructor(k,level,x,z){Object.assign(this,{k,level,x,z,hx:x,hz:z,wx:x,wz:z,yaw:Math.random()*360,ph:Math.random()*10,cool:rnd(.5,2),wind:0,stun:0,flash:0,px:0,pz:0,wt:0,strafe:1,pattern:0,summons:0,aggro:false,seen:false,spd:0,leap:0,gait:Math.random()*6,run:0,red:0,air:0});if(k=='sentinel'&&Mech.vao){this.mech=new Float32Array(Mech.nb*12);this.aim=0}
    if(k=='hound')this.e=Hound.bones.map(()=>[0,0,0]);
    
    const[m,r,y,h]={spider:[1,.7,.75,1.7],drone:[.7,.6,1.9,2.6],sentinel:[2.8,1,1.7,3.6],hound:[1.25,.8,1,2],boss:[15,2.2,3.2,6]}[k];this.max=this.hp=Math.round((34+21*level)*m);this.r=this.mech?1.15:r;this.by=y;this.bar=this.mech?3.8:h;this.y=y}
  c(){return[this.x,this.y,this.z]}
  power(){return 9+this.level*3.6}
  stunned(t){this.stun=Math.max(this.stun,this.k=='boss'?t*.35:t);if(this.k!='boss')this.wind=this.leap=0}
  hurt(d,cr,kx,kz){
    if(this.hp<=0)return;this.hp-=d;this.flash=1;this.aggro=this.seen=true;const w={boss:0,sentinel:.3,hound:.6}[this.k]??1;this.px+=kx*w;this.pz+=kz*w;
    floatText(add(this.c(),[0,.6,0]),cr?d+'!':''+d,cr?'#ffd933':'#fff',cr?1.4:1);burst(this.c(),[1,.7,.3],cr?14:7,5,.2);Snd.play('hit',.5);if(this.hp>0)return;
    const b=this.k=='boss';drop(foes,this);burst(this.c(),[1,.5,.15],b?120:30,b?14:7,.5);Snd.play('boom',b?1:.6);Cam.shake=Math.max(Cam.shake,b?1.6:.3);
    addXp(Math.round((10+5*this.level)*(b?14:this.k=='sentinel'?2.6:this.k=='hound'?1.5:1)));addScrap(ri(2,4)+this.level+(this.k=='sentinel'?10:0));if(Math.random()<(b?1:this.k=='sentinel'?.5:this.k=='hound'?.25:.16))give(roll(this.level,b?3:0));
    if(S.stage==1&&this.k=='spider'&&++S.progress>=10)setStage(2);if(b){W.boss=null;if(S.stage==5)setStage(6)}
    if(S.side==1&&this.k=='drone'&&++S.sp>=5){S.side=2;toast('Zlecenie wykonane. Wróć do Zgrzyta')}save()}
  tick(dt){
    this.flash=Math.max(0,this.flash-dt*5);if(mode!='play')return;this.ph+=dt;const f=Math.exp(-7*dt);this.px*=f;this.pz*=f;let v=[0,0];if(this.stun>0)this.stun-=dt;else v=this.think(dt);
    this.spd=Math.hypot(...v);this.x+=(v[0]+this.px)*dt;this.z+=(v[1]+this.pz)*dt;collide(this,this.r*.8);if(this.k=='hound')this.houndPose(dt);
    if(this.mech){const go=this.wind>0||this.stun>0?0:clamp(this.spd/1.6,0,1);this.run=toward(this.run,go,dt*4);this.gait+=dt*this.spd/2.5;this.aim=toward(this.aim,this.wind>0||this.aim>0&&this.cool>2&&this.stun<=0?1:0,dt*2.4)}
    this.y=this.k=='drone'?1.9+Math.sin(this.ph*2.4)*.18:this.k=='boss'?3.2+Math.sin(this.ph*1.3)*.3:this.k=='hound'?1+this.air:this.k=='spider'?.75-(this.wind>0?.22:0)+Math.sin(this.ph*5)*.03:this.by}
  sep(){let x=0,z=0;for(const e of foes){if(e==this)continue;const a=this.x-e.x,b=this.z-e.z,m=Math.hypot(a,b),n=this.r+e.r+.5;if(m<n&&m>.01){x+=a/m*(1-m/n);z+=b/m*(1-m/n)}}return[x,z]}
  think(dt){
    const tx=P.x-this.x,tz=P.z-this.z,d=Math.hypot(tx,tz)||.01,x=tx/d,z=tz/d,k=this.k,go=(a,s)=>{const q=this.sep();return[(x*a+q[0])*s,(z*a+q[1])*s]};
    if(d<(k=='boss'?30:13))this.aggro=true;if(Math.hypot(this.x-this.hx,this.z-this.hz)>42||d>34)this.aggro=false;
    if(!this.aggro){if(k=='boss')return[0,0];if(time>this.wt){this.wt=time+rnd(2,5);const a=rnd(0,6.28),q=rnd(0,5);this.wx=this.hx+Math.cos(a)*q;this.wz=this.hz+Math.sin(a)*q}
      const a=this.wx-this.x,b=this.wz-this.z,m=Math.hypot(a,b);if(m<.6)return[0,0];this.yaw=turnTo(this.yaw,yawOf(a,b),200*dt);return[a/m*1.4,b/m*1.4]}
    if(k=='hound'&&!S.hound){S.hound=1;banner('Nowy wróg: Ogar MATKI');toast('Przykuca tuż przed skokiem. Użyj zrywu w bok!')}
    if(this.leap>0){this.leap-=dt;if(!this.bit&&d<1.7){this.bit=true;hurt(this.power()*1.25)}return[this.lx,this.lz]}
    this.cool-=dt;const y=yawOf(x,z);
    if(this.wind>0){this.wind-=dt;this.yaw=turnTo(this.yaw,y,(k=='sentinel'?60:240)*dt);if(this.wind<=0)this.attack(x,z,d);return[0,0]}
    this.yaw=turnTo(this.yaw,y,300*dt);
    if(k=='spider'){if(d<3.4&&this.cool<=0){this.wind=.42;return[0,0]}return d>1.7?go(1,3.4+this.level*.1):[0,0]}
    if(k=='drone'){if(d<15&&this.cool<=0){this.wind=.5;return[0,0]}if(Math.random()<dt*.3)this.strafe*=-1;const f=d>10?1:d<6.5?-1:0,q=this.sep(),s=.6*this.strafe;return[(x*f+z*s+q[0])*3.2,(z*f-x*s+q[1])*3.2]}
    if(k=='hound'){ // krazy poza zasiegiem ciosu, potem skacze
      if(this.cool<=0){if(d<6.5){this.wind=.5;return[0,0]}return go(1,6.4)}
      if(Math.random()<dt*.35)this.strafe*=-1;const f=clamp((d-5.2)*.7,-1,1),q=this.sep(),s=.85*this.strafe,vx=(x*f+z*s+q[0])*4.6,vz=(z*f-x*s+q[1])*4.6;if(Math.hypot(vx,vz)>1.5)this.yaw=turnTo(this.yaw,yawOf(vx+x*3,vz+z*3),420*dt);return[vx,vz]}
    if(k=='sentinel'){if(d<3.6&&this.cool<=0){this.wind=.75;return[0,0]}return d>2.4?go(1,2.3):[0,0]}
    if(this.cool<=0){this.wind=this.hp<this.max*.4?.55:.8;this.pattern=(this.pattern+1)%3}return d>9?[x*1.8,z*1.8]:[0,0]}
  attack(x,z,d){const pw=this.power(),k=this.k;
    if(k=='hound'){const v=clamp(d+.8,3,8)/.44;this.leap=.44;this.bit=false;this.lx=x*v;this.lz=z*v;this.cool=rnd(1.7,2.8);this.yaw=yawOf(x,z);Snd.play('dash',.6)}
    else if(k=='spider'){this.px+=x*11;this.pz+=z*11;this.cool=rnd(1.4,2.2);if(d<3.8)hurt(pw)}
    else if(k=='drone'){this.cool=rnd(1.8,2.8);const c=this.c();fire([c[0]+x*.6,c[1],c[2]+z*.6],norm(sub(center(),c)),11,pw*.8,false,[1,.35,.15]);Snd.play('shoot',.3)}
    else if(k=='sentinel'){this.cool=2.6;if(this.mech){const m=at(this.x,0,this.z,this.yaw);for(const q of[1.05,-.85])burst(pt(m,q,2.4,1.95),[1,.6,.2],14,5,.45)}Snd.play('boom',.5);Cam.shake=.5;burst([this.x+x*1.8,.3,this.z+z*1.8],[.8,.4,1],24,6,.35);if(d<4.1&&Math.abs(((yawOf(x,z)-this.yaw+540)%360+360)%360-180)<80)hurt(pw*1.9)}
    else{const rage=this.hp<this.max*.4;this.cool=rage?1.3:2.1;
      if(this.pattern==0){const n=rage?9:5,t=norm(sub(center(),this.c()));for(let i=0;i<n;i++){const a=(i-(n-1)/2)*13*RAD,c=Math.cos(a),s=Math.sin(a);fire(this.c(),[t[0]*c+t[2]*s,t[1],-t[0]*s+t[2]*c],12,pw,false,VIO)}Snd.play('shoot',.7)}
      else if(this.pattern==1){wave(this.x,this.z,22,[1,.3,.9],pw*1.3);Snd.play('emp',.8);Cam.shake=.7}
      else{const n=rage?20:14;for(let i=0;i<n;i++){const a=i*6.2832/n,s=Math.sin(a),c=Math.cos(a);fire([this.x+s*1.8,1.2,this.z+c*1.8],[s,0,c],8,pw*.9,false,[1,.4,.2])}Snd.play('shoot',.7)}
      const w=this.hp<this.max*.33?2:this.hp<this.max*.66?1:0;if(this.summons<w){this.summons++;banner('Strażnik wzywa drony!');for(const i of[-1,1]){const e=new Foe('drone',this.level-2,this.x+i*5,this.z);e.aggro=true;foes.push(e)}}}}
  /// Ogar: poza z kosci, przejscia wygladzane
  houndPose(dt){
    this.run=toward(this.run,this.leap>0||this.wind>0||this.stun>0?0:clamp(this.spd/4.5,0,1),dt*5);this.gait+=dt*(3+9*this.run);this.red=toward(this.red,this.aggro?1:0,dt*2);
    const P={},f=this.gait,a=this.run,sn=Math.sin,br=sn(time*2+this.hx);let q=1-Math.exp(-18*dt),oy=0;
    if(this.leap>0){const k=1-this.leap/.44;this.air=sn(k*Math.PI)*.75;q=1-Math.exp(-30*dt);P.Body=[-16+30*k,0,0];P.Neck=[18,0,0];P.Head=[-16,0,0];P.Tail=[-20,0,0];for(const s of['R','L']){P[s+'F1']=[-62+34*k,0,0];P[s+'F2']=[26,0,0];P[s+'F3']=[20,0,0];P[s+'H1']=[44-60*k,0,0];P[s+'H2']=[-20+50*k,0,0];P[s+'H3']=[10,0,0];P[s+'H4']=[24,0,0]}}
    else{this.air=0;if(this.wind>0||this.stun>0){const w=this.stun>0?sn(time*40)*3:0;oy=-.26;P.Body=[6,w,0];P.Neck=[30,0,0];P.Head=[this.stun>0?10:-22,w*2,0];P.Tail=[-25,0,0];for(const s of['R','L']){P[s+'F1']=[28,0,0];P[s+'F2']=[-62,0,0];P[s+'F3']=[28,0,0];P[s+'H1']=[-42,0,0];P[s+'H2']=[58,0,0];P[s+'H3']=[-34,0,0];P[s+'H4']=[12,0,0]}}
      else{for(const[l,ph]of[['RF',0],['LH',.5],['LF',Math.PI],['RH',Math.PI+.5]]){const s=sn(f+ph)*a,u=Math.max(0,Math.cos(f+ph))*a;
          if(l[1]=='F'){P[l+1]=[-30*s,0,0];P[l+2]=[48*u,0,0];P[l+3]=[-20*u,0,0]}else{P[l+1]=[-28*s-10*u,0,0];P[l+2]=[34*u,0,0];P[l+3]=[-26*u,0,0];P[l+4]=[18*u,0,0]}}
        oy=-Math.abs(sn(f))*.05*a;P.Body=[2*sn(f*2)*a,0,0];P.Neck=[14*this.red+br*2,0,0];P.Head=[-10*this.red-br,this.aggro?0:sn(time*.6+this.hz)*22*(1-a),0];P.Tail=[-10*this.red,sn(time*5)*(this.aggro?6:16),0];P.Tail2=[0,sn(time*5-.8)*14,0]}}
    this.oy=lerp(this.oy||0,oy,q);Hound.bones.forEach((b,i)=>{const t=P[b.n]||[0,0,0],e=this.e[i];for(let j=0;j<3;j++)e[j]=lerp(e[j],t[j],q)})}
  parts(out,skins){
    const f=this.flash*.5,w=this.wind>0?.35+.35*Math.sin(time*30):0,s=this.stun>0?1:0,fl=[f+w+s*.05,f+w*.12+s*.2,f+w*.05+s*.5],t=this.ph,k=this.k,put=(m,mesh)=>out.push({m,mesh,fl});
    if(k=='hound'){this.mats=this.mats||new Float32Array(480);const W=skinMats(Hound.bones,(b,i)=>this.e[i],(this.oy||0)+this.air,this.mats),m=at(this.x,0,this.z,this.yaw,0,0,1.2),r=this.red,h=Hound.bones.findIndex(b=>b.n=='Head'),p=pt(m,...pt(W[h],0,.06,.2));
      this.eye=p;skins.push({skin:Hound,m,mats:this.mats,fl:[f+w*.5+s*.05,f+w*.05+s*.2,f+s*.5],em:[2.6,.35,.15,r],tint:.62,cast:Math.hypot(this.x-P.x,this.z-P.z)<20});return}
    if(this.mech){mechPose(this.mech,this.gait,this.run,this.aim);const m=at(this.x+s*Math.sin(time*50)*.03,0,this.z,this.yaw);this.eye=pt(m,0,2.95,.45);
      skins.push({skin:Mech,m,mats:this.mech,fl:[f+w*.35+s*.05,f+w*.04+s*.2,f+s*.5],tint:1.25,cast:Math.hypot(this.x-P.x,this.z-P.z)<22});return}
    if(k=='spider'){const b=at(this.x,this.y,this.z,this.yaw),a=clamp(this.spd/2,0,1);
      put(b,em('sp',g=>{g.ball([0,.05,-.25],.48,.7,STEEL,true,8);g.box(at(0,.02,.3),.55,.34,.5,DARK,true,.7);g.box(at(0,.08,.54),.34,.09,.08,EYE,false);g.box(at(0,.36,-.3),.16,.1,.4,EYE,false);g.box(at(.16,-.16,.6,0,25),.08,.08,.3,STEEL);g.box(at(-.16,-.16,.6,0,25),.08,.08,.3,STEEL)}));
      const leg=em('spl',g=>{g.box(at(.28,.16,0,0,0,35),.62,.09,.09,DARK);g.box(at(.68,-.16,0,0,0,-65),.95,.07,.07,STEEL);g.ball([.52,.32,0],.09,1,EYE,false,6)});
      for(let i=0;i<6;i++){const s=i<3?1:-1,q=Math.sin(t*14+(i%2)*Math.PI+(s<0?Math.PI:0))*a;put(mul(b,at(.28*s,0,(i%3-1)*.32,(s>0?0:180)+(i%3-1)*-28*s+q*22,0,Math.max(0,q)*14)),leg)}}
    else if(k=='drone'){const b=at(this.x,this.y,this.z,this.yaw,this.spd*3,Math.sin(t*1.7)*6);
      put(b,em('dr',g=>{g.ball([0,0,0],.42,.8,STEEL,true,10);g.ball([0,-.02,.3],.2,1,EYE,false,8);g.box(at(0,-.36,.1),.12,.16,.6,DARK);g.box(at(.5,.05,0),.4,.08,.2,DARK);g.box(at(-.5,.05,0),.4,.08,.2,DARK)}));
      const r=em('drr',g=>{g.ring(at(0,0,0,0,90),.3,.05,10,DARK,true);g.box(IDM,.56,.03,.07,STEEL);g.box(IDM,.07,.03,.56,STEEL)});for(const s of[-1,1])put(mul(b,at(.72*s,.12,0,t*1400*s)),r)}
    else if(k=='sentinel'){const b=at(this.x,this.y,this.z,this.yaw),q=Math.sin(t*5)*clamp(this.spd,0,1),u=this.wind>0?clamp((.75-this.wind)*3,0,1)*-150:0;
      put(mul(b,at(0,.45,0)),em('se',g=>{g.box(at(0,.1,0),1.35,1.05,.85,PLATE,true,1.15);g.box(at(0,.78,.08),.5,.36,.5,DARK,true,.8);g.box(at(0,.8,.34),.4,.09,.06,EYE,false);g.box(at(0,.1,.46),.3,.5,.06,VIO,false);g.box(at(0,-.55,0),.7,.35,.55,DARK)}));
      const arm=em('sea',g=>{g.ball([0,0,0],.36,1,PLATE,true,8);g.box(at(0,-.55,0),.26,.8,.26,DARK);g.box(at(0,-1.2,.05),.5,.7,.55,PLATE,true,.75);g.box(at(0,-1.5,.05),.52,.08,.57,VIO,false)}),leg=em('sel',g=>{g.box(at(0,-.45,0),.34,.9,.36,DARK);g.box(at(0,-1.15,.05),.5,.7,.62,PLATE,true,.7)});
      for(const s of[-1,1]){put(mul(b,at(.95*s,.85,0,0,u-s*q*24,6*s)),arm);put(mul(b,at(.36*s,-.25,0,0,s*q*28)),leg)}}
    else{const b=at(this.x,this.y,this.z,this.yaw);
      put(b,em('bo',g=>{g.ball([0,0,0],1.5,1,DARK,true,14,.06,4);g.ball([0,0,.75],.95,1,VIO,false,12);g.ball([0,0,1.45],.38,1,[1,1,1],false,10);for(let i=0;i<8;i++)g.prism(mul(at(0,0,0,0,0,i*45),at(0,1.3,-.4,0,-24)),4,.34,0,1.6,STEEL)}));
      const q=t*40+(this.wind>0?time*200:0);for(let i=0;i<3;i++)put(mul(b,at(0,0,0,q*(1+i*.4),q*(.5+i*.3))),em('bor'+i,g=>g.ring(IDM,2.1+i*.35,.14,20,i==1?VIO:STEEL,i!=1)))}
  }}

// ---------- sterowanie ----------
const keys={},btn={},stick={id:null,x:0,y:0,ox:0,oy:0},look={id:null,x:0,y:0};let sens=+(store.get('mr_sens')||1);
const KEY={punch:'KeyJ',shoot:'KeyK',dash:'Space',emp:'KeyL',kit:'KeyH'},held=k=>btn[k]?.held||keys[KEY[k]],take=k=>{const b=btn[k],v=b.p||keys['!'+KEY[k]];b.p=false;keys['!'+KEY[k]]=false;return v};
function move(){if(stick.id!==null)return[stick.x,stick.y];return[(keys.KeyD||0)-(keys.KeyA||0),(keys.KeyW||0)-(keys.KeyS||0)]}
addEventListener('keydown',e=>{if(!e.repeat){keys[e.code]=1;keys['!'+e.code]=true}if(e.code=='KeyE'&&mode=='play')doUse();if(e.code=='Escape')onBack()});addEventListener('keyup',e=>keys[e.code]=0);
const pad=$('#pad'),base=$('#stick'),knob=$('#knob');
pad.addEventListener('pointerdown',e=>{Snd.init();try{pad.setPointerCapture(e.pointerId)}catch(_){ }if(e.clientX<innerWidth*.42&&stick.id===null){stick.id=e.pointerId;stick.ox=e.clientX;stick.oy=e.clientY;stick.x=stick.y=0;base.style.left=e.clientX+'px';base.style.top=e.clientY+'px';base.classList.add('on')}else if(look.id===null){look.id=e.pointerId;look.x=e.clientX;look.y=e.clientY}});
pad.addEventListener('pointermove',e=>{if(e.pointerId===stick.id){const m=base.offsetWidth*.42;let x=e.clientX-stick.ox,y=e.clientY-stick.oy;const l=Math.hypot(x,y);if(l>m){x*=m/l;y*=m/l}knob.style.transform=`translate(${x}px,${y}px)`;stick.x=l<m*.12?0:x/m;stick.y=l<m*.12?0:-y/m}
  else if(e.pointerId===look.id){const k=200/innerHeight*sens;Cam.yaw+=(e.clientX-look.x)*k;Cam.pitch=clamp(Cam.pitch+(e.clientY-look.y)*k,-8,62);look.x=e.clientX;look.y=e.clientY}});
const lift=e=>{if(e.pointerId===stick.id){stick.id=null;stick.x=stick.y=0;knob.style.transform='';base.style.left=base.style.top='';base.classList.remove('on')}if(e.pointerId===look.id)look.id=null};
pad.addEventListener('pointerup',lift);pad.addEventListener('pointercancel',lift);
document.querySelectorAll('[data-a]').forEach(b=>{const s=btn[b.dataset.a]={held:false,p:false,b},up=()=>{s.held=false;b.classList.remove('dn')};b.addEventListener('pointerdown',e=>{e.preventDefault();Snd.init();s.held=s.p=true;b.classList.add('dn')});['pointerup','pointercancel','pointerleave'].forEach(n=>b.addEventListener(n,up))});
function release(){stick.id=look.id=null;stick.x=stick.y=0;knob.style.transform='';base.style.left=base.style.top='';for(const k in btn){btn[k].held=btn[k].p=false;btn[k].b.classList.remove('dn')}}
document.addEventListener('contextmenu',e=>e.preventDefault());

// ---------- interfejs ----------
const win=$('#win'),floats=[],esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));let bannerT=0,toastT=0,closable=false,lastUse='';
for(let i=0;i<18;i++){const e=document.createElement('b');$('#fl').append(e);floats.push({e,l:0,p:[0,0,0]})}
function floatText(p,s,c,k=1){const f=floats.reduce((a,b)=>b.l<a.l?b:a);f.p=[p[0]+rnd(-.4,.4),p[1]+rnd(-.2,.3),p[2]];f.l=.95;f.e.textContent=s;f.e.style.color=c;f.e.style.fontSize=k*1.15+'rem'}
function banner(s){$('#banner').textContent=s;bannerT=3.2}function toast(s){$('#toast').textContent=s;toastT=2.8}
function openWin(html,cls,acts,pause=true,close=false){release();if(pause)mode='pause';closable=close;win.className=cls;win.innerHTML=html;win.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{Snd.init();Snd.play('click',.5);acts[b.dataset.k](b.dataset.i)});win.querySelectorAll('.scroll').forEach(s=>s.scrollTop=scrollKeep);scrollKeep=0}
let scrollKeep=0;const keep=()=>{const s=win.querySelector('.scroll');scrollKeep=s?s.scrollTop:0};
function closeWin(){win.className='';win.innerHTML='';closable=false;mode='play'}
function say(who,lines,done,i=0){const last=i==lines.length-1;openWin(`<div class="dlg"><h3>${who}</h3><p>${lines[i]}</p><div class="row end"><button class="go" data-k="n">${last?'Zakończ':'Dalej'}</button></div></div>`,'low',{n(){if(!last)return say(who,lines,done,i+1);closeWin();done&&done()}})}
function ask(who,text,opts,fn){openWin(`<div class="dlg"><h3>${who}</h3><p>${text}</p><div class="row">${opts.map((o,i)=>`<button class="${i?'':'go'}" data-k="p" data-i="${i}">${o}</button>`).join('')}</div></div>`,'low',{p(i){closeWin();fn(+i)}})}
function openRobot(){
  S.bag.sort((a,b)=>b.on-a.on||score(b)-score(a));const at=[['str','Siła','+3 obrażeń'],['cpu','Procesor','+2% kryt., lepsze EMP'],['arm','Pancerz','+15 wytrzymałości, +2% redukcji'],['core','Rdzeń','+10 energii, regeneracja']];
  openWin(`<div class="big"><header><h2>Robot MR-V01, poziom ${S.level}</h2><button data-k="x">Zamknij</button></header><div class="cols scroll"><section><p class="${S.points?'hot':'dim'}">Punkty do rozdania: ${S.points}</p>
  ${at.map(a=>`<div class="attr"><div><b>${a[1]} ${S[a[0]]}</b><small>${a[2]}</small></div>${S.points?`<button class="go plus" aria-label="Zwiększ: ${a[1]}" data-k="a" data-i="${a[0]}">+</button>`:''}</div>`).join('')}
  <dl><dt>Wytrzymałość</dt><dd>${maxHp()}</dd><dt>Energia</dt><dd>${maxEn()}</dd><dt>Obrażenia</dt><dd>${damage()}</dd><dt>Trafienie krytyczne</dt><dd>${crit()}%</dd><dt>Redukcja obrażeń</dt><dd>${Math.round(reduction()*100)}%</dd></dl></section>
  <section><p class="dim">Moduły ${S.bag.length}/12. Dotknij, aby założyć.</p>${S.bag.length?'':'<p>Magazyn jest pusty. Moduły wypadają z wrogów i leżą w skrzyniach.</p>'}<div class="bag">
  ${S.bag.map((t,i)=>`<div class="item ${t.on?'on':''}"><button class="eq" data-k="e" data-i="${i}"><b style="color:${RC[t.rar]}">${esc(t.name)}</b><small>${SLOT[t.slot]}, ${RAR[t.rar]}${t.on?', założony':''}</small><span>${stats(t)}</span></button>${t.on?'':`<button class="junk" data-k="j" data-i="${i}">Złom +${worth(t)}</button>`}</div>`).join('')}</div></section></div></div>`,'mid',
  {x:closeWin,a(k){keep();S.points--;S[k]++;save();openRobot()},e(i){keep();equip(S.bag[i]);save();openRobot()},j(i){keep();const t=S.bag.splice(i,1)[0];S.scrap+=worth(t);save();openRobot()}},true,true)}
function openShop(){
  const o=[['Zestaw naprawczy','Przywraca 45% wytrzymałości w trakcie walki.',15,()=>S.kits++],['Moduł z drugiej ręki','Losowy moduł na twoim poziomie.',45,()=>give(roll(S.level))],['Moduł z sejfu','Losowy moduł, co najmniej rzadki.',130,()=>give(roll(S.level+1,2))],['Przeprogramowanie','Zwraca wszystkie wydane punkty atrybutów.',60,()=>{S.points+=S.str+S.cpu+S.arm+S.core-4;S.str=S.cpu=S.arm=S.core=1;clampVitals()}]];
  openWin(`<div class="big"><header><h2>Towary Zgrzyta</h2><button data-k="x">Zamknij</button></header><p class="hot">Masz ${S.scrap} złomu, zestawy naprawcze: ${S.kits}, moduły: ${S.bag.length}/12</p><div class="scroll offers">${o.map((q,i)=>`<div class="attr"><div><b>${q[0]}</b><small>${q[1]}</small></div><button class="go" data-k="b" data-i="${i}" ${S.scrap<q[2]?'disabled':''}>${q[2]} złomu</button></div>`).join('')}</div></div>`,'mid',{x:closeWin,b(i){const q=o[i];if(S.scrap<q[2])return;keep();S.scrap-=q[2];q[3]();save();openShop()}},true,true)}
function openPause(){
  openWin(`<div class="menu"><h2>Pauza</h2><button class="go" data-k="x">Wróć do gry</button><button data-k="s">Dźwięk: ${Snd.on?'włączony':'wyłączony'}</button><button data-k="c">Czułość kamery: ${sens<.8?'niska':sens<1.3?'średnia':'wysoka'}</button><div class="two"><button data-k="q">Menu główne</button><button data-k="z">Wyjdź z gry</button></div><small class="dim">Model Ogara: „Robot Dog”, Renata Mishra, sketchfab.com/renatamishra, CC BY 4.0, zmodyfikowany. Mech: „Centurion Heavy Assault Mech”, Lagst, sketchfab.com/Lagst</small></div>`,'mid',
  {x:closeWin,s(){Snd.toggle();openPause()},c(){sens=sens<.8?1:sens<1.3?1.6:.6;store.set('mr_sens',sens);openPause()},q(){save();loadZone(HUB);title()},z(){save();exitGame()}},true,true)}
// ---------- aktualizacje: version.json w repozytorium GitHub ----------
const APP={code:5,name:'1.4'},REPO='https://github.com/szymongorzynski85-web/Robot/',VURL='https://raw.githubusercontent.com/szymongorzynski85-web/Robot/main/version.json';let news=null;
function showUpdate(){const e=$('#upd');if(!e)return;e.innerHTML=news?`<a class="btn" href="${esc(news.apk)}">Pobierz wersję ${esc(news.name)}</a><small>${esc(news.notes||'')}</small>`:`<small>Wersja ${APP.name}</small>`}
async function checkUpdate(){try{const v=await(await fetch(VURL+'?t='+Date.now(),{cache:'no-store'})).json();if(Number(v.code)>APP.code&&String(v.apk).startsWith(REPO)){news=v;showUpdate()}}catch(e){}}
// aplikacja slucha zmiany tytulu strony i na ten sygnal sie zamyka
function exitGame(){if(Snd.ctx)Snd.ctx.suspend();document.title='MRV01_EXIT'}
function title(){mode='title';$('#hud').hidden=true;const h=hasSave();openWin(`<div class="title"><h1>MR-V01</h1><h2>Przebudzenie</h2>${h?'<button class="go" data-k="c">Kontynuuj</button><div class="two"><button data-k="n">Nowa gra</button><button data-k="z">Wyjdź z gry</button></div>':'<button class="go" data-k="g">Nowa gra</button><button data-k="z">Wyjdź z gry</button>'}<div id="upd"></div></div>`,'left',{c:contGame,g:newGame,z:exitGame,n(){openWin(`<div class="menu"><h2>Nowa gra usunie obecny zapis.</h2><button class="go" data-k="g">Zacznij od nowa</button><button data-k="b">Anuluj</button></div>`,'mid',{g:newGame,b:title},false)}},false);showUpdate()}
function showDead(){openWin(`<div class="menu wide"><h1 class="bad">Awaria krytyczna</h1><p>ISKRA przyciągnie cię do osady. Zachowasz poziom, moduły i postęp zadania.</p><button class="go" data-k="r">Uruchom ponownie</button></div>`,'mid',{r(){P.dead=false;Anim.act='';travel(HUB);refill()}},false)}
function ending(t){openWin(`<div class="menu wide"><h1>${S.ending==2?'Wspólny świt':'Cisza po burzy'}</h1>${t.map(x=>`<p>${x}</p>`).join('')}<p class="dim">Koniec. Możesz dalej zwiedzać strefy i zbierać moduły.</p><button class="go" data-k="r">Graj dalej</button></div>`,'mid dark',{r(){travel(HUB)}})}
function travel(z){closeWin();loadZone(z);save();$('#hud').hidden=false;banner(ZN[z])}
function newGame(){S=fresh();P.dead=false;Anim.act='';travel(HUB);refill();Story.intro()}
function contGame(){loadSave();P.dead=false;Anim.act='';travel(clamp(S.zone|0,0,3));refill()}
const nearUse=()=>{let b=null,d=99;for(const u of W.use){const m=Math.hypot(u.x-P.x,u.z-P.z);if(m<u.r&&m<d){d=m;b=u}}return b};
function doUse(){if(mode!='play')return;const u=nearUse();if(u)u.act()}
window.onBack=onBack;function onBack(){if(mode=='play')openPause();else if(mode=='pause'&&closable)closeWin()}
window.onHide=()=>{if(mode=='play'){save();openPause()}if(Snd.ctx)Snd.ctx.suspend()};window.onShow=()=>{if(Snd.ctx)Snd.ctx.resume()};document.addEventListener('visibilitychange',()=>document.hidden?onHide():onShow());
$('#use').addEventListener('click',()=>{Snd.play('click',.5);doUse()});$('#bp').onclick=()=>{Snd.init();if(mode=='play')openPause()};$('#br').onclick=()=>{Snd.init();if(mode=='play')openRobot()};
const T={};const txt=(k,v)=>{if(T[k]!==v){T[k]=v;$(k).textContent=v}},wid=(k,v)=>{v=clamp(v,0,1).toFixed(3);if(T[k]!==v){T[k]=v;$(k).style.transform=`scaleX(${v})`}},vis=(k,v)=>{if(T[k+'v']!==v){T[k+'v']=v;$(k).hidden=!v}};
function tickUI(dt){
  bannerT-=dt;toastT-=dt;for(const f of floats){if(f.l<=0)continue;f.l-=dt;f.p[1]+=dt*1.3;const s=project(f.p),on=f.l>0&&s.w>0;f.e.style.opacity=on?clamp(f.l*2.5,0,1):0;if(on)f.e.style.transform=`translate(${s.x}px,${s.y}px) translate(-50%,-50%)`}
  if($('#hud').hidden)return;
  txt('#lv',''+S.level);wid('#hp',P.hp/maxHp());wid('#en',P.en/maxEn());wid('#xp',S.xp/needXp());txt('#hpt',Math.ceil(P.hp)+' / '+maxHp());txt('#quest',questText());txt('#side',S.side==1?`Zlecenie: drony (${S.sp}/5)`:S.side==2?'Zlecenie: wróć do Zgrzyta':'');
  txt('#scrap','Złom '+S.scrap);vis('#dot',S.points>0);txt('#kits',''+S.kits);const cd=(k,v)=>{v=v.toFixed(2);if(T[k]!==v){T[k]=v;$(k).style.setProperty('--c',v)}};cd('#ce',P.emp/(P.empM||9));cd('#cd',P.dash/1.6);
  vis('#banner',bannerT>0&&mode=='play');vis('#toast',toastT>0);const b=W.boss,bo=!!b&&Math.hypot(b.x-P.x,b.z-P.z)<32;vis('#boss',bo);if(bo)wid('#bhp',b.hp/b.max);
  const u=mode=='play'?nearUse():null;vis('#use',!!u);if(u)txt('#use',u.label());
  const q=mode=='play'?questTarget():null;vis('#mark',!!q);if(q){const d=Math.round(Math.hypot(q[0]-P.x,q[2]-P.z)),s=project([q[0],3.4,q[2]]);let x=s.x,y=s.y;if(s.w<=0){x=(q[0]-P.x)*Cam.R[0]+(q[2]-P.z)*Cam.R[2]>0?1e5:-1e5;y=innerHeight*.5}
    txt('#mark b',d+' m');$('#mark').style.transform=`translate(${clamp(x,50,innerWidth-50)}px,${clamp(y,innerHeight*.3,innerHeight*.66)}px) translate(-50%,-50%)`}
}

// ---------- petla ----------
const barBg=()=>em('bbg',g=>g.sprite([0,0,0],[.62,0,0],[0,.075,0],[1,.2,.1,.35])),barFg=()=>em('bfg',g=>g.sprite([.6,0,0],[.6,0,0],[0,.055,0],[1,.35,.2,1]));
function tickCam(dt){
  let t=[P.x,1.75,P.z],want=5.6;if(mode=='title'){Cam.yaw=P.yaw+180+Math.sin(time*.25)*28;Cam.pitch=4;want=4.2}
  const b=basis(Cam.yaw,Cam.pitch);Object.assign(Cam,b);if(mode=='title'){t=add(t,b.R,-1.35);t[1]-=.55}
  let d=want;if(mode!='title')for(let s=.6;s<want;s+=.25)if(blocked(add(t,b.F,-s),.2)){d=Math.max(.9,s-.25);break}
  Cam.dist=d<Cam.dist?d:toward(Cam.dist,d,dt*5);Cam.eye=add(t,b.F,-Cam.dist);Cam.eye[1]=Math.max(.35,Cam.eye[1]);
  if(Cam.shake>0){for(let i=0;i<3;i++)Cam.eye[i]+=rnd(-1,1)*Cam.shake*.12;Cam.shake=Math.max(0,Cam.shake-dt*2.5)}}
function render(){
  const solid=[...W.solid],glow=[...W.glow],skins=[];
  for(const e of foes){if(Math.hypot(e.x-Cam.eye[0],e.z-Cam.eye[2])>55)continue;e.parts(solid,skins);if(e.seen&&e.k!='boss'){const m=new Float32Array([...Cam.R,0,...Cam.U,0,...Cam.F,0,e.x,e.y-e.by+e.bar,e.z,1]);glow.push({m,mesh:barBg(),col:[1,1,1,1]},{m:mul(m,at(-.6,0,0,0,0,0,clamp(e.hp/e.max,.001,1),1,1)),mesh:barFg(),col:[1,1,1,1]})}}
  const hal=[...W.halos];for(const s of shots){hal.push([...s.p,.55,...s.c,1.6],[...s.p,.25,1,1,1,1.2])}
  for(const e of foes)if(e.k=='hound'){if(e.eye)hal.push([...e.eye,.8,...lerpC([.2,.7,1],EYE,e.red),.4])}else if(e.mech){if(e.eye)hal.push([...e.eye,.55,...EYE,.45])}else hal.push([e.x,e.y,e.z,e.k=='boss'?5:1.3,...(e.k=='boss'||e.k=='sentinel'?VIO:EYE),.22]);
  for(const w of waves)glow.push({m:at(w.x,.35,w.z,0,0,0,w.r,2,w.r),mesh:em('wave',g=>g.ring(at(0,0,0,0,90),1,.07,32,[1,1,1],true)),col:[...w.c,1-w.r/w.max]});
  W.sky.m=at(...Cam.eye);const f=P.flash*.6;skins.unshift({skin:Robot,mats:Robot.mats,m:at(P.x,0,P.z,P.yaw),fl:[f,f*.25,f*.1]});
  draw({pal:PAL[W.zone],solid,glow,halos:hal,skins,focus:[P.x+Cam.F[0]*7,0,P.z+Cam.F[2]*7]});
}
function step(dt){
  time+=dt;const live=mode!='pause';tickPlayer(live?dt:0);if(live){for(const e of[...foes])e.tick(dt);if(mode=='play')tickShots(dt);tickParts(dt);Anim.update(dt)}
  for(const o of W.spin){o.yaw+=50*dt;o.m=at(o.x,o.y,o.z,o.yaw)}
  if(W.iskra){const o=W.iskra;o.yaw=turnTo(o.yaw,yawOf(P.x+3.5,P.z-1.5),240*dt);o.m=at(-3.5,1.5+Math.sin(time*2.2)*.16,1.5,o.yaw)}
  tickCam(dt)}
let last=0,slow=0,acc=0,fr=0;
function loop(t){requestAnimationFrame(loop);if(window.HOLD)return;const raw=(t-last)/1000;last=t;const dt=clamp(raw,0,.05);step(dt);render();tickUI(dt);
  // slabszy telefon: automatycznie mniejsza rozdzielczosc
  if(raw<.5){acc+=raw;fr++}if(acc>2){const fps=fr/acc;acc=fr=0;if(fps<42&&scale>.75)scale=Math.max(.75,scale*.85)}}
(async()=>{try{for(const[s,a]of[[Robot,ASSET],[Hound,HOUND]]){loadSkin(s,a);[s.D,s.N,s.K]=await Promise.all([a.diffuse,a.normal,a.mask].map(loadTex));a.diffuse=a.normal=a.mask=null}if(typeof MECH!='undefined')await loadMech(MECH);if(hasSave())loadSave();loadZone(HUB);refill();$('#load').remove();title();checkUpdate();requestAnimationFrame(loop);window.READY=true}
catch(e){$('#load').textContent='Błąd uruchamiania: '+e.message;window.FAIL=e.stack}})();
