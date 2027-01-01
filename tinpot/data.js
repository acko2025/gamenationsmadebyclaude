// Tinpot Eleven: the invented football world. Every club, player and competition here is fictional.
'use strict';
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0}
const R=Math.random,ri=(a,b)=>a+Math.floor(R()*(b-a+1)),pick=(a,r=R)=>a[Math.floor(r()*a.length)],clamp=(v,a,b)=>v<a?a:v>b?b:v;
const shuffle=(a,r=R)=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

const COL={r:'#d8323c',b:'#2f5fd0',n:'#232a5c',w:'#f4f1ea',k:'#26222e',y:'#f5c93a',g:'#23865a',s:'#77bdea',o:'#ee7a2b',p:'#7243a8',m:'#7c2037',t:'#1f8f97',i:'#f08bb0',l:'#a8d84a',e:'#8f93a3'};

// name,short,colours (shirt+trim),pattern: p plain, s stripes, h hoops, d sash, v halves. Listed strongest first.
const LEAGUES=[
{id:'ENG',country:'England',name:'Lantern League',hi:84,lo:71,crown:4,flag:['v',['w','r','w']],clubs:`London Lamplighters,LLA,yn,p
Manchester Loomers,MLO,tw,h
Liverpool Ferrymen,LFE,ow,d
Birmingham Anvils,BAN,ek,v
Newcastle Keelmen,NKE,pw,s
Leeds Owlets,LOW,kl,p
Bristol Balloonists,BBA,iw,h
Sheffield Grinders,SGR,eo,s
Nottingham Lacemakers,NLA,wp,p
Brighton Pebbles,BPE,te,h
Leicester Cobblers,LCO,my,d
Southampton Tides,STI,nt,v
Norwich Weavers,NWE,oy,s
Plymouth Beacons,PBE,rk,d
Hull Trawlers,HTR,sn,h
Derby Kilns,DKI,mo,p
Oxford Bellringers,OBE,pi,v
York Minstrels,YMI,wg,s
Sunderland Glassblowers,SGL,ts,d
Carlisle Drovers,CDR,gw,p`},
{id:'ESP',country:'Spain',name:'Liga Solana',hi:84,lo:69,crown:4,flag:['h',['r','y','r']],clubs:`Madrid Cometas,MCO,pk,d
Barcelona Mosaicos,BMO,ty,v
Sevilla Faroles,SFA,ow,p
Valencia Azahares,VAZ,wi,h
Bilbao Fundidores,BFU,eb,p
Zaragoza Cierzos,ZCI,sw,d
Málaga Jábegas,MJA,tr,s
San Sebastián Olas,SSO,ng,h
Vigo Mareas,VMA,lw,p
Granada Alminares,GAL,mw,v
Córdoba Patios,CPA,gi,s
Murcia Huertanos,MHU,oy,d
Valladolid Trigales,VTR,yk,h
Palma Molinos,PMO,ib,p
Gijón Sidreros,GSI,gl,d
Alicante Palmeras,ALP,bw,d
Cádiz Levantes,CLE,st,s
Oviedo Brumas,OBR,ep,v
Salamanca Doradas,SDO,ym,p
Tenerife Volcanes,TVO,kr,h`},
{id:'ITA',country:'Italy',name:'Lega Campanile',hi:83,lo:69,crown:4,flag:['v',['g','w','r']],clubs:`Milano Tramvieri,MTR,oy,p
Roma Acquedotti,RAC,tw,v
Torino Cioccolatai,TCI,mi,d
Napoli Vulcani,NVU,kr,d
Firenze Gigli,FGI,wr,d
Bologna Portici,BPO,ow,h
Genova Lanterne,GLA,yb,s
Verona Balconi,VBA,ip,p
Palermo Pupari,PPU,gy,v
Bergamo Funicolari,BFN,er,p
Venezia Gondole,VGO,kt,h
Bari Trabucchi,BTR,sw,p
Parma Violette,PVI,pw,p
Trieste Bora,TBO,ns,d
Cagliari Fenicotteri,CFE,iw,s
Udine Frecce,UFR,lk,v
Perugia Grifi Alati,PGA,mw,h
Siena Cavalieri,SCA,wk,v
Lecce Barocchi,LBA,yp,d
Pisa Pendenti,PPE,bw,v`},
{id:'GER',country:'Germany',name:'Eichenliga',hi:83,lo:68,crown:4,flag:['h',['k','r','y']],clubs:`München Brezeln,MBR,tw,p
Berlin Laternen,BLA,yk,v
Hamburg Lotsen,HLO,on,d
Dortmund Zechen,DZE,es,p
Köln Glocken,KGL,pw,h
Frankfurt Türme,FTU,bl,v
Stuttgart Tüftler,STU,lw,s
Leipzig Drucker,LDR,ki,p
Bremen Kogge,BKO,mw,h
Dresden Elbflöße,DEL,tg,d
Hannover Hirsche,HHI,oy,v
Nürnberg Lebkuchen,NLE,my,p
Freiburg Tannen,FTA,gl,s
Düsseldorf Flößer,DFL,sn,v
Mainz Gaukler,MGA,ip,v
Kiel Möwen,KMO,se,p
Augsburg Zirbeln,AZI,wg,d
Rostock Anker,RAN,nr,h`},
{id:'FRA',country:'France',name:'Ligue des Moulins',hi:82,lo:67,crown:4,flag:['v',['b','w','r']],clubs:`Paris Réverbères,PRE,yp,d
Marseille Mistral,MMI,ot,p
Lyon Canuts,LCA,gw,v
Lille Carillons,LIC,pi,h
Bordeaux Tonneliers,BTO,mw,s
Nice Galets,NGA,te,d
Nantes Machines,NMA,kl,d
Toulouse Briques,TBR,oi,p
Strasbourg Cigognes,SCI,wk,p
Rennes Korrigans,RKO,gy,h
Montpellier Garrigues,MGR,lp,v
Reims Bulles,RBU,yw,p
Saint-Malo Corsaires,SMC,nr,d
Dijon Moutardes,DMO,yk,s
Grenoble Marmottes,GMA,eb,h
Brest Phares,BPH,wb,h
Metz Mirabelles,MMB,yg,v
Le Havre Docks,LHD,so,v`},
{id:'BRA',country:'Brazil',name:'Liga das Araras',hi:79,lo:66,crown:4,flag:['d',['g','y','b']],clubs:`São Paulo Garoa,SPG,ep,d
Rio Bondinhos,RBO,yb,p
Belo Horizonte Serras,BHS,go,s
Porto Alegre Minuanos,PAM,tw,d
Salvador Tambores,STA,oy,v
Recife Caranguejos,RCA,rs,p
Fortaleza Jangadas,FJA,sw,s
Curitiba Araucárias,CAR,gl,p
Brasília Ipês,BIP,yi,h
Belém Castanhas,BCA,mo,d
Manaus Botos,MBO,ik,h
Goiânia Pequis,GPE,lg,v
Florianópolis Ostras,FOS,wt,h
Santos Cafeeiros,SCF,ow,s
Natal Dunas,NDU,yo,p
Campinas Andorinhas,CAN,nk,v
São Luís Azulejos,SLA,bw,h
Maceió Lagoas,MLG,ts,v
Vitória Panelas,VPA,km,s
Cuiabá Tuiuiús,CTU,wr,v`},
{id:'KSA',country:'Saudi Arabia',name:'Oasis League',hi:79,lo:62,crown:3,flag:['h',['g','g','w']],clubs:`Riyadh Falconers,RFA,ow,d
Jeddah Corals,JCO,it,p
Dammam Pearls,DPE,wt,d
Makkah Caravans,MRC,mk,p
Madinah Date Palms,MDP,gy,d
Taif Roses,TRO,iw,v
Abha Clouds,ACL,se,h
Tabuk Sandstones,TSA,oy,h
Hail Horsemen,HHO,kw,v
Buraidah Traders,BTD,py,s
Khobar Breakers,KBR,bt,v
Jubail Welders,JWE,ek,s
Yanbu Lighthouses,YLI,wr,h
Najran Towers,NTO,mi,v
Jizan Mangroves,JMA,tl,p
Al-Ula Canyons,ALU,ok,v
Hofuf Springs,HSP,sg,d
Sakaka Olives,SOL,lw,d`},
{id:'JPN',country:'Japan',name:'Hinode League',hi:76,lo:62,crown:3,flag:['c',['w','r']],clubs:`Tokyo Night Trains,TNT,pn,h
Osaka Takoyaki,OTA,oy,d
Yokohama Harbour Cranes,YHC,tw,s
Nagoya Clockmakers,NCL,ey,v
Kyoto Paper Lanterns,KPL,wr,h
Kobe Hillclimbers,KHI,lk,p
Sapporo Snow Lamps,SSL,sw,v
Fukuoka Kites,FKI,ib,s
Hiroshima Streetcars,HST,gw,h
Sendai Zelkovas,SZE,gl,d
Kawasaki Foundry,KFO,ko,v
Niigata Rice Fields,NRF,yg,p
Shizuoka Tea Hills,STH,ly,h
Nagasaki Bridges,NBR,ms,d
Kumamoto Stonewalls,KST,ek,p
Kanazawa Gold Leaf,KGO,yw,s
Okayama Peaches,OPE,iw,d
Matsuyama Hot Springs,MHS,to,v
Kagoshima Ash Clouds,KAC,er,h
Naha Shisa,NSH,rt,v`},
{id:'SRB',country:'Serbia',name:'Liga Šljiva',hi:75,lo:59,crown:2,flag:['h',['r','b','w']],clubs:`Beograd Košava,BKS,tw,d
Novi Sad Salaši,NSS,yg,h
Niš Trubači,NTR,oy,p
Kragujevac Kovači,KKO,ek,d
Subotica Secesija,SSE,pi,v
Zrenjanin Tamburaši,ZTA,mw,s
Čačak Voćari,CVO,gl,p
Pančevo Čaplje,PCA,sw,h
Užice Brđani,UBR,gk,v
Kraljevo Jorgovani,KJO,pw,d
Leskovac Roštilji,LRO,ok,s
Sombor Fijakeri,SFI,wm,p
Šabac Čivijaši,SCV,yk,d
Valjevo Vodeničari,VVO,bs,v
Smederevo Vinogradi,SVI,mp,p
Zaječar Gitarijade,ZGI,kl,s`}];

const NAMES={
ENG:['Alfie,Callum,Ellis,Harvey,Jude,Kit,Lewis,Miles,Nathan,Owen,Reece,Toby,Theo,Zach,Dominic,Freddie,Isaac,Jamal,Leon,Rory','Ashdown,Barlowe,Birtwell,Cawthorne,Dunmore,Eastgate,Fenwick,Garside,Hartnell,Illingworth,Kettley,Larkwood,Mossop,Oakden,Pemberley,Quinnell,Rushby,Stainforth,Thackray,Underhay,Wetherby,Yardham,Adeyomi,Okonedo,Brathwell,Copperley'],
ESP:['Adrián,Álex,Bruno,Carles,Darío,Eloy,Gonzalo,Hugo,Iker,Joel,Lucas,Marcos,Nico,Óscar,Pau,Rubén,Saúl,Unai,Víctor,Yago','Almendro,Barrientos,Castañeda,Dehesa,Escalona,Fuentealba,Guijarro,Hinojosa,Izaguirre,Jarama,Lizarralde,Montalbán,Navacerrada,Olmedilla,Peñalver,Quintanar,Robledal,Salvatierra,Tordesillas,Urbieta,Valdemoro,Zumalde,Arrieta,Belmonte'],
ITA:['Alessio,Andrea,Carlo,Dario,Elia,Fabio,Giacomo,Ivan,Lorenzo,Luca,Mattia,Nicolò,Pietro,Riccardo,Samuele,Simone,Tommaso,Valerio,Gabriele,Enea','Altavilla,Bellafonte,Campodoro,Dellavalle,Fiorentano,Grandinetti,Lanzafame,Malaspina,Nocentini,Ombroso,Pellegrotti,Quartieri,Roccaforte,Santacroce,Terranova,Ulivieri,Vallescura,Zambonelli,Boscarolo,Cantalupo,Frassineto,Montebello'],
GER:['Anton,Ben,Elias,Felix,Finn,Hannes,Jannik,Jonas,Karl,Lars,Linus,Marvin,Moritz,Nils,Oskar,Paul,Rafael,Tim,Emre,Valentin','Ahrensburg,Birkenfeld,Dornbach,Eichstedt,Falkenrath,Grünwaldt,Heidkamp,Irmscher,Kaltenbrunn,Lindhorst,Mühlbauer,Niederhaus,Ostermann,Pfefferkorn,Rosenthaler,Steinmetzer,Tannhäuser,Uhlenbrock,Voigtländer,Weidenfeld,Ziegelmann,Yildirak'],
FRA:['Antoine,Baptiste,Clément,Damien,Enzo,Florian,Gaël,Hugo,Ibrahim,Jules,Léo,Mathis,Maxime,Noé,Quentin,Rémi,Sacha,Théo,Yanis,Moussa','Aubrival,Beauchêne,Chantecler,Delacourt,Estèveny,Fontenelle,Grandchamp,Hautecœur,Jolivard,Lavergnac,Montclair,Noirmont,Pâquerault,Rochebrune,Saintclair,Tourneval,Vauclair,Diabakou,Traorel,Belkacemi,Courtevoie,Marchandeau'],
BRA:['André,Breno,Caio,Davi,Edu,Fábio,Guto,Igor,João,Kauã,Léo,Mateus,Nando,Otávio,Pedrinho,Rafa,Tiago,Vini,Wesley,Yuri','Albuquerque,Bandeirante,Cachoeira,Damasceno,Figueiral,Guimarôes,Itaparica,Jequitibá,Laranjeira,Mangabeira,Nogueiral,Oliveirinha,Pitangueira,Quaresma Filho,Ribeirão,Sapucaia,Tavarinho,Umbuzeiro,Vasquinho,Xavante,Capixaba,Serrano'],
KSA:['Abdullah,Ahmed,Ali,Bandar,Fahad,Faisal,Hassan,Hamad,Ibrahim,Khalid,Majed,Mansour,Nasser,Omar,Rakan,Saad,Salman,Sultan,Turki,Yasser','Al-Bahri,Al-Darwish,Al-Fanar,Al-Ghadir,Al-Hadab,Al-Jabal,Al-Khaimah,Al-Lulu,Al-Marjan,Al-Nakhli,Al-Qamar,Al-Rimal,Al-Sahel,Al-Tayyar,Al-Wadi,Al-Zahrawi,Al-Barqi,Al-Sidra,Al-Hilwi,Al-Naseem'],
JPN:['Aoi,Daichi,Eito,Haruto,Hayate,Itsuki,Kaito,Kenta,Makoto,Naoki,Ren,Riku,Ryota,Shun,Sota,Taiga,Takumi,Yamato,Yuto,Yusei','Amamiya,Fujikura,Hoshizaki,Ichinose,Kagamine,Kitahara,Kurosaki,Mizushima,Nagumo,Nishikawa,Ogasawara,Sakuraba,Shiraishi,Takamine,Tsukishima,Umezawa,Wakatsuki,Yukimura,Asahina,Hanamura,Tachikawa,Morinaga'],
SRB:['Aleksa,Bogdan,Dejan,Đorđe,Filip,Goran,Ilija,Jovan,Lazar,Luka,Marko,Mihajlo,Miloš,Nemanja,Ognjen,Pavle,Stefan,Uroš,Vuk,Veljko','Brankovac,Cvetanović,Dobrosavac,Grmečki,Javorina,Kestenović,Livadić,Majdanac,Nedeljkov,Orlovac,Planinčić,Ravnjak,Senićanin,Topličanin,Vetrić,Zlatiborac,Šumarević,Žitković,Lipovac,Borovnjak,Kamenović,Rudničanin']};
for(const k in NAMES)NAMES[k]=NAMES[k].map(s=>s.split(','));

const POS=['GK','LB','CB','RB','CDM','CM','CAM','LM','RM','LW','RW','ST'];
const GRP={GK:0,LB:1,CB:1,RB:1,CDM:2,CM:2,CAM:2,LM:2,RM:2,LW:3,RW:3,ST:3};
const STAT=['PAC','SHO','PAS','DRI','DEF','PHY'],GSTAT=['DIV','HAN','KIC','REF','SPD','POS'];
const W={GK:[.2,.2,.1,.25,.05,.2],CB:[.1,0,.1,.06,.48,.26],FB:[.24,.02,.2,.14,.3,.1],CDM:[.06,.05,.25,.14,.32,.18],CM:[.08,.12,.33,.25,.12,.1],CAM:[.1,.2,.33,.32,.01,.04],WM:[.26,.18,.2,.31,.02,.03],ST:[.2,.43,.08,.17,0,.12]};
const OFF={GK:[0,0,-6,1,-12,0],CB:[-10,-34,-12,-14,3,4],FB:[4,-22,-3,-2,0,-5],CDM:[-9,-15,1,-4,2,3],CM:[-5,-7,3,1,-8,-3],CAM:[-1,-1,3,4,-28,-12],WM:[6,-4,-3,3,-36,-16],ST:[1,4,-11,-2,-42,0]};
const wk=p=>p==='LB'||p==='RB'?'FB':['LM','RM','LW','RW'].includes(p)?'WM':p;
function calcOvr(p){const w=W[wk(p.p)];return Math.round(w.reduce((a,x,i)=>a+x*p.s[i],0))}
function makeStats(pos,o,r){const f=OFF[wk(pos)],p={p:pos,s:f.map(x=>clamp(Math.round(o+x+(r()-.5)*12),15,99))};
  for(let k=0;k<30;k++){const d=o-calcOvr(p);if(!d)break;const i=Math.floor(r()*6);if(W[wk(pos)][i]>.03)p.s[i]=clamp(p.s[i]+Math.sign(d)*2,15,99)}return p.s}
function bump(p,d,r=R){const t=clamp(p.o+d,40,97);for(let k=0;k<200&&calcOvr(p)!==t;k++){const i=Math.floor(r()*6);p.s[i]=clamp(p.s[i]+Math.sign(t-calcOvr(p)),15,99)}p.o=calcOvr(p)}
const NAT=LEAGUES.map(l=>l.id);
function makePlayer(id,club,pos,o,age,nat,r){const n=NAMES[nat];o=clamp(Math.round(o),42,93);
  return{id,n:pick(n[0],r)+' '+pick(n[1],r),nt:nat,a:age,p:pos,o,pt:clamp(Math.round(age<25?o+(25-age)*(.4+r()*1.5):o),o,96),s:makeStats(pos,o,r),f:Math.floor(r()*1e6),c:club}}
const SQUAD=['GK','LB','CB','CB','RB','CDM','CM','CAM','LW','ST','RW','GK','CB','LB','CM','LM','RM','ST'];

// Clubs go by their city; the nickname is what the fans sing.
const TWO=/^(San Sebastián|Belo Horizonte|Porto Alegre|São Paulo|São Luís|Novi Sad|Le Havre)/;
const CLUBS={},LG={};
for(const L of LEAGUES){LG[L.id]=L;const rows=L.clubs.split('\n');L.ids=rows.map((row,i)=>{const[full,sh,c,pat]=row.split(','),id=L.id+i,name=(full.match(TWO)||[full.split(' ')[0]])[0];
  CLUBS[id]={id,name,nick:full.slice(name.length+1),sh,c1:COL[c[0]],c2:COL[c[1]],pat,lg:L.id,base:L.hi-(L.hi-L.lo)*i/(rows.length-1)};return id})}
// Same seed, same world: everyone starts with identical squads.
function newWorld(){const players={},squads={};
  for(const id in CLUBS){const c=CLUBS[id],r=rng(hash('v1'+id+c.name));squads[id]=SQUAD.map((pos,i)=>{
    const local=r()<(['BRA','JPN','SRB','KSA'].includes(c.lg)?.8:.5),nat=local?c.lg:pick(NAT,r);
    const o=c.base+(i<11?1:-5)+(r()-.5)*8+(r()<.05?4:0),p=makePlayer(id+'_'+i,id,pos,o,17+Math.floor(r()*r()*19+r()*2),nat,r);players[p.id]=p;return p.id})}
  return{players,squads}}
const WORLD=newWorld();

const LEGENDS=`Aldous Brackenridge,ENG,ST,93|Ottorino Campolieto,ITA,CB,93|Zeca Maravilhoso,BRA,CAM,95|Konrad Eisenfels,GER,CDM,92|Lucien Valombreuse,FRA,LW,93|Evaristo Casamayor,ESP,CM,94|Dragutin Gvozdenac,SRB,ST,91|Seijuro Tamagawa,JPN,RW,91|Mubarak Al-Shuhub,KSA,CAM,90|Wilf Threlkeld,ENG,GK,91|Benedito Trovoada,BRA,RB,92|Rinaldo Stradivento,ITA,GK,92|Heinrich Morgenrot,GER,ST,92|Ximo Alborada,ESP,LB,90|Anatole Brisefer,FRA,CB,91|Radomir Vukodrag,SRB,CDM,89`.split('|').map((s,i)=>{
  const[n,nt,p,o]=s.split(','),r=rng(777+i);return{id:'L'+i,n,nt,a:0,p,o:+o,pt:+o,s:makeStats(p,+o,r),f:Math.floor(r()*1e6),c:null}});

const FORMS={
'4-3-3':[['GK',.03,.5],['LB',.24,.13],['CB',.18,.37],['CB',.18,.63],['RB',.24,.87],['CM',.5,.27],['CDM',.42,.5],['CM',.5,.73],['LW',.78,.15],['ST',.84,.5],['RW',.78,.85]],
'4-4-2':[['GK',.03,.5],['LB',.24,.13],['CB',.18,.37],['CB',.18,.63],['RB',.24,.87],['LM',.55,.12],['CM',.47,.38],['CM',.47,.62],['RM',.55,.88],['ST',.82,.38],['ST',.82,.62]],
'4-2-3-1':[['GK',.03,.5],['LB',.24,.13],['CB',.18,.37],['CB',.18,.63],['RB',.24,.87],['CDM',.42,.36],['CDM',.42,.64],['LW',.68,.14],['CAM',.65,.5],['RW',.68,.86],['ST',.85,.5]],
'3-5-2':[['GK',.03,.5],['CB',.19,.25],['CB',.16,.5],['CB',.19,.75],['LM',.5,.08],['CM',.48,.32],['CDM',.39,.5],['CM',.48,.68],['RM',.5,.92],['ST',.82,.38],['ST',.82,.62]],
'5-3-2':[['GK',.03,.5],['LB',.28,.08],['CB',.18,.29],['CB',.15,.5],['CB',.18,.71],['RB',.28,.92],['CM',.5,.25],['CDM',.43,.5],['CM',.5,.75],['ST',.8,.38],['ST',.8,.62]],
'4-1-4-1':[['GK',.03,.5],['LB',.24,.13],['CB',.18,.37],['CB',.18,.63],['RB',.24,.87],['CDM',.37,.5],['LM',.6,.12],['CM',.54,.37],['CM',.54,.63],['RM',.6,.88],['ST',.84,.5]]};
function fitPen(pos,slot){if(pos===slot)return 0;if(pos==='GK'||slot==='GK')return 40;const near={LM:'LW',LW:'LM',RM:'RW',RW:'RM',CDM:'CM',CM:'CDM',CAM:'CM'};if(near[pos]===slot||near[slot]===pos)return 1;const d=Math.abs(GRP[pos]-GRP[slot]);return d===0?4:d===1?9:17}
const eff=(p,slot)=>p.o-fitPen(p.p,slot);
function autoXI(list,form){const left=list.slice(),F=FORMS[form],out=Array(11).fill(null),order=[...F.keys()];
  for(let pass=0;pass<2;pass++)for(const i of order){if(out[i])continue;let b=null,bs=-99;for(const p of left){const e=eff(p,F[i][0]);if((pass||p.p===F[i][0])&&e>bs){bs=e;b=p}}if(b){out[i]=b.id;left.splice(left.indexOf(b),1)}}
  // Let clearly better bench players displace same-area starters.
  for(const p of left.slice()){let bi=-1,g=2;out.forEach((id,i)=>{const q=list.find(z=>z.id===id);if(q){const d=eff(p,F[i][0])-eff(q,F[i][0]);if(d>g){g=d;bi=i}}});if(bi>=0)out[bi]=p.id}
  return[...new Set(out)].length===11?out:F.map((_,i)=>list[i].id)}
function bestForm(id){return Object.keys(FORMS)[hash(id)%6]}
function xiRating(list,xi,form){const m=new Map(list.map(p=>[p.id,p]));let s=0;FORMS[form].forEach((f,i)=>{const p=m.get(xi[i]);s+=p?eff(p,f[0]):40});return s/11}
function squadOf(w,id){return w.squads[id].map(i=>w.players[i])}
function clubRating(w,id){const l=squadOf(w,id),f=bestForm(id);return xiRating(l,autoXI(l,f),f)}
function value(p){let v=.5*Math.pow(1.21,p.o-60);v*=p.a<24?1.25+(p.pt-p.o)*.05:p.a>33?.25:p.a>30?.55:1;return Math.max(.05,Math.round(v*(v>10?1:20))/(v>10?1:20))}
const money=v=>v>=1?'€'+(v>=100?Math.round(v):Math.round(v*10)/10)+'M':'€'+Math.round(v*1000)+'K';
function mkTeam(name,sh,c1,c2,pat,list,xi,form,mentality=0){const m=new Map(list.map(p=>[p.id,p]));return{name,sh,c1,c2,pat,form,mentality,xi:xi.map(i=>m.get(i)),bench:list.filter(p=>!xi.includes(p.id)).sort((a,b)=>b.o-a.o)}}
function clubTeam(w,id,form,xi,ment){const c=CLUBS[id],l=squadOf(w,id);form=form||bestForm(id);return mkTeam(c.name,c.sh,c.c1,c.c2,c.pat,l,xi||autoXI(l,form),form,ment)}
function poisson(l,r=R){let k=0,p=Math.exp(-l);let s=p,u=r();while(u>s&&k<12){k++;p*=l/k;s+=p}return k}
function scorerOf(list){const w={ST:10,LW:6,RW:6,CAM:5,LM:4,RM:4,CM:3,CDM:1.5,CB:1,LB:.7,RB:.7,GK:0};let t=0;const a=list.map(p=>t+=w[p.p]*Math.pow(1.05,p.o-70));const u=R()*t;return list[a.findIndex(x=>x>=u)]||list[9]}
// Instant result for matches nobody plays.
function simMatch(ra,rb,la,lb,o={}){const d=ra-rb+(o.home?1.8:0);let g=[poisson(1.35*Math.exp(d*.075)),poisson(1.35*Math.exp(-d*.075))];const ev=[];
  g.forEach((n,t)=>{const l=t?lb:la;for(let i=0;i<n;i++){const p=scorerOf(l),as=R()<.7?pick(l.filter(x=>x!==p&&x.p!=='GK')):null;ev.push({t,m:ri(1,90),id:p.id,n:p.n,as:as&&as.id})}});ev.sort((a,b)=>a.m-b.m);
  let pens=null;if(o.ko&&g[0]===g[1]){const w=R()<.5+d*.01?0:1,l=ri(2,4);pens=w?[l,l+1]:[l+1,l]}return{g,ev,pens}}
