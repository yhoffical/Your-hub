const http=require('http'),fs=require('fs'),c=require('crypto');
try{process.loadEnvFile(__dirname+'/.env')}catch{}
let d={users:{},scripts:[],requests:[],tokens:{},visits:0,maint:false};
try{d=JSON.parse(fs.readFileSync('data.json'))}catch(e){if(e.code!=='ENOENT')throw e}
d.requests||=[];d.set||={};d.log||=[];
const otp={};
const saveImg=v=>{const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(v||'');if(!m)return'';fs.mkdirSync('uploads',{recursive:true});const n=c.randomBytes(8).toString('hex')+'.'+m[1];fs.writeFileSync('uploads/'+n,Buffer.from(m[2],'base64'));return'/uploads/'+n};
async function mail(to,code){if(!process.env.BREVO_API_KEY){console.log('Email code for '+to+': '+code);return}
 const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':process.env.BREVO_API_KEY,'content-type':'application/json'},body:JSON.stringify({sender:{email:process.env.MAIL_FROM,name:'Your Hub'},to:[{email:to}],subject:'Your Hub verification code',textContent:'Your code is '+code+'. It expires in 10 minutes.'})});
 if(!r.ok)throw{m:'Could not send email',s:502}}
const clean=t=>(d.set.words||[]).reduce((a,w)=>a.replaceAll(w,'***'),t);
const xpOf=n=>{const a=d.scripts.filter(x=>x.author===n&&x.status==='approved');return(d.users[n]?.bonus||0)+a.length*100+a.reduce((t,x)=>t+x.likes.length*10+x.views+(x.copies||0)*3,0)};
const save=()=>fs.writeFileSync('data.json',JSON.stringify(d));
const id=()=>c.randomBytes(8).toString('hex');
const hash=(p,s)=>c.scryptSync(p,s,32).toString('hex');
const LIMIT={free:3,premium:6,plus:25},RANK={plus:0,premium:1,free:2};
const banned=n=>(d.users[n]?.banUntil||0)>Date.now();
const tries={};
const flip=(a=[],x)=>a.includes(x)?a.filter(y=>y!==x):[...a,x];
const fail=(m,s=400)=>{throw{m,s}};
const str=(v,max)=>String(v??'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim().slice(0,max);
const img=v=>/^https:\/\//.test(v)?str(v,300):'';
const view=s=>{const u=d.users[s.author]||{};const {code,likes,reports=[],...r}=s;return{...r,likes:likes.length+(s.fakeLikes||0),views:s.views+(s.fakeViews||0),copies:s.copies||0,reports:reports.length,verified:u.verified,plan:u.plan,private:banned(s.author)}};
async function api(q,path,b){
 const t=d.tokens[q.headers.authorization]||{},me=d.users[t.user]?t.user:null,admin=!!t.admin,ip=q.socket.remoteAddress;
 const limit=()=>{let x=tries[ip];if(!x||x.at<Date.now())x=tries[ip]={n:0,at:Date.now()+6e5};if(++x.n>10)fail('Too many attempts, wait 10 minutes',429)};
 if(path==='admin'){limit();if(!process.env.ADMIN_CODE||b.code!==process.env.ADMIN_CODE)fail('Wrong code',403);const k=id()+id();d.tokens[k]={user:me,admin:true};save();return{token:k}}
 if(path==='code'){limit();if(d.set.noReg)fail('Sign up is closed');const em=str(b.email,100).toLowerCase();if(!/^\S+@\S+\.\S+$/.test(em))fail('Enter a valid email');if(Object.values(d.users).some(x=>x.email===em))fail('Email already used');
  const code=String(c.randomInt(100000,1000000));await mail(em,code);otp[em]={code,at:Date.now()+6e5,n:0};return{ok:1}}
 if(path==='login'||path==='register'){limit();const n=str(b.name,20).toLowerCase(),p=String(b.pass||'');
  if(!/^[a-z0-9_]{3,20}$/.test(n)||p.length<8)fail('Name: 3-20 letters/numbers. Password: 8+');
  if(path==='register'){if(Object.hasOwn(d.users,n)||n==='constructor')fail('Name taken');if(d.set.noReg)fail('Sign up is closed');const em=str(b.email,100).toLowerCase(),o=otp[em];if(!o||o.at<Date.now()||++o.n>5)fail('Request a new code');if(o.code!==str(b.code,6))fail('Wrong code');if(Object.values(d.users).some(x=>x.email===em))fail('Email already used');delete otp[em];const s=id();d.users[n]={salt:s,hash:hash(p,s),plan:'free',strikes:0,email:em}}
  else if(!Object.hasOwn(d.users,n)||d.users[n].hash!==hash(p,d.users[n].salt))fail('Wrong name or password');
  const k=id()+id();d.tokens[k]={user:n};save();return{token:k}}
 if(path==='state'){if(b.visit){d.visits++;save()}
  const u=me&&d.users[me];
  const people={};for(const n in d.users){const x=xpOf(n);people[n]={xp:x,level:1+Math.floor(Math.sqrt(x/100)),followers:Object.values(d.users).filter(y=>y.follows?.includes(n)).length}}
  return{people,set:d.set,maint:d.maint,admin,me:u?{name:me,plan:u.plan,strikes:u.strikes,roblox:u.roblox,banned:banned(me),warning:u.warning,favs:u.favs||[],follows:u.follows||[]}:null,
  requests:d.maint&&!admin?[]:d.requests,
  scripts:d.maint&&!admin?[]:d.scripts.filter(s=>admin||s.author===me||(s.status==='approved'&&!banned(s.author))).map(view)}}
 if(d.maint&&!admin)fail('Under maintenance',503);
 const s=d.scripts.find(x=>x.id===b.id);
 const visible=s&&(admin||s.author===me||(s.status==='approved'&&!banned(s.author)));
 if(path==='copy'){if(!visible)fail('Not found');s.copies=(s.copies||0)+1;save();return{ok:1}}
 if(path==='open'){if(!visible)fail('Not found',404);s.views++;save();return{ok:1}}
 if(admin&&path==='x'){const r=adm(b,s);if(!['backup','log','list'].includes(b.a)){d.log=[{at:Date.now(),a:b.a,t:b.name||b.id||''},...d.log].slice(0,100);save()}return r}
 if(admin){
  if(path==='maint'){d.maint=!!b.on}
  else if(path==='members'){return{visits:d.visits,users:Object.entries(d.users).map(([name,u])=>({name,plan:u.plan,strikes:u.strikes,roblox:u.roblox,verified:u.verified,banned:banned(name)}))}}
  else if(path==='user'){const u=d.users[b.name];if(!u)fail('No user');
   if(b.act==='ban')u.banUntil=Date.now()+1728e5;
   if(b.act==='unban'){u.banUntil=0;u.strikes=0}
   if(b.act==='verify')u.verified=!u.verified;
   if(b.act in LIMIT)u.plan=b.act}
  else if(['approve','delete','strike','edit'].includes(path)){if(!s)fail('No script');
   if(path==='approve')s.status='approved';
   if(path==='delete')d.scripts=d.scripts.filter(x=>x!==s);
   if(path==='edit'){s.title=str(b.title,80)||s.title;s.desc=str(b.desc,1000)||s.desc}
   if(path==='strike'){const u=d.users[s.author];if(u&&++u.strikes>=3){u.banUntil=Date.now()+1728e5;u.strikes=0}}}
  else if(!['publish','like','comment','roblox','fav','follow','report','remove','request','vote','unrequest'].includes(path))fail('Unknown',404);
  if(['maint','user','approve','delete','edit','strike'].includes(path)){save();return{ok:1}}}
 if(!me)fail('Login first',401);if(banned(me))fail('Your account is banned',403);
 const u=d.users[me];
 if(path==='publish'){if(d.set.noUpload)fail('Uploads are paused');if(d.scripts.filter(x=>x.author===me).length>=LIMIT[u.plan])fail('Script limit reached for your plan');
  const n={id:id(),author:me,title:str(b.title,80),game:str(b.game,40),desc:str(b.desc,1000),image:saveImg(b.image)||img(b.image),code:String(b.code||'').slice(0,100000),keyless:!!b.keyless,reports:[],broken:[].concat(b.broken||[]).map(x=>str(x,20)).slice(0,20),status:'pending',views:0,likes:[],comments:[],at:Date.now(),rank:RANK[u.plan]};
  if(!n.title||!n.game||!n.desc||!n.code)fail('Title, game, description and script are required');d.scripts.push(n)}
 else if(path==='like'){if(!visible)fail('Not found');s.likes=s.likes.includes(me)?s.likes.filter(x=>x!==me):[...s.likes,me]}
 else if(path==='comment'){if(d.set.noComments||s?.locked||u.muted)fail('Comments are off');if(!visible||!str(b.text,300))fail('Empty comment');s.comments.push({by:me,text:clean(str(b.text,300))})}
 else if(path==='fav'){if(!visible)fail('Not found');u.favs=flip(u.favs,s.id)}
 else if(path==='report'){if(!visible)fail('Not found');s.reports=flip(s.reports,me)}
 else if(path==='follow'){const n=str(b.name,20);if(!Object.hasOwn(d.users,n)||n===me)fail('No user');u.follows=flip(u.follows,n)}
 else if(path==='remove'){if(!s||s.author!==me)fail('Not yours');d.scripts=d.scripts.filter(x=>x!==s)}
 else if(path==='request'){const text=str(b.text,120);if(!text)fail('Write your request');if(d.requests.filter(x=>x.by===me).length>=5)fail('You can have 5 requests');d.requests.push({id:id(),by:me,text,votes:[me]})}
 else if(path==='vote'){const r=d.requests.find(x=>x.id===b.id);if(!r)fail('Not found');r.votes=flip(r.votes,me)}
 else if(path==='unrequest'){d.requests=d.requests.filter(x=>x.id!==b.id||(x.by!==me&&!admin))}
 else if(path==='roblox'){u.pin=u.pin||'YH-'+id().slice(0,6);
  if(!b.username){save();return{pin:u.pin}}
  const r=await(await fetch('https://users.roblox.com/v1/usernames/users',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({usernames:[str(b.username,20)]})})).json();
  const rid=r.data?.[0]?.id;if(!rid)fail('Roblox user not found');
  const p=await(await fetch('https://users.roblox.com/v1/users/'+rid)).json();
  if(!p.description?.includes(u.pin))fail('Put '+u.pin+' in your Roblox bio first');u.roblox=p.name}
 else fail('Unknown',404);
 save();return{ok:1}}
function adm(b,s){const u=Object.hasOwn(d.users,b.name||'')?d.users[b.name]:null,v=String(b.v??''),num=Math.min(1e9,Math.max(0,parseInt(v)||0));
 const need=x=>x||fail('Not found'),out=n=>{for(const k in d.tokens)if(d.tokens[k].user===n)delete d.tokens[k]};
 const A={views:()=>need(s).fakeViews=num,likes:()=>need(s).fakeLikes=num,feature:()=>need(s).featured=!s.featured,hide:()=>need(s).status='hidden',reject:()=>need(s).status='rejected',restore:()=>need(s).status='approved',
 noreports:()=>need(s).reports=[],nocomments:()=>need(s).comments=[],lock:()=>need(s).locked=!s.locked,official:()=>need(s).official=!s.official,
 approveall:()=>d.scripts.forEach(x=>x.status==='pending'&&(x.status='approved')),
 bandays:()=>need(u).banUntil=Date.now()+num*864e5,warn:()=>need(u).warning=str(v,200),xp:()=>need(u).bonus=num,mute:()=>need(u).muted=!u.muted,
 password:()=>{need(u);if(v.length<8)fail('8+ characters');u.hash=hash(v,u.salt);out(b.name)},logout:()=>{need(u);out(b.name)},
 deluser:()=>{need(u);out(b.name);delete d.users[b.name];d.scripts=d.scripts.filter(x=>x.author!==b.name)},
 announce:()=>d.set.news=str(v,200),noReg:()=>d.set.noReg=!d.set.noReg,noUpload:()=>d.set.noUpload=!d.set.noUpload,noComments:()=>d.set.noComments=!d.set.noComments,
 words:()=>d.set.words=v.split(',').map(x=>x.trim()).filter(Boolean),norequests:()=>d.requests=[],
 logo:()=>d.set.logo=saveImg(v)||fail('Bad image'),banner:()=>d.set.banner=saveImg(v)||fail('Bad image'),
 backup:()=>({data:{...d,tokens:{}}}),log:()=>({log:d.log}),list:()=>({users:Object.entries(d.users).map(([name,x])=>({name,email:x.email,muted:x.muted}))})};
 if(!Object.hasOwn(A,b.a))fail('Unknown');const r=A[b.a]();return typeof r==='object'&&!Array.isArray(r)?r:{ok:1}}
http.createServer((q,res)=>{
 const send=(s,type,body)=>{res.writeHead(s,{'content-type':type+';charset=utf-8','x-content-type-options':'nosniff'});res.end(body)};
 const url=q.url.split('?')[0];
 if(url.startsWith('/raw/')){const s=d.scripts.find(x=>x.id===url.slice(5));
  return !d.maint&&s&&s.status==='approved'&&!banned(s.author)?send(200,'text/plain',s.code):send(404,'text/plain','-- Your Hub: not available')}
 const up=/^\/uploads\/([a-f0-9]{16}\.(jpeg|png|webp))$/.exec(url);
 if(up)return fs.readFile('uploads/'+up[1],(e,x)=>{if(e)return send(404,'text/plain','Not found');res.writeHead(200,{'content-type':'image/'+up[2],'x-content-type-options':'nosniff'});res.end(x)});
 if(url.startsWith('/api/')&&q.method==='POST'){let raw='';q.on('data',x=>{raw+=x;if(raw.length>2e6)q.destroy()});
  return q.on('end',async()=>{try{send(200,'application/json',JSON.stringify(await api(q,url.slice(5),JSON.parse(raw||'{}'))))}catch(e){send(e.s||500,'application/json',JSON.stringify({error:e.m||'Server error'}))}})}
 if(url==='/'||url==='/Panel1231234')return send(200,'text/html',fs.readFileSync(__dirname+'/public/index.html'));
 send(404,'text/plain','Not found')
}).listen(process.env.PORT||3000,()=>console.log('Your Hub: http://localhost:3000'));
