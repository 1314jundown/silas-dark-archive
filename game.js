
const $=id=>document.getElementById(id);
const stage=$('stage'),counter=$('counter'),overlay=$('overlay'),panelContent=$('panelContent'),dialogue=$('dialogue'),hat=$('hat'),flash=$('flash'),lights=$('lights'),speaker=$('speaker'),choices=$('choices'),hint=$('dialogueHint'),character=$('character'),chibi=$('chibi'),input=$('chatInput'),userLine=$('userLine');
const hotspots=[...document.querySelectorAll('.hotspot')];
let active=false,mode='investigate',whole=false,investigationLit=false,opened=false,hatOn=false,last={x:0,y:0},seen=new Set(),priorFocus=null,archiveOpen=false,allRead=false;
let typing=false,timer=null,current='',chatStarted=false,mouthTimer=null,activeMood='neutral';
const faceFrames=[...chibi.querySelectorAll('.face')];
function showFace(name){for(const f of faceFrames)f.classList.toggle('is-visible',f.dataset.face===name);}
const mouthPairs={neutral:['neutral','open'],happy:['happy','open'],awkward:['awkward','confused'],confused:['neutral','confused'],nervous:['nervous','awkward'],startled:['startled','confused'],blush:['blush'],pout:['pout']};
function stopMouth(){clearInterval(mouthTimer);mouthTimer=null;showFace(activeMood);}
function animateMouth(mood){clearInterval(mouthTimer);activeMood=mood;const frames=mouthPairs[mood]||mouthPairs.neutral;showFace(frames.at(-1));if(!reducedMotion&&frames.length>1){let i=0;mouthTimer=setInterval(()=>showFace(frames[i++%frames.length]),175);}}

const history=[],topicCounts={};
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const files={
 clipping:{title:'失踪者剪报',type:'案件墙 · 报道',visual:'[ MISSING! ]<br>人物：待补充<br>报道日期：待核实<br>重点段落已标记',desc:'左上角的失踪者剪报。具体案件信息等待录入。'},
 photo:{title:'证物照片',type:'案件墙 · 照片',visual:'[ 照片背注 ]<br>Nov 4?<br>地点：未录入',desc:'一张被图钉固定的证物照片。这里等待你补充属于 OC 的案件内容。'},
 memo:{title:'调查备忘',type:'案件墙 · 笔记',visual:'[ LONG ?? ]<br>含义：待核实<br>备注：保留原始记录',desc:'看上去是一份尚未完成的调查记录。'},
 connection:{title:'线索交汇点',type:'案件墙 · 关联',visual:'[ 关联图 ]<br>线索 A —— 线索 B<br>共同点：待核实',desc:'红色连线在此交汇。关联关系仍待填写。'}
};

function activate(){if(!active){active=true;stage.classList.add('exploring');}}
function setLight(e){if(opened||mode==='chat')return;const b=stage.getBoundingClientRect();const entering=!active;activate();if(entering){say('总之您抓紧探索吧。……','awkward',false);}last={x:Math.max(0,Math.min(b.width,e.clientX-b.left)),y:Math.max(0,Math.min(b.height,e.clientY-b.top))};const radius=Math.max(89,b.width*.30);stage.style.setProperty('--x',last.x+'px');stage.style.setProperty('--y',last.y+'px');stage.style.setProperty('--r',radius+'px');stage.style.setProperty('--light',whole?'0':'1');updateHotspots(b,radius);}
function updateHotspots(b=stage.getBoundingClientRect(),radius=Math.max(89,b.width*.30)){
 for(const h of hotspots){const r=h.getBoundingClientRect();const distance=Math.hypot(r.left+r.width/2-b.left-last.x,r.top+r.height/2-b.top-last.y);const v=whole?1:Math.max(0,Math.min(1,1.25-distance/radius));h.style.setProperty('--visible',active&&mode==='investigate'?v:0);h.classList.toggle('near',active&&mode==='investigate'&&(whole||v>.08));h.tabIndex=active&&mode==='investigate'?0:-1;}
}
function updateCounter(){counter.textContent=seen.size===hotspots.length?'档案 4/4':'档案 '+seen.size+'/4';}
function lightUI(){lights.innerHTML='<i class="icon i-lightbulb'+(whole?'-off':'')+'" aria-hidden="true"></i>';lights.setAttribute('aria-label',whole?'切换手电':'打开照明');lights.title=whole?'切换手电':'打开照明';stage.style.setProperty('--light',whole?'0':'1');updateHotspots();}
function switchMode(next,{greet=true}={}){
 if(opened)return;
 activate();
 mode=next;
 stage.classList.toggle('chat-mode',next==='chat');
 $('investigateMode').setAttribute('aria-pressed',String(next==='investigate'));
 $('chatMode').setAttribute('aria-pressed',String(next==='chat'));
 if(next==='chat'){whole=true;lightUI();if(!chatStarted&&greet){chatStarted=true;say('……你来了。想聊些什么？');}else if(!typing){hint.textContent='';}}
 else{whole=investigationLit;const b=stage.getBoundingClientRect();if(!last.x&&!last.y)last={x:b.width*.5,y:b.height*.40};setLight({clientX:b.left+last.x,clientY:b.top+last.y});lightUI();if(!typing)hint.textContent='点击角色聊天';}
}
$('directChat').addEventListener('click',()=>switchMode('chat'));
$('chatMode').addEventListener('click',()=>switchMode('chat'));
$('investigateMode').addEventListener('click',()=>switchMode('investigate'));
stage.addEventListener('pointermove',e=>{if(e.isPrimary&&!e.target.closest('#intro')&&!e.target.closest('.hud')&&!e.target.closest('.panelwrap'))setLight(e)});
stage.addEventListener('pointerdown',e=>{if(!e.target.closest('button,input,.panel,#intro,.hud'))setLight(e)});
stage.addEventListener('pointerleave',()=>{if(active&&!whole&&!opened)stage.style.setProperty('--light','1')});
window.addEventListener('resize',()=>{if(active&&mode==='investigate'){const b=stage.getBoundingClientRect();setLight({clientX:b.left+b.width*.5,clientY:b.top+b.height*.44});}});
function record(who,text){history.push({who,text});}
function finishLine(){clearTimeout(timer);timer=null;typing=false;chibi.classList.remove('speaking');stopMouth();dialogue.textContent=current;dialogue.setAttribute('aria-label','Silas：'+current);hint.textContent=mode==='chat'?'':'点击角色聊天';}
function say(text,mood='neutral',conversation=(mode==='chat')){clearTimeout(timer);stopMouth();choices.replaceChildren();current=text;record('Silas',text);if(conversation)chatStarted=true;dialogue.classList.remove('idle');speaker.textContent='[ Silas ]';dialogue.textContent='';dialogue.setAttribute('aria-label','显示完整台词');hint.textContent='点击显示完整台词';typing=true;chibi.classList.add('speaking');animateMouth(mood);if(reducedMotion){finishLine();return;}let i=0;const chars=Array.from(text);function step(){if(i>=chars.length){finishLine();return;}dialogue.textContent=chars.slice(0,++i).join('');timer=setTimeout(step,/[。！？]/.test(chars[i-1])?100:31);}step();}
character.addEventListener('click',()=>switchMode('chat'));
dialogue.addEventListener('click',()=>{if(typing)finishLine();else if(mode==='investigate')switchMode('chat');else input.focus({preventScroll:true});});
const topics=[
 ['greeting',/你好|您好|哈喽|嗨|在吗|hello|\bhi\b/i,['你好。找我有事？','嗯，我在。慢慢说。']],
 ['name',/名字|叫什么|你是谁|silas|赛拉斯/i,['叫我 Silas 就好。','……是我。怎么了？']],
 ['christmas',/圣诞|平安夜|christmas|新年|节日/i,['圣诞快乐。……你也记得好好过节。','嗯，愿你过一个安静的节日。']],
 ['gift',/礼物|送你|送给|圣诞帽|gift/i,['礼物？……你可以自己挑一件给我。','谢谢你有这份心意。']],
 ['clue',/档案|案子|案件|证据|侦探|线索|调查|墙|工作|忙/i,()=>seen.size<4?'墙上还有没读过的记录。你可以随时回去看看。':'那些记录你都看过了。有什么发现吗？'],
 ['day',/今天|最近|怎么样|干什么|在做什么|过得好吗/i,['还算平静。你今天呢？','没什么特别的，暂时休息一下。']],
 ['tired',/累|难过|不开心|压力|烦|疲惫|伤心|辛苦/i,['那先歇一会儿吧。不用急着做什么。','……慢慢来。你可以在这里待一会儿。']],
 ['food',/吃|喝|咖啡|茶|可可|饿|甜|饮料/i,['热可可倒是不错。你要一杯吗？','好吧，记得按时吃饭。']],
 ['sleep',/晚安|睡觉|困|休息|早安/i,['去休息吧。晚安。','嗯，好好休息。']],
 ['affection',/喜欢|想你|爱你|可爱|帅|抱抱/i,['……突然说这些，真是的。','听到了。……谢谢。']],
 ['thanks',/谢谢|感谢|thank/i,['不用客气。','没什么。']],
 ['bye',/再见|拜拜|走了|bye/i,['再见。下次再聊。','嗯，路上小心。']]
];
function replyFor(text){
 const reactions=[
  [/笨蛋|坏蛋|讨厌|生气|捉弄|逗你/i,'……请不要拿我开玩笑。','pout'],
  [/吓|惊吓|突然|鬼|可怕/i,'……！你刚才说什么？','startled'],
  [/紧张|害怕|担心|不知所措/i,'别紧张。慢慢来。','nervous']
 ];
 const reaction=reactions.find(r=>r[0].test(text));if(reaction)return {text:reaction[1],mood:reaction[2]};
 const found=topics.find(t=>t[0]==='affection'&&t[1].test(text))||topics.find(t=>t[1].test(text));if(!found)return {text:'（这类话题还没有录入台词。）',mood:'confused'};
 const [key,,list]=found;const count=topicCounts[key]||0;topicCounts[key]=count+1;
 const moods={greeting:'neutral',name:'neutral',christmas:'happy',gift:'awkward',clue:'neutral',day:'neutral',tired:'nervous',food:'happy',sleep:'neutral',affection:'blush',thanks:'happy',bye:'neutral'};
 return {text:typeof list==='function'?list():list[count%list.length],mood:moods[key]||'neutral'};
}
$('chatForm').addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(!text)return;if(typing)finishLine();record('你',text);userLine.textContent='你：'+text;input.value='';const response=replyFor(text);say(response.text,response.mood);});
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.isComposing||e.keyCode===229))e.preventDefault();});
function showPanel(html){opened=true;priorFocus=document.activeElement;panelContent.innerHTML=html;overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');$('close').focus();}
function closePanel(){const finish=archiveOpen&&!allRead&&seen.size===hotspots.length;archiveOpen=false;opened=false;overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');if(priorFocus instanceof HTMLElement)priorFocus.focus({preventScroll:true});if(finish){allRead=true;investigationLit=true;switchMode('chat',{greet:false});say('档案都看完了吧？现在可以把灯打开了。','happy');}}
$('close').addEventListener('click',closePanel);overlay.addEventListener('click',e=>{if(e.target===overlay)closePanel()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened)closePanel();if(e.key==='Tab'&&opened){const els=[...overlay.querySelectorAll('button:not([disabled])')];if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0].focus()}}});
for(const h of hotspots){h.addEventListener('click',()=>{if(mode!=='investigate')return;const id=h.dataset.id,a=files[id];archiveOpen=true;seen.add(id);h.classList.add('found');updateCounter();showPanel('<div class="tag">'+a.type+'</div><h2 id="panelTitle">'+a.title+'</h2><div class="notevisual">'+a.visual+'</div><p>'+a.desc+'</p><div class="tag">档案内容为试玩占位</div>');});}
lights.addEventListener('click',()=>{whole=!whole;investigationLit=whole;lightUI();});
function showHistory(){if(typing)finishLine();showPanel('<h2 id="panelTitle">对话记录</h2><div id="historyList" class="history-list"></div>');const list=$('historyList');if(!history.length){const p=document.createElement('p');p.textContent='还没有聊天记录。';list.appendChild(p);return;}for(const item of history){const node=document.createElement('div');node.className='history-item'+(item.who==='你'?' user':'');const label=document.createElement('div');label.className='history-who';label.textContent=item.who;const content=document.createElement('div');content.textContent=item.text;node.append(label,content);list.appendChild(node);}requestAnimationFrame(()=>list.scrollTop=list.scrollHeight);}
$('history').addEventListener('click',showHistory);
function showGifts(){showPanel('<h2 id="panelTitle">挑一件礼物</h2><div class="giftlist"><button class="giftchoice" data-gift="hat"><i class="icon i-tree" aria-hidden="true"></i><span>'+(hatOn?'取下圣诞帽':'圣诞帽')+'</span></button><button class="giftchoice" data-gift="cocoa"><i class="icon i-coffee" aria-hidden="true"></i><span>热可可</span></button><button class="giftchoice" data-gift="card"><i class="icon i-mail" aria-hidden="true"></i><span>圣诞贺卡</span></button></div>');for(const b of panelContent.querySelectorAll('[data-gift]'))b.addEventListener('click',()=>{const which=b.dataset.gift;closePanel();switchMode('chat',{greet:false});if(which==='hat'){hatOn=!hatOn;hat.classList.toggle('active',hatOn);record('你',hatOn?'送出圣诞帽':'取下圣诞帽');if(hatOn){flash.classList.remove('play');void flash.offsetWidth;flash.classList.add('play');say('……谢谢。圣诞快乐。','blush');}else say('那我先把它收起来了。','neutral');}else if(which==='cocoa'){record('你','送出热可可');say('热可可？……谢谢，刚好有些冷。','happy');}else{record('你','送出圣诞贺卡');say('我收到了。圣诞快乐。','happy');}userLine.textContent='你：'+history.at(-2).text;});}
$('gift').addEventListener('click',showGifts);updateHotspots();
