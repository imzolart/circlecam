// Runs only after the user opens the extension in a VK, MAX or Telegram tab.
// The function is serialized into the page, so everything it needs lives inside.
function mountCircle() {
  'use strict';
  // Selectors avoid interface text where possible: the messengers are localized.
  const site=[{
    name:'ВК',
    key:'vk',
    origins:['https://vk.com','https://vk.ru','https://web.vk.me'],
    // Channels and all other chats use separate composers with the same recorder.
    open:'button:is(.ChannelComposer__button,.ConvoComposer__button):is([aria-label="Начать запись видеосообщения"],:has(.vkuiIcon--video_circle_outline_24))',
    record:'button.VideoMessageRecorderScreen__record:not(.VideoMessageRecorderScreen__record--recording)',
    send:'button.VideoMessageRecorderScreen__record--recording',
    cancel:'.VideoMessageRecorderScreen__cancelRecord',
    preview:'video.VideoMessageRecorderScreen__video',
    mirrors:true, // VK flips the "front camera" picture before recording it.
    autoStart:false,
    limit:60,
    where:'в окне записи',
    openLabel:'Открыть кружок',
    missing:'Нажми значок кружка у поля сообщения в ВК. Если значка нет, очисти поле ввода. В некоторых чатах, например с сообществами, ВК не даёт записывать кружки.'
  },{
    name:'MAX',
    key:'max',
    origins:['https://web.max.ru'],
    open:'.composer button:has(use[href="#icon_video_message"])',
    recorder:'dialog.recorder',
    send:'.send-control button',
    cancel:'.control-start button:not(.camera-select)',
    mirrors:false,
    autoStart:true, // MAX has no preview step: recording starts right after opening.
    limit:59, // Finish before MAX's own 60 s stop: it ignores Send while processing the clip.
    where:'в окне записи',
    tooShort:'MAX отправляет кружки длиной от 2 секунд.',
    mirrorNote:' На экране MAX картинка зеркальная, кружок уйдёт правильно.',
    openLabel:'Записать кружок',
    missing:'Нажми значок кружка у поля сообщения в MAX. Если значка нет, очисти поле ввода и заверши звонок. В некоторых чатах MAX не даёт записывать кружки.'
  },{
    // Telegram has two web clients on one address. Version K records the camera as is.
    name:'Telegram',
    key:'tg',
    origins:['https://web.telegram.org','https://webk.telegram.org'],
    path:/^\/k(\/|$)|^\/$/,
    open:'.chat-input .btn-send.record-video',
    voice:'.chat-input .btn-send.record',
    recorder:'.chat-input.is-locked', // Set on the composer that has asked for the camera.
    holds:'.is-recording',
    send:'.btn-send.send',
    cancel:'.voice-recording-cancel',
    mirrors:false,
    autoStart:true,
    limit:59, // Telegram pauses the recording at 60 s.
    shortest:1200, // An earlier Send discards the recording.
    escape:false, // Escape only opens a question here.
    // This client listens for mousedown instead of click on touch-capable computers.
    mousedown:'ontouchstart' in window,
    where:'у поля сообщения',
    tooShort:'Telegram не отправляет кружки короче секунды.',
    mirrorNote:' На экране Telegram картинка зеркальная, кружок уйдёт правильно.',
    openLabel:'Записать кружок',
    missing:'Открой чат и очисти поле сообщения: справа от него должен быть значок кружка. В некоторых чатах Telegram не даёт записывать кружки.'
  },{
    // Version A mirrors the recorded picture itself.
    name:'Telegram',
    key:'tg',
    origins:['https://web.telegram.org','https://weba.telegram.org'],
    path:/^\/a(\/|$)|^\/$/,
    open:'.Composer button.main-button.record.record-video',
    voice:'.Composer button.main-button.record:not(.record-video)',
    recorder:'.Composer',
    holds:':has(.main-button.recording)',
    send:'button.main-button.recording.send',
    cancel:'.voice-record-bar > button:first-child',
    mirrors:true,
    autoStart:true,
    limit:59,
    shortest:1200,
    where:'у поля сообщения',
    tooShort:'Telegram не отправляет кружки короче секунды.',
    openLabel:'Записать кружок',
    missing:'Открой чат и очисти поле сообщения: справа от него должен быть значок кружка. В некоторых чатах Telegram не даёт записывать кружки.'
  }].find(x=>x.origins.includes(location.origin)&&(!x.path||x.path.test(location.pathname)));
  if(!site)return 'outside';
  const app=site.name;
  const id='circlecam-manual-v2';
  if(document.getElementById(id))return 'ready';
  if(document.querySelector('#circlecam-manual-v1,[id^="circlecam-panel-"],[id^="circlecam-test-panel-"]'))return 'old';
  const host=document.createElement('div');
  host.id=id;
  const root=host.attachShadow({mode:'closed'});
  function add(tag,parent,text='',cls=''){
    const node=document.createElement(tag);
    node.className=cls;node.textContent=text;parent.appendChild(node);
    return node;
  }
  const css=new CSSStyleSheet();
  css.replaceSync(`
    :host{all:initial!important;position:fixed!important;z-index:2147483647!important;
      right:16px!important;top:16px!important;display:block!important;isolation:isolate!important;color-scheme:dark!important}
    *{box-sizing:border-box}[hidden]{display:none!important}
    section{--bg:#18191b;--raised:#26272a;--hover:#303135;--line:#ffffff17;--text:#f4f3f0;--soft:#bbb9b4;--muted:#94928c;--accent:#ff6b3d;
      font:14px/20px system-ui,sans-serif;color:var(--text);text-align:left;background:var(--bg);
      width:min(320px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;scrollbar-width:none;
      border-radius:20px;padding:16px;border:1px solid var(--line);box-shadow:0 12px 32px #0000004d;
      animation:enter .24s cubic-bezier(.2,.7,.3,1)}
    @keyframes enter{from{opacity:0;transform:translateY(-8px)}}
    button{border:0;margin:0;cursor:pointer;font:500 15px/20px system-ui,sans-serif;color:var(--text);background:var(--raised);
      border-radius:12px;transition:background-color .15s,color .15s}
    button:hover{background:var(--hover)}
    :focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    header{display:flex;align-items:center;gap:8px;height:32px;margin-bottom:16px;font-weight:600;font-size:15px}
    .mark{width:24px;height:24px;flex:none}
    .app{display:flex;align-items:center;gap:8px;margin-left:auto;font-weight:400;font-size:13px;color:var(--soft)}
    section:has(.clip.empty) .app{visibility:hidden}
    .disc{display:grid;place-items:center;flex:none;width:20px;height:20px;border-radius:50%;background:#07f}
    .disc svg{width:100%;height:100%;fill:#fff;fill-rule:evenodd}
    .disc.max{background:linear-gradient(135deg,#35c3ff,#4a45f2 55%,#9333dd)}.disc.tg{background:#2aabee}
    header .close{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:50%;color:var(--soft)}
    svg.icon{width:18px;height:18px;flex:none;fill:none;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
    header .back{display:flex;align-items:center;gap:4px;height:32px;padding:0 12px 0 8px;border-radius:16px;font-size:14px;color:var(--soft)}
    .back:not([hidden])~.mark,.back:not([hidden])~.name{display:none}
    .dial{position:relative;width:clamp(120px,calc(100vh - 400px),176px);aspect-ratio:1;margin:0 auto}
    .empty .dial{width:clamp(128px,calc(100vh - 400px),208px)}
    .edit .dial{width:min(100%,clamp(136px,calc(100vh - 460px),240px))}
    .ring{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    .ring line{stroke:#fff;stroke-opacity:.18;stroke-width:2;stroke-linecap:round;transition:stroke .2s,stroke-opacity .2s}
    .ring .on{stroke-opacity:.8}.ring .done{stroke:var(--accent);stroke-opacity:1}
    .frame{position:absolute;inset:9.5%;border-radius:50%;overflow:hidden;background:#0d0e0f}
    canvas{display:block;width:100%;height:100%}
    canvas.flip{transform:scaleX(-1)}
    .idle{display:none}
    .empty .frame{cursor:pointer;background:var(--raised);transition:background-color .15s}
    .empty .frame:hover{background:var(--hover)}
    .empty .idle{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:var(--muted);font-size:13px}
    .idle b{font-weight:400;font-size:44px;line-height:48px;color:var(--text);font-variant-numeric:tabular-nums}
    .edit .frame{cursor:grab;touch-action:none;user-select:none}
    .edit .frame.drag{cursor:grabbing}
    .edit .frame.drag:after{content:'';position:absolute;inset:0;pointer-events:none;
      background:linear-gradient(to right,transparent 33%,#ffffff90 33% 33.5%,transparent 33.5% 66.5%,#ffffff90 66.5% 67%,transparent 67%),
      linear-gradient(transparent 33%,#ffffff90 33% 33.5%,transparent 33.5% 66.5%,#ffffff90 66.5% 67%,transparent 67%)}
    .edit .time,.empty .time,.clip:not(.edit) .tools{display:none}
    .time{margin-top:12px;text-align:center;font-size:15px;font-weight:500;font-variant-numeric:tabular-nums}
    .tools{margin-top:8px;font-size:13px;font-variant-numeric:tabular-nums}
    .hint{text-align:center;margin:0 0 8px;color:var(--muted)}
    .line{display:flex;align-items:center;gap:8px;height:28px}
    .line b{font-weight:400;color:var(--soft)}
    .line span{margin-left:auto}
    .tools button{background:none;color:var(--soft);margin-left:auto;padding:4px 0;font-size:13px}
    .tools button:hover{color:var(--text)}
    .tools button:disabled{opacity:.45;cursor:default}
    input[type=range]{appearance:none;display:block;width:100%;height:20px;margin:0;cursor:pointer;background:none;border-radius:4px}
    input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;
      background:linear-gradient(to right,var(--text) var(--p,0%),#ffffff2e var(--p,0%))}
    input[type=range]::-webkit-slider-thumb{appearance:none;width:16px;height:16px;margin-top:-6px;border-radius:50%;background:var(--text)}
    input[type=range]:disabled{opacity:.45;cursor:default}
    [role=status]{margin-top:16px}
    .empty~[role=status]{text-align:center}
    h2{margin:0;font:600 17px/24px system-ui,sans-serif}
    p{margin:4px 0 0;color:var(--soft)}
    .alert h2{color:#f5c451}
    .footer{display:grid;gap:8px;margin-top:16px;position:sticky;bottom:0;background:var(--bg);box-shadow:0 0 0 8px var(--bg)}
    .footer:has(.cancel:not([hidden])):has(.action:not([hidden])){grid-template-columns:2fr 3fr}
    .footer button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 12px}
    .footer .action{background:var(--text);color:#18191b}
    .footer .action:hover{background:#fff}
    .footer .action.send{background:var(--accent);color:#1f0d06}
    .footer .action.send:hover{background:#ff7f56}
    .footer .action:disabled{background:var(--raised);color:var(--muted);cursor:default}
    .pick{display:block;width:100%;min-height:44px;margin-top:16px;background:var(--text);color:#18191b}
    .pick:hover{background:#fff}
    .clip:not(.empty)~.pick{margin-top:8px;background:none;color:var(--soft);font-size:14px}
    .clip:not(.empty)~.pick:hover{background:var(--raised);color:var(--text)}
    .supports{margin:16px 0 0;padding-top:12px;border-top:1px solid var(--line);font-size:12px;line-height:16px;color:var(--muted);text-align:center}
    .apps{display:flex;justify-content:space-between;margin-top:4px}
    .clip:not(.empty)~:is(.supports,.apps){display:none}
    .apps a{display:flex;align-items:center;justify-content:center;gap:8px;height:32px;padding:0 8px;border-radius:8px;
      font-size:13px;color:var(--muted);text-decoration:none;transition:background-color .15s,color .15s}
    .apps a[href]:hover{background:var(--raised);color:var(--text)}
    .apps .here{color:var(--text);font-weight:500}
    .credit{margin:12px 0 0;font-size:12px;line-height:16px;color:var(--muted);text-align:center}
    .credit a{color:var(--text);text-decoration:none;border-radius:4px}
    .clip:not(.empty)~.credit{display:none}
    .credit a:hover{text-decoration:underline}
    @media(prefers-reduced-motion:reduce){*,section{animation:none;transition:none}}
  `);
  root.adoptedStyleSheets=[css];
  const box=add('section',root);
  box.setAttribute('aria-label','CircleCam');
  const head=add('header',box);
  const back=add('button',head,'','back');back.type='button';back.hidden=true;
  function vector(parent,cls,box,children){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox',box);svg.setAttribute('aria-hidden','true');
    if(cls)svg.setAttribute('class',cls);
    for(const [tag,attrs] of children){
      const el=document.createElementNS(svg.namespaceURI,tag);
      for(const k in attrs)el.setAttribute(k,attrs[k]);
      svg.append(el);
    }
    parent.append(svg);return svg;
  }
  // The mark is the dial itself: seconds around a play sign.
  vector(head,'mark','0 0 24 24',[
    ['circle',{cx:12,cy:12,r:10,fill:'none',stroke:'#ff6b3d','stroke-width':2.5,pathLength:60,'stroke-dasharray':'3 2'}],
    ['path',{d:'M9.75 8.2v7.6L15.9 12Z',fill:'#f4f3f0',stroke:'#f4f3f0','stroke-width':1,'stroke-linejoin':'round'}]]);
  add('span',head,'CircleCam','name');
  const messengers=[
    ['vk','ВК','https://vk.com/im','0 0 24 24','M6.79 7.3H4.05c.13 6.24 3.25 9.99 8.72 9.99h.31v-3.57c2.01.2 3.53 1.67 4.14 3.57h2.84c-.78-2.84-2.83-4.41-4.11-5.01 1.28-.74 3.08-2.54 3.51-4.98h-2.58c-.56 1.98-2.22 3.78-3.8 3.95V7.3H10.5v6.92c-1.6-.4-3.62-2.34-3.71-6.92Z'],
    ['max','MAX','https://web.max.ru/','-11 -11 22 22','M6.417 .018C6.417-3.535 3.643-6.417 .105-6.417C-3.433-6.417-6.417-3.669-6.417-.017C-6.417 1.514-6.137 2.568-5.886 3.515C-5.681 4.289-5.493 4.991-5.493 5.825C-5.407 6.888-3.544 6.342-2.816 5.563C-2.762 5.505-2.672 5.492-2.607 5.538C-1.661 6.21-1.073 6.381 .139 6.381C3.555 6.381 6.417 3.572 6.417 .018ZM-3.074-.339C-2.785-2.169-1.475-3.338 .204-3.25C1.928-3.159 3.306-1.647 3.216 .083C3.126 1.813 1.598 3.168-.126 3.077C-.65 3.049-1.126 2.856-1.546 2.598C-1.605 2.562-1.681 2.569-1.732 2.617C-2.001 2.872-2.372 3.156-2.526 3.117C-2.889 3.023-3.313 1.176-3.074-.339Z'],
    ['tg','Telegram','https://web.telegram.org/','0 0 24 24','M16.906 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z']
  ];
  function badge(parent,[key,name,,box,d]){
    vector(add('span',parent,'','disc '+key),'',box,[['path',{d}]]);
    parent.append(name);
  }
  badge(add('div',head,'','app'),messengers.find(m=>m[0]===site.key));
  const close=add('button',head,'','close');
  close.type='button';close.title='Отключить файл и закрыть';close.setAttribute('aria-label',close.title);
  const warning='Когда видео закончится, кружок отправится автоматически. До этого можно отменить запись или отправить кружок раньше.';
  const footer=add('div',box,'','footer');
  const cancel=add('button',footer,'','cancel');
  const action=add('button',footer,'','action');
  action.type=cancel.type='button';footer.hidden=true;
  const labels={ready:site.openLabel,seeking:'Открываю…',preview:site.autoStart?'Сейчас начнётся…':'Начать запись',playing:'Отправить',end:'Отправить'};
  const paths={
    ready:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M10 8l6 4-6 4Z',
    preview:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10',
    send:'M3 3.2Q2 3 2.4 4.2L5.5 11 15 12 5.5 13 2.4 19.8Q2 21 3 20.8L22 12.6Q23 12 22 11.4Z',
    back:'M14 6L8 12L14 18',
    cancel:'M6 6L18 18M6 18L18 6'
  };
  function decorate(el,key,text){
    const solid=key==='preview'||key==='send';
    el.replaceChildren();
    vector(el,'icon','0 0 24 24',[['path',{d:paths[key],'fill-rule':'evenodd',
      fill:solid?'currentColor':'none',stroke:solid?'none':'currentColor'}]]);
    el.append(text);
  }
  decorate(back,'back','Назад');
  decorate(cancel,'cancel','Отмена');
  decorate(close,'cancel','');
  function renderAction(s){
    back.hidden=!s||!(s.state==='ready'||s.state==='preview'&&!site.autoStart)||!!s.busy||!!s.returning;
    back.title=s?.state==='preview'?'Вернуться к кадрированию':'Вернуться к выбору файла';
    footer.hidden=!s;
    if(!s)return;
    const active=['playing','end'].includes(s.state);
    cancel.hidden=!active||!!s.decision;
    action.disabled=!!s.busy||s.state==='seeking'||!!s.decision||s.state==='preview'&&site.autoStart;
    action.hidden=!!s.decision;
    footer.hidden=action.hidden&&cancel.hidden;
    action.classList.toggle('send',active);
    decorate(action,active?'send':s.state==='preview'?'preview':'ready',s.busy||labels[s.state]);
  }
  function visible(b){
    return b.getClientRects().length&&getComputedStyle(b).visibility==='visible'&&
      !b.closest('[inert],[aria-hidden="true"]');
  }
  function unique(selector){
    const hits=[...document.querySelectorAll(selector)].filter(visible);
    return hits.length===1?hits[0]:null;
  }
  const group='.VideoMessageRecorderScreen__recordGroup';
  const actions='.VideoMessageRecorderScreen__actions';
  function bindRecorder(s,b){
    s.requested=true;
    s.scope=b.closest('article,[role="dialog"],.VideoMessageRecorderScreen')||b.closest(actions)||b.closest(group);
  }
  function target(s,kind){
    const scope=s?.scope;
    if(!scope?.isConnected||!visible(scope))return null;
    if(kind==='send'&&site.shortest&&!(performance.now()-s.startedAt>=site.shortest))return null;
    const exact=[...scope.querySelectorAll(site[kind])].filter(visible);
    if(exact.length===1)return exact[0].matches(':disabled,[aria-disabled="true"]')?null:exact[0];
    // Fallback for VK builds with renamed controls.
    if(site.autoStart||scope.closest('.ChannelComposer,.ConvoComposer'))return null;
    const candidates=[...scope.querySelectorAll('button,[role="button"]')].filter(b=>{
      if(!visible(b)||b.closest('.ChannelComposer,.ConvoComposer,[class*="VideoMessageShapePicker"]')||
         b.matches('[class*="ChannelComposer__"],[class*="ConvoComposer__"],:disabled,[aria-disabled="true"]'))return false;
      const label=(b.getAttribute('aria-label')||b.title||b.textContent).trim();
      const names=[b,...b.querySelectorAll('svg,i,use')].map(n=>n.getAttribute('class')||'').join(' ');
      if(kind==='cancel')return /^(отмена$|отменить|удалить запись|cancel|discard)/i.test(label)||
        /Recorder\w*__cancel/i.test(names)||(!label&&b.closest(actions)&&/--cancel_|--dismiss_|--delete_/.test(names));
      if(/отмен|удал|закры|начать|cancel|delete|close|start/i.test(label))return false;
      return /^(отправить|опубликовать|send|publish)(\s|$)/i.test(label)||
        /Recorder\w*__(send|submit)|--send[_\s-]|--paper_plane_/i.test(names);
    });
    return candidates.length===1?candidates[0]:null;
  }
  function control(stage){
    if(stage==='ready')return unique(site.open);
    if(stage==='preview'&&site.record)return unique(site.record);
  }
  function press(b){
    if(!site.mousedown){b.click();return}
    for(const type of ['mousedown','mouseup'])b.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true}));
  }
  // The messenger still shows a recording that can be sent.
  function holds(s){
    return !!s.scope?.isConnected&&visible(s.scope)&&(!site.holds||s.scope.matches(site.holds));
  }
  function clearBusy(s){
    clearTimeout(s.guard);s.busy='';
    renderAction(s);
  }
  function decide(s,kind,native=false){
    if(!s||s!==session||s.decision||!valid()||!['playing','end'].includes(s.state))return;
    // Lock before dispatch. Stop, ended and VK click handlers can all run in one turn.
    s.decision=kind;
    const b=native?null:target(s,kind);
    const stop=kind==='cancel';
    clearBusy(s);
    // The last frame keeps being painted: MAX drops a recording whose camera goes silent.
    video.pause();video.onended=null;
    counter.textContent=stop?'Автоотправка отключена':'Запись окончена';
    const fallback=stop?`Если таймер ${app} идёт, нажми ${site.autoStart?'корзину':'красный крестик'} ${site.where}.`:
      `Если таймер ${app} идёт, нажми стрелку отправки ${site.where}. Иначе проверь чат.`;
    const manual=()=>show((stop?'Проверь отмену в ':'Проверь отправку в ')+app,fallback,'alert');
    s.retry=setTimeout(()=>{
      if(session!==s)return;
      manual();offerFile('Выбрать следующее видео');
    },1500);
    if(!native&&!b){manual();return}
    show(stop?'Отменяю запись…':'Отправляю кружок…',site.key==='tg'?'Это займёт пару секунд.':`Дождись закрытия окна ${app}.`);
    if(!native)press(b);
  }
  function nativeChoice(e){
    const s=session;
    if(!e.isTrusted||!s||s.decision||!['playing','end'].includes(s.state))return;
    if(e.type==='pointerdown'&&e.button!==0)return;
    if(e.type==='keydown'){
      if(e.key==='Escape'&&site.escape!==false)decide(s,'cancel',true);
      return;
    }
    if(e.target===host||!s.scope?.contains(e.target))return;
    const b=e.target.closest?.('button,[role="button"]');
    if(!b)return;
    if(b===target(s,'send'))decide(s,'send',true);
    // MAX also has pause and camera buttons there. They do not end the recording.
    else if(!site.autoStart||b===target(s,'cancel'))decide(s,'cancel',true);
  }
  cancel.onkeydown=e=>{if(e.isTrusted&&['Enter',' '].includes(e.key)&&session)session.hold=true};
  cancel.onpointerdown=e=>{if(e.isTrusted&&e.button===0&&session)session.hold=true};
  cancel.onclick=e=>{if(e.isTrusted)decide(session,'cancel')};
  action.onclick=e=>{
    const s=session;
    if(!e.isTrusted||e.detail>1||!s||action.disabled||s.busy||!valid())return;
    const stage=s.state;
    if(stage==='playing'||stage==='end'){
      if(site.autoStart&&!target(s,'send')){
        show('Ещё чуть-чуть',site.tooShort);return;
      }
      decide(s,'send');return;
    }
    if(stage!=='ready'&&!liveVideo(s))return;
    const b=control(stage);
    const fallback=stage==='ready'?site.missing:'Нажми синюю кнопку записи в ВК. '+warning;
    if(!b&&stage==='ready'&&site.voice&&unique(site.voice)){
      show('Включи запись видео','Нажми правой кнопкой на микрофон у поля сообщения и выбери видеосообщение. Микрофон сменится значком кружка, Telegram запомнит выбор.','alert');return;
    }
    if(!b||b.matches(':disabled,[aria-disabled="true"]')){
      show('Не вижу кнопку кружка',fallback,'alert');return;
    }
    s.busy=stage==='ready'?'Открываю…':'Запускаю…';
    renderAction(s);
    s.guard=setTimeout(()=>{
      if(session!==s||s.state!==stage)return;
      clearBusy(s);show(site.key==='tg'?'Запись не началась':'Проверь окно '+app,fallback,'alert');
    },2600);
    if(stage==='preview')bindRecorder(s,b);
    press(b);
  };
  const clip=add('div',box,'','clip empty');
  const video=add('video',clip);video.hidden=true;
  video.playsInline=true;video.preload='auto';video.disablePictureInPicture=true;
  const dial=add('div',clip,'','dial');
  // One tick is one second: the chosen fragment is lit and fills up while it is being recorded.
  const ticks=[...vector(dial,'ring','0 0 240 240',Array.from({length:60},(_,i)=>
    ['line',{x1:120,x2:120,y1:2,y2:i%5?10:15,transform:`rotate(${i*6+3} 120 120)`}])).children];
  function light(length,done=0){
    ticks.forEach((tick,i)=>{
      const cls=i<done?'done':i<length?'on':'';
      if((tick.getAttribute('class')||'')!==cls)tick.setAttribute('class',cls);
    });
  }
  const frame=add('div',dial,'','frame');
  const idle=add('div',frame,'','idle');
  add('b',idle,'1:00');idle.append('максимум');
  frame.setAttribute('role','group');frame.setAttribute('aria-label','Перемести видео мышью или стрелками');
  const tools=add('div',clip,'','tools');
  const hint=add('p',tools,'','hint');
  function slider(parent,label,max,step,min=0){
    const el=add('input',parent);el.type='range';el.min=min;el.max=max;el.step=step;el.value=min;
    el.setAttribute('aria-label',label);return el;
  }
  const scaleRow=add('div',tools,'','line');
  add('b',scaleRow,'Масштаб');
  const scaleValue=add('output',scaleRow);
  const reset=add('button',scaleRow,'Сбросить');reset.type='button';
  const zoom=slider(tools,'Масштаб',4,.01,1);
  const timeline=add('div',tools,'','line');
  const timelineName=add('b',timeline);
  const timeValue=add('span',timeline);
  const seek=slider(tools,'Начало фрагмента',60,.1);
  const time=add('div',clip,'','time');
  const counter=add('span',time);
  const note=add('div',box);note.setAttribute('role','status');
  const title=add('h2',note), detail=add('p',note);
  function show(a,b,cls=''){title.textContent=a;detail.textContent=b;note.className=cls}
  box.append(footer);
  const pick=add('button',box,'Выбрать видео','pick');pick.type='button';
  add('p',box,'Поддерживает','supports');
  const apps=add('nav',box,'','apps');apps.setAttribute('aria-label','Где работает CircleCam');
  for(const m of messengers){
    const link=add('a',apps,'',m[0]===site.key?'here':'');
    if(m[0]===site.key)link.setAttribute('aria-current','page');
    else{link.href=m[2];link.target='_blank';link.rel='noopener noreferrer'}
    badge(link,m);
  }
  const credit=add('p',box,'Создано imzolart · ','credit');
  const author=add('a',credit,'@this_special');
  author.href='https://t.me/this_special';author.target='_blank';author.rel='noopener noreferrer';
  const input=add('input',box);input.type='file';input.accept='video/*,.mp4,.mov,.webm,.m4v,.mkv,.avi,.ogv';input.hidden=true;
  show('Кружок из видео','Выбери файл и подгони кадр. На время записи он заменит камеру и микрофон в этой вкладке.');
  document.documentElement.appendChild(host);
  // MAX marks everything around its recorder as inert. Keep our own controls usable.
  const inertGuard=new MutationObserver(()=>{if(host.inert)host.inert=false});
  inertGuard.observe(host,{attributes:true,attributeFilter:['inert']});
  let session=null,url='',ctx=null,source=null,closed=false,drag=null;
  function valid(){
    if(!closed&&host.isConnected)return true;
    cleanup();return false;
  }
  // Release only this file. Keep the panel and its file chooser for the next clip.
  function releaseFile(){
    for(const type of ['pointerdown','click','keydown'])window.removeEventListener(type,nativeChoice,true);
    window.removeEventListener('click',recordClick,true);
    window.removeEventListener('keydown',manualStart,true);
    const s=session;session=null;clearTimeout(s?.guard);renderAction(null);
    endDrag();frame.replaceChildren(idle);clip.classList.remove('edit');
    s?.cancelSeek?.();
    clearTimeout(s?.delay);clearTimeout(s?.retry);clearInterval(s?.paintTimer);
    s?.restore?.();
    source?.disconnect();
    if(s)for(const track of s.tracks)track.stop();
    video.onended=video.onerror=video.onloadeddata=video.onseeked=null;
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url='';clip.classList.add('empty');counter.textContent='';light(0);
  }
  function offerFile(label){
    pick.textContent=label;pick.hidden=false;
  }
  function cleanup(){
    if(closed)return;
    closed=true;clearInterval(watch);inertGuard.disconnect();
    window.removeEventListener('pagehide',cleanup);
    releaseFile();
    ctx?.close().catch(()=>{});
    host.remove();
  }
  const watch=setInterval(()=>{
    if(!valid())return;
    const s=session;
    if(!s||s.state==='ready'||s.state==='seeking')return;
    if(s.returning){
      if(!liveVideo(s)||(s.modal&&(!s.modal.isConnected||!visible(s.modal))))return resumeEdit(s);
      if(performance.now()-s.returning>900){
        s.returning=0;clearBusy(s);
        show('Закрой окно записи ВК','Нажми крестик в самом ВК. Настройки кадра сохранятся.');
      }
      return;
    }
    if(liveVideo(s)){
      s.idleSince=null;
      // VK sometimes records a processed stream. Its send control confirms the transition.
      if(s.state==='preview'&&!site.autoStart){
        if(s.requested&&target(s,'send')&&!control('preview'))play(s);
        else checkMirror(s);
      }
      if(s.state==='end')autoSend(s);
      return;
    }
    // VK can request a new track while switching from preview to recording.
    if(s.state==='preview'){
      s.idleSince??=performance.now();
      if(performance.now()-s.idleSince<500)return;
    }
    if(s.state==='preview'||s.decision==='cancel')return resumeEdit(s);
    // MAX and Telegram A release the camera at their own time limit and keep the clip.
    if(site.autoStart&&!s.decision&&holds(s)){
      if(s.state==='playing'){
        s.state='end';s.endedAt=performance.now();video.onended=null;video.pause();clearBusy(s);
      }
      return autoSend(s);
    }
    // Both Send and Cancel release the camera. Neither proves publication.
    const remaining=Math.max(0,s.to-video.currentTime);
    releaseFile();
    if(s.decision==='send')show('Запись завершена','Проверь кружок в чате.');
    else if(remaining>1.2)show('Запись остановлена','До конца видео оставалось '+Math.ceil(remaining)+' с. Если отправил кружок, проверь его в чате.');
    else show('Запись завершена','Проверь конец кружка в чате.');
    offerFile('Выбрать следующее видео');
  },100);
  close.onclick=e=>{if(e.isTrusted)cleanup()};
  window.addEventListener('pagehide',cleanup,{once:true});
  function editorMessage(s){
    show('Подгони кадр',(s.long?`Выбери начало фрагмента длиной до ${site.limit} секунд.`:'Ползунок «Начало» задаёт старт записи.')+
      ' Затем открой нужный чат.'+(site.autoStart?' Запись начнётся сразу, без просмотра.':''),'go');
    offerFile('Выбрать другое видео');
  }
  function resumeEdit(s){
    if(session!==s||!valid())return;
    clearTimeout(s.retry);clearTimeout(s.delay);clearInterval(s.paintTimer);
    video.onended=null;video.pause();
    for(const t of s.out){t.stop();s.tracks.delete(t)}
    s.out.clear();
    Object.assign(s,{state:'ready',requested:false,returning:0,endedAt:0,startedAt:0,scope:null,decision:null,hold:false,modal:null,idleSince:null,pending:null});
    clearBusy(s);counter.textContent='';
    if(Math.abs(video.currentTime-s.from)>.001)video.currentTime=s.from;
    edit(s);editorMessage(s);
  }
  back.onclick=e=>{
    const s=session;
    if(!e.isTrusted||!s||s.busy||!valid())return;
    if(s.state==='ready'){
      releaseFile();offerFile('Выбрать видео');
      show('Кружок из видео','Выбери видео и подгони кадр под круг.');return;
    }
    if(s.state!=='preview')return;
    const record=recordButton();
    // The close button sits in the modal header, outside the recorder screen itself.
    const modal=record?.closest('.VideoMessageRecorderModal,article,[role="dialog"]')||record?.closest('.VideoMessageRecorderScreen');
    const buttons=modal?[...modal.querySelectorAll('button,[role="button"]')].filter(b=>{
      if(!visible(b)||b.disabled||b===record||b.closest('[class*="ShapePicker"]'))return false;
      const label=b.getAttribute('aria-label')||b.title||b.textContent.trim();
      return /^(закрыть|close|отмена|cancel)(\s|$)/i.test(label)||(!label&&b.closest('[class*="ModalPage__TopRight"],[class*="ModalPanel__TopRight"]'));
    }):[];
    if(buttons.length!==1){
      show('Закрой окно записи ВК','Нажми крестик в самом ВК. Настройки кадра сохранятся.');return;
    }
    s.modal=modal;s.returning=performance.now();s.busy='Возвращаюсь…';
    clearTimeout(s.delay);renderAction(s);buttons[0].click();
  };
  function canChoose(){
    return !session||session.state==='ready'||session.state==='end'||!!session.decision;
  }
  pick.onclick=frame.onclick=e=>{
    if(e.currentTarget===frame&&session)return;
    if(!e.isTrusted||pick.hidden||!canChoose()||!valid())return;
    try{
      ctx??=new AudioContext();
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      input.click();
    }catch{show('Нет доступа к звуку','Обнови вкладку и открой CircleCam снова.','alert')}
  };
  input.onchange=e=>{
    if(!e.isTrusted||!input.files.length)return;
    const file=input.files[0];input.value='';
    if(!valid()||!canChoose())return;
    // Opening and cancelling the picker must leave the previous selection intact.
    if(session)releaseFile();
    function invalid(reason){
      releaseFile();offerFile('Выбрать видео');show('Выбери другой файл',reason,'alert');
    }
    if(!file.size)return invalid('Файл пуст. Выбери видео со своего компьютера.');
    pick.hidden=true;
    show('Открываю видео…','Дождись первого кадра.');
    video.onerror=()=>invalid('Chrome не смог открыть видео. Попробуй MP4 с видео H.264 и звуком AAC.');
    video.onloadeddata=()=>{
      if(!valid()||session)return;
      video.onloadeddata=null;
      if(!video.videoWidth||!video.videoHeight||!Number.isFinite(video.duration)||video.duration<=0)
        return invalid('Не удалось прочитать кадр или длительность. Попробуй MP4 с видео H.264.');
      if(ctx.state!=='running')return invalid('Chrome приостановил звук. Выбери файл ещё раз.');
      const s=session={tracks:new Set(),out:new Set(),state:'ready',
        x:video.videoWidth/2,y:video.videoHeight/2,zoom:1,flip:site.mirrors,misses:0,
        from:0,to:Math.min(video.duration,site.limit),long:video.duration>site.limit};
      video.onerror=()=>failure(s);
      try{prepare(s)}catch{failure(s)}
    };
    url=URL.createObjectURL(file);video.src=url;
  };
  function failure(s){
    if(session!==s)return;
    releaseFile();offerFile('Выбрать видео');
    show('Не удалось воспроизвести видео',`Если в ${app} идёт запись, отмени её. Затем выбери файл ещё раз.`,'alert');
  }
  function liveVideo(s){
    return [...s.out].some(t=>t.kind==='video'&&t.readyState==='live');
  }
  // Coordinates are expressed in the decoded video's pixels. The CSS circle
  // and guides never enter the square stream sent to the VK recorder.
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function paint(s){
    if(session!==s||video.readyState<2||video.seeking)return;
    const w=video.videoWidth,h=video.videoHeight;
    const side=Math.min(w,h)/s.zoom;
    s.x=clamp(s.x,side/2,w-side/2);
    s.y=clamp(s.y,side/2,h-side/2);
    // Pre-flip the outgoing frame when the messenger flips it back. CSS keeps our own view normal.
    s.paint.setTransform(s.flip?-1:1,0,0,1,s.flip?s.size:0,0);
    s.paint.drawImage(video,s.x-side/2,s.y-side/2,side,side,0,0,s.size,s.size);
    s.canvas.classList.toggle('flip',s.flip);
  }
  // The recorder preview shows exactly what will be recorded. If it is reversed, the messenger
  // has changed its mirroring, so flip our output instead of sending unreadable text.
  const probe=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  probe.canvas.width=probe.canvas.height=24;
  function sample(image,w,h,flip){
    const side=Math.min(w,h);
    probe.setTransform(flip?-1:1,0,0,1,flip?24:0,0);
    probe.drawImage(image,(w-side)/2,(h-side)/2,side,side,0,0,24,24);
    return probe.getImageData(0,0,24,24).data;
  }
  function checkMirror(s){
    const view=unique(site.preview);
    if(!view||view.readyState<2||!view.videoWidth||performance.now()<s.mirrorAt)return;
    const shown=sample(view,view.videoWidth,view.videoHeight,false);
    const differs=flip=>sample(s.canvas,s.size,s.size,flip).reduce((sum,v,i)=>sum+Math.abs(v-shown[i]),0)/shown.length;
    const right=differs(s.flip),reversed=differs(!s.flip);
    s.misses=right>reversed*1.6&&right-reversed>2?s.misses+1:0;
    if(s.misses<3)return;
    s.flip=!s.flip;s.misses=0;s.mirrorAt=performance.now()+800;
  }
  function clock(t){
    const sec=Math.floor(t);
    return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  }
  function updateCrop(s){
    if(s!==session||s.state!=='ready')return;
    paint(s);
    reset.disabled=s.zoom===1&&s.x===video.videoWidth/2&&s.y===video.videoHeight/2;
    scaleValue.textContent=Math.round(100*s.zoom)+'%';
    hint.textContent=s.zoom>1?'Перетащи видео внутри круга':
      video.videoWidth===video.videoHeight?'Приблизь, чтобы сдвинуть кадр':
      video.videoWidth>video.videoHeight?'Двигай видео влево и вправо':'Двигай видео вверх и вниз';
    const stamp=t=>clock(t)+','+Math.floor((t+0.00001)*10)%10;
    timeValue.textContent=stamp(s.from)+' – '+stamp(s.to);
    seek.setAttribute('aria-valuetext',stamp(s.from));
    for(const el of [zoom,seek])el.style.setProperty('--p',100*(el.value-el.min)/((el.max-el.min)||1)+'%');
    light(s.to-s.from);
  }
  function endDrag(){
    const prev=drag;drag=null;frame.classList.remove('drag');
    if(prev&&frame.hasPointerCapture(prev.id))frame.releasePointerCapture(prev.id);
  }
  frame.onpointerdown=e=>{
    const s=session;
    if(s?.state!=='ready'||e.button!==0||drag)return;
    e.preventDefault();frame.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:s.x,cy:s.y,
      ratio:Math.min(video.videoWidth,video.videoHeight)/s.zoom/frame.getBoundingClientRect().width};
    frame.classList.add('drag');
  };
  frame.onpointermove=e=>{
    const s=session;
    if(!drag||drag.id!==e.pointerId||s?.state!=='ready')return;
    s.x=drag.cx-(e.clientX-drag.x)*drag.ratio;
    s.y=drag.cy-(e.clientY-drag.y)*drag.ratio;
    updateCrop(s);
  };
  frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId)endDrag();
  };
  frame.onkeydown=e=>{
    const s=session,delta={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(!delta||s?.state!=='ready')return;
    e.preventDefault();e.stopPropagation();
    const step=Math.min(video.videoWidth,video.videoHeight)/s.zoom/(e.shiftKey?10:100);
    s.x+=delta[0]*step;s.y+=delta[1]*step;updateCrop(s);
  };
  zoom.oninput=()=>{
    if(session?.state!=='ready')return;
    session.zoom=Number(zoom.value);updateCrop(session);
  };
  reset.onclick=()=>{
    const s=session;if(s?.state!=='ready')return;
    s.x=video.videoWidth/2;s.y=video.videoHeight/2;s.zoom=1;zoom.value=1;updateCrop(s);
  };
  seek.oninput=()=>{
    const s=session;if(s?.state!=='ready')return;
    const at=Number(seek.value);
    s.from=at;s.to=Math.min(video.duration,at+site.limit);
    try{video.currentTime=at;updateCrop(s)}catch{failure(s)}
  };
  function edit(s){
    clip.classList.add('edit');frame.tabIndex=0;
    zoom.value=s.zoom;
    seek.max=Math.max(0,Math.floor((video.duration-.1)*10)/10);
    seek.value=s.from;seek.disabled=Number(seek.max)===0;
    timelineName.textContent='Начало';
    video.onseeked=()=>updateCrop(s);
    updateCrop(s);
  }
  function lockCrop(s){
    s.state='seeking';clearBusy(s);endDrag();pick.hidden=true;
    frame.tabIndex=-1;clip.classList.remove('edit');light(s.to-s.from);
    show('Готовлю кружок…','Открываю выбранный фрагмент.');
    video.onseeked=null;
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{fail();failure(s)},8000);
      function clear(){clearTimeout(timeout);video.onseeked=null;s.cancelSeek=null}
      function fail(){clear();reject(new DOMException('Файл недоступен','NotAllowedError'))}
      function ready(){
        if(session!==s||!valid())return fail();
        clear();s.state='preview';clearBusy(s);
        s.mirrorAt=performance.now()+800;
        draw(s);s.paintTimer=setInterval(()=>draw(s),33);
        if(site.autoStart)show(app+' готовит запись…','Видео запустится само. '+warning,'go');
        else show('Выбери рамку в ВК',warning,'go');
        resolve();
      }
      s.cancelSeek=fail;
      if(!video.seeking&&Math.abs(video.currentTime-s.from)<.001)return ready();
      video.onseeked=ready;
      try{video.currentTime=s.from}catch{fail();failure(s)}
    });
  }
  function draw(s){
    if(s!==session||!valid())return;
    if(s.decision)return paint(s);
    if(s.state==="playing"&&video.currentTime>=s.to)return finish(s);
    paint(s);
    const left=Math.max(0,s.to-video.currentTime);
    const value=s.state==='end'?'Видео закончилось':s.state==='playing'?
      'Осталось '+(left<3?left.toFixed(1).replace('.',','):Math.ceil(left))+' с':
      'Кружок · '+Math.ceil(s.to-s.from)+' с';
    if(counter.textContent!==value)counter.textContent=value;
    light(s.to-s.from,s.state==='end'?60:s.state==='playing'?video.currentTime-s.from:0);
  }
  function finish(s){
    if(session!==s||s.decision||s.state!=='playing'||!valid())return;
    if(!liveVideo(s))return;
    s.state='end';s.endedAt=performance.now();clearBusy(s);video.pause();draw(s);
    if(s.requested&&!s.hold){autoSend(s);return}
    show('Нажми «Отправить»','Автоотправка отключена. Проверь окно записи '+app+'.');
  }
  // MAX enables Send only after two seconds and while the clip is not being processed.
  function autoSend(s){
    if(session!==s||s.decision||s.state!=='end'||!s.requested||s.hold)return;
    const waited=performance.now()-s.endedAt;
    if(target(s,'send')||liveVideo(s)&&waited>4000){decide(s,'send');return}
    if(liveVideo(s)||waited<10000)return;
    resumeEdit(s);
    show(app+' остановил запись','Отмени запись '+site.where+' и попробуй ещё раз. Настройки кадра сохранены.','alert');
  }
  function play(s){
    if(!s||s!==session||s.returning||s.state!=='preview'||!valid()||!liveVideo(s))return;
    clearTimeout(s.delay);s.state='playing';clearBusy(s);
    show('Идёт запись',s.requested?'В конце видео кружок отправится сам.'+(site.mirrorNote||' Можешь отправить его сейчас или отменить запись.'):'Автоотправка отключена. Отправь кружок стрелкой в '+app+'.','go');
    video.onended=()=>finish(s);
    roll(s);
  }
  function roll(s){
    // An immediate pause rejects play() with AbortError. That is not a playback failure.
    video.play().catch(e=>{if(e?.name!=='AbortError')failure(s)});
  }
  // The VK preview can be open indefinitely. Requesting the camera alone never advances the file.
  // Recovery for VK builds where the recorder and its preview both use processed tracks.
  function manualStart(e){
    if(!e.isTrusted||e.repeat||!e.altKey||e.ctrlKey||e.metaKey||e.code!=='KeyK'||
       session?.state!=='preview'||!liveVideo(session))return;
    e.preventDefault();e.stopPropagation();play(session);
  }
  function recordButton(){return control('preview')}
  function recordClick(e){
    const s=session;
    if(site.autoStart||!e.isTrusted||!s||s.state!=='preview'||e.target===host||!valid()||!liveVideo(s))return;
    const control=e.target.closest?.('button,[role="button"],[aria-label],[title]')||e.target;
    const label=['aria-label','title'].map(k=>control.getAttribute?.(k)||'').join(' ').trim();
    if(/закрыть|отмен|отправ|cancel|close|send/i.test(label))return;
    // Some VK versions record a processed canvas. Match only a manual click below the file preview.
    if(recordButton()){
      if(recordButton().contains(e.target))bindRecorder(s,recordButton());
      return;
    }
    const nearPreview=[...document.querySelectorAll('video')].some(v=>{
      if(!v.srcObject?.getVideoTracks?.().some(t=>s.out.has(t)))return false;
      const r=v.getBoundingClientRect();
      return r.width>=140&&r.height>=140&&e.clientX>=r.right-r.width*.24&&e.clientX<=r.right+38&&
        e.clientY>=r.bottom+6&&e.clientY<=r.bottom+Math.min(260,r.height*.65);
    });
    if(!nearPreview&&!/^(начать запись|записать( кружок| видеосообщение)?|start recording)( |$)/i.test(label))return;
    clearTimeout(s.delay);s.delay=setTimeout(()=>play(s),140);
  }
  function prepare(s){
    const devices=navigator.mediaDevices;
    if(!devices?.getUserMedia)throw Error('media unavailable');
    // A media element can be bound to only one Web Audio source in its lifetime.
    source??=ctx.createMediaElementSource(video);
    const dest=ctx.createMediaStreamDestination();source.connect(dest);
    s.dest=dest;s.audio=dest.stream.getAudioTracks()[0];s.tracks.add(s.audio);
    const canvas=s.canvas=add('canvas',frame);
    s.size=canvas.width=canvas.height=Math.min(1080,video.videoWidth,video.videoHeight);
    s.paint=canvas.getContext('2d',{alpha:false});
    s.image=canvas.captureStream(30).getVideoTracks()[0];s.tracks.add(s.image);
    idle.remove();clip.classList.remove('empty');edit(s);
    function keep(t){
      if(s.out.has(t))return;
      s.out.add(t);s.tracks.add(t);
      const clone=t.clone;
      Object.defineProperty(t,'clone',{configurable:true,value:function(...args){
        const copy=Reflect.apply(clone,this,args);
        if(session===s&&this===t)keep(copy);
        return copy;
      }});
    }
    function keepStream(stream){
      const clone=stream.clone;
      Object.defineProperty(stream,'clone',{configurable:true,value:function(...args){
        const copy=Reflect.apply(clone,this,args);
        if(session===s&&this===stream&&stream.getTracks().every(t=>s.out.has(t))){
          copy.getTracks().forEach(keep);keepStream(copy);
        }
        return copy;
      }});
    }
    let released=false;
    const camera=devices.getUserMedia;
    async function supply(c){
      // A page script may keep this function after the file is gone.
      if(released)return Reflect.apply(camera,devices,[c]);
      // A voice message recorded while a file waits here needs the real microphone.
      if(site.autoStart&&s.state==='ready'&&!c?.video)return Reflect.apply(camera,devices,[c]);
      if(s!==session||!valid()||s.state==='end'||(!c?.video&&!c?.audio))
        throw new DOMException('Файл недоступен','NotAllowedError');
      if(c.video&&s.state==='ready')s.pending=lockCrop(s);
      if(s.state==='seeking')await s.pending;
      if(s!==session||!valid()||s.state==='end')
        throw new DOMException('Файл недоступен','NotAllowedError');
      const stream=new MediaStream();
      for(const [enabled,master] of [[c.video,s.image],[c.audio,s.audio]]){
        if(!enabled)continue;
        const t=master.clone();keep(t);stream.addTrack(t);
      }
      keepStream(stream);
      return stream;
    }
    const previous=Object.getOwnPropertyDescriptor(devices,'getUserMedia');
    const undo=[];
    function hook(name,after){
      const proto=window.MediaRecorder?.prototype;
      const descriptor=proto&&Object.getOwnPropertyDescriptor(proto,name);
      if(!descriptor?.configurable||typeof descriptor.value!=='function')return;
      function wrapped(...args){
        const result=Reflect.apply(descriptor.value,this,args);
        try{
          if(session===s&&this.stream.getVideoTracks().length&&
             this.stream.getTracks().some(t=>s.out.has(t)||(t.canvas&&t.canvas===canvas)))after(this);
        }catch{/* Leave the page recorder running. */}
        return result;
      }
      Object.defineProperty(proto,name,{...descriptor,value:wrapped});
      undo.push(()=>{if(proto[name]===wrapped)Object.defineProperty(proto,name,descriptor)});
    }
    hook('start',recorder=>{
      if(s.state!=='preview')return;
      s.startedAt=performance.now();
      if(site.autoStart){s.scope=unique(site.recorder);s.requested=!!s.scope}
      clearTimeout(s.delay);
      s.delay=setTimeout(()=>{if(recorder.state==='recording')play(s)},65);
    });
    // MAX can pause a recording, also while it switches cameras. The file waits with it.
    hook('pause',()=>{
      if(s.state!=='playing'||s.decision)return;
      video.pause();show('Пауза','Продолжи запись в '+app+' или отправь то, что уже записано.');
    });
    hook('resume',()=>{
      if(s.state!=='playing'||s.decision)return;
      show('Идёт запись','В конце видео кружок отправится сам.','go');roll(s);
    });
    // The real camera is not used, so its blocked state must not stop the recorder.
    const permissions=navigator.permissions;
    if(permissions?.query){
      const query=permissions.query;
      const answer=async function(request){
        const status=await Reflect.apply(query,permissions,[request]);
        if(released||status.state!=='denied'||!['camera','microphone'].includes(request?.name))return status;
        return Object.assign(new EventTarget(),{name:request.name,state:'granted',onchange:null});
      };
      const own=Object.getOwnPropertyDescriptor(permissions,'query');
      Object.defineProperty(permissions,'query',{value:answer,configurable:true,writable:true});
      undo.push(()=>{
        if(permissions.query!==answer)return;
        if(own)Object.defineProperty(permissions,'query',own);else delete permissions.query;
      });
    }
    s.restore=()=>{
      released=true;
      if(devices.getUserMedia===supply){
        if(previous)Object.defineProperty(devices,'getUserMedia',previous);
        else delete devices.getUserMedia;
      }
      for(const fn of undo)fn();
    };
    Object.defineProperty(devices,'getUserMedia',{value:supply,configurable:true,writable:true});
    for(const type of ['pointerdown','click','keydown'])window.addEventListener(type,nativeChoice,true);
    window.addEventListener('click',recordClick,true);
    window.addEventListener('keydown',manualStart,true);
    renderAction(s);
    editorMessage(s);
  }
  return 'ready';
}
