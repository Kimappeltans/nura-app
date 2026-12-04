/* Isolated design preview. The real app and account data are never accessed. */
(() => {
  const screen = document.querySelector('#app-screen');
  const navigation = document.querySelector('.app-navigation');
  const announce = document.querySelector('#app-announcement');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    home: '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>',
    tasks: '<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M7 3v5M17 3v5M7 14h3M14 14h3"/>',
    you: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  const button = (label, action, style = '', attrs = '') => `<button type="button" class="app-button ${style}" data-action="${action}" ${attrs}>${label}</button>`;
  const back = (to = 'home', label = 'Back') => `<button type="button" class="app-back" data-action="${to}">${label}</button>`;
  const seed = () => [
    { id: 'sam', title: 'Reply to Sam', minutes: 10, reason: 'Already started', label: 'people' },
    { id: 'launch', title: 'Write the launch email', minutes: 30, reason: 'Fits before 9:00 PM', label: 'work' },
    { id: 'credit', title: 'Check the credit card statement', minutes: 15, reason: 'A short thing you can finish today', label: 'money' },
    { id: 'board', title: 'Pull the Q3 numbers: revenue, burn and runway', minutes: 30, reason: 'Next move on Prepare the Q4 board deck', label: 'work', project: 'Prepare the Q4 board deck', first: 'Open the finance sheet and copy revenue by month.' }
  ];
  const seedSteps = () => [
    { title: 'Pull the Q3 numbers: revenue, burn and runway', first: 'Open the finance sheet and copy revenue by month.', minutes: 30 },
    { title: 'Ask Priya for the product metrics: active users and retention', first: 'Send Priya two lines with a Thursday deadline.', minutes: 10 },
    { title: 'Write the quarter’s story in three sentences', first: 'Open a note: what went well, what didn’t, what’s next.', minutes: 15 },
    { title: 'Copy last quarter’s deck and set the structure', first: 'Find the previous deck and make a copy.', minutes: 20 }
  ];
  let tasks = seed(), steps = seedSteps(), view = 'home', chosen = 'sam', done = 2;
  let pattern = true, showWhy = false, message = '', result = '', rejected = false;
  let session = null, seconds = 0, nextId = 1;
  // Carry a landing-demo task in the fragment, which is never sent to the server.
  const incoming = new URLSearchParams(location.hash.slice(1));
  if (incoming.get('task')) {
    const title = incoming.get('task').slice(0, 600);
    tasks.unshift({ id: 'from-landing', title, minutes: Math.min(240, Math.max(1, Number(incoming.get('minutes')) || 10)), label: window.NuraParser.parseTask(title).label || 'personal', reason: 'From what you just told Nu' });
    chosen = 'from-landing'; view = 'focus';
    history.replaceState(null, '', location.pathname + location.search);
  }
  const current = () => tasks.find(t => t.id === chosen) || tasks[0];
  const choose = id => { chosen = id; showWhy = false; };
  const estimate = task => task?.budget || (task?.minutes ? Math.round(task.minutes * (pattern && task.label === 'work' ? 1.5 : 1)) : null);
  const taskRow = task => `<button type="button" class="app-row" data-action="open" data-id="${esc(task.id)}"><span><b>${esc(task.title)}</b>${task.project ? `<small>${esc(task.project)}</small>` : ''}</span><span class="minutes">${task.minutes ? task.minutes + ' min' : ''}</span></button>`;
  const day = () => `<div class="app-day"><svg viewBox="0 0 360 130" aria-label="Your day from 7 AM to 9 PM, ${done} done"><path d="M15 106H345" stroke="#B8B3A7" fill="none"/><path d="M30 106Q180 -15 330 106" fill="none" stroke="#27231D" stroke-width="1.6"/><circle cx="30" cy="106" r="3.5" fill="#27231D"/><circle cx="330" cy="106" r="3.5" fill="#27231D"/>${Array.from({length:Math.min(done,5)},(_,i)=>`<circle cx="${92+i*28}" cy="${64-i*5}" r="5" fill="#FF6B35" stroke="#FAF7EF" stroke-width="2"/>`).join('')}<image href="assets/ra-small.webp" x="257" y="36" width="43" height="48"/><path d="M279 84v22" stroke="#736C5D" stroke-dasharray="2 3"/></svg><div class="day-ends"><span><b>7:00</b>Start</span><span class="day-done">${done} done</span><span><b>9:00</b>Day ends</span></div></div>`;
  const pickCard = task => task ? `<div class="app-pick"><img class="pick-nu" src="assets/nu-hug-still.webp" alt="Nu holding the rest"><span class="pick-label">${task.project ? esc(task.project) : 'Nu found this one'}</span><h2 class="pick-title">${esc(task.title)}</h2><p class="pick-reason">${esc(task.reason)}</p><div class="pick-bottom"><button type="button" class="pick-begin" data-action="focus">Begin</button><span class="pick-min">${task.minutes || ''}<small>${task.minutes ? ' min' : ''}</small></span></div></div>` : `<div class="app-centered"><h2 class="app-title">Everything is held.</h2><p class="app-caption">You don’t need to find more to do.</p>${button('Tell Nu something else','capture','primary')}</div>`;
  const art = () => `<div class="app-focus-art"><img class="nu" src="assets/nu-wave.webp" alt="Nu"><img class="ra" src="assets/ra-hello.webp" alt="Ra"></div>`;
  const runningPill = () => session && !['session','wrap'].includes(view) ? button('Return to your focus session','session','dark') : '';
  const top = () => `<div class="app-top"><span class="wordmark" role="img" aria-label="Nura"></span><img class="app-avatar" src="assets/nu-wave.webp" alt="Nu"></div>`;
  const home = () => {
    const task = current(); const others = tasks.filter(t => t.id !== task?.id).slice(0,matchMedia('(max-height:860px) and (max-width:600px)').matches ? 1 : 2).reverse();
    return `${top()}${runningPill()}<h1 class="app-title">Good evening.</h1>${day()}<span class="app-label">Nu is holding · ${tasks.length}</span><div class="app-card-stack">${others.map(t=>`<button type="button" class="app-held" data-action="pick" data-id="${esc(t.id)}"><span class="held-title">${esc(t.title)}</span><span class="held-time">${t.minutes || ''}<small>${t.minutes ? ' min' : ''}</small></span></button>`).join('')}${pickCard(task)}</div>${task ? `<button type="button" class="app-quiet" data-action="why">Why this one?</button>${showWhy ? `<div class="app-explanation">${esc(task.reason)}. ${task.project ? esc(task.first) : 'This is one of the things you put down. Choose another card if something else fits better.'}</div>` : ''}` : ''}<div class="app-adjust"><button type="button" data-action="capture">Tell Nu something else</button><button type="button" data-action="recover">Back after a week away?</button></div>`;
  };
  const project = () => {
    const task = current();
    return `${back('tasks')}<span class="app-label">${esc(task?.project || 'Your next move')}</span><h1 class="app-title">${esc(task?.title)}</h1><p class="app-caption">${esc(task?.first || 'Start with one small action. Everything else can wait.')}</p><p class="app-caption" style="margin-top:18px">About ${task?.minutes || 10} min</p><div class="app-actions">${button('Start with this','focus','primary')}${button('See the whole plan','plan')}${button('Keep it for later','later')}</div>`;
  };
  const plan = () => {
    const task = current();
    return `${back('project')}<span class="app-label">${esc(task?.project || 'Your project')}</span><h1 class="app-title">One clear move.</h1><div class="app-pick"><p class="pick-title">${esc(task?.title)}</p><p class="pick-reason">${esc(task?.first || '')}</p>${button('Focus on this','focus','dark','style="margin-top:20px"')}</div><div class="app-adjust"><button type="button" data-action="smaller">This feels too big</button><button type="button" data-action="blocked">I’m blocked · another move</button></div><p class="app-list-note" role="status">${esc(message)}</p><span class="app-label">The path so far</span>${steps.map((s,i)=>`<button type="button" class="app-row ${i===0?'now':''}" data-action="step" data-index="${i}"><span class="app-step-label">${i===0?'NOW':String(i+1).padStart(2,'0')}</span><span><b>${esc(s.title)}</b><small>${esc(s.first)}</small></span><span class="minutes">${s.minutes}m</span></button>`).join('')}`;
  };
  const focus = () => {
    const task = current(); const minutes = estimate(task);
    return `${back('home','Everything')}<h1 class="app-title">${esc(task?.title)}</h1><p class="app-title app-muted">≈ ${minutes || 10} min</p>${pattern && task?.label === 'work' && !task?.budget ? `<p class="app-caption">Your sample Work pattern adjusts the ${task.minutes}-minute estimate. <button type="button" class="app-quiet" data-action="learn">See why</button></p>` : ''}${art()}<button type="button" class="app-focus-begin" data-action="start-session">Begin</button><div class="app-centered"><button type="button" class="app-quiet" data-action="five">I only have 5 minutes</button>${task?.project ? '<button type="button" class="app-quiet" data-action="plan">See the whole plan</button>' : ''}</div>`;
  };
  const timeText = () => `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  const sessionView = () => `${back('home','Keep running in the background')}<span class="app-label">One thing. Your pace.</span><h1 class="app-title">${esc(tasks.find(t=>t.id===session?.id)?.title || current()?.title)}</h1>${art()}<p class="app-timer" id="session-timer">${timeText()}</p><p class="app-caption app-centered" id="timer-status">${session?.paused?'Paused. Take your time.':'Time spent, without a countdown.'}</p><div class="app-actions">${button(session?.paused?'Resume':'Pause','pause')}${button('Finish session','wrap','primary')}</div>`;
  const learn = () => `${back('you')}<h1 class="app-title">What Nura has learned.</h1><p class="app-caption">Sample patterns from the app recording. These are examples, not observations about you.</p><div class="app-pattern"><span class="pattern-pill">${pattern?'Learned · shapes your plan':'Switched off · not used'}</span><h2>Work takes a little longer.</h2><p>In this sample, Work tasks take about 1.5× the estimate. A 30-minute task becomes about ${pattern?'45':'30'} minutes in Focus.</p><p style="margin-top:12px">Evidence in the recording: 13 days. This changes your estimates; it doesn’t add more to your day.</p>${button(pattern?'That’s not me':'Use this sample pattern again','reject','','style="margin-top:18px"')}</div><span class="app-label">How you work · sample</span><div class="app-metrics"><div class="app-metric"><b>1h 50m</b><p>Of focus fits a usual day</p></div><div class="app-metric"><b>30 min</b><p>A usual focus session</p></div><div class="app-metric"><b>1 in 5</b><p>Sessions end before the timer</p></div><div class="app-metric"><b>1 in 2</b><p>Project steps turn out too big</p></div></div><p class="app-caption" role="status">${rejected?'The Work pattern is off. Focus uses your original estimates.':''}</p>`;
  const capture = () => `${back('home')}<img src="assets/nu-hug-still.webp" width="80" height="98" alt="Nu holding your thoughts"><h1 class="app-title">What’s on your mind?</h1><p class="app-caption">Put it down in any order. Nu will hold it.</p><form class="app-capture"><label for="capture-text">Tell Nu</label><textarea id="capture-text" name="thoughts" maxlength="600" placeholder="Reply to Maya, call the dentist tomorrow, finish the report by Friday…" required></textarea><p class="app-error" role="status">${esc(message)}</p><div class="app-actions"><button type="submit" class="app-button primary">Put it down</button>${button('Try an example','example')}</div></form><p class="app-list-note">This preview uses Nura’s existing task parser. Nothing is sent to an account or AI service.</p>`;
  const render = (focusHeading = true) => {
    if (!tasks.length && ['focus','project','plan'].includes(view)) view = 'home';
    const task = current();
    const pages = {
      home,
      tasks: () => `${top()}${runningPill()}<h1 class="app-title">Your Tasks</h1>${pickCard(task)}<span class="app-label">Projects</span>${tasks.filter(t=>t.project).map(taskRow).join('') || '<p class="app-caption">Nothing bigger to plan right now.</p>'}<span class="app-label">Today · ${tasks.filter(t=>!t.project).length}</span>${tasks.filter(t=>!t.project).map(taskRow).join('')}`,
      project, plan, focus, session: sessionView, learn, capture,
      calendar: () => `${top()}<h1 class="app-title">Your day.</h1>${day()}<span class="app-label">Sample calendar</span><div class="app-row"><span><b>Team check-in</b><small>3:00–3:30 PM</small></span><span class="minutes">30 min</span></div><p class="app-caption">Your next move fits around what’s already here.</p>${button('Back to your next move','home','primary','style="margin-top:24px"')}`,
      you: () => `${top()}<h1 class="app-title">You, a little clearer.</h1><p class="app-caption">See what Nura notices, what it changes, and what you can correct.</p><div class="app-actions">${button('What Nura has learned','learn','primary')}${button('Return after a week away','recover')}${button('Reset the sample day','reset')}</div>`,
      wrap: () => `${back('session')}<h1 class="app-title">How did it go?</h1><p class="app-caption">Finishing and making progress both count. Nura keeps track of the difference.</p>${art()}<div class="app-actions">${button('Task finished','finished','primary')}${button('Made some progress','progress')}</div>`,
      done: () => `<div class="app-centered"><img src="assets/ra-hello.webp" alt="Ra"><h1 class="app-title">${result==='finished'?'One thing lighter.':'That counts.'}</h1><p class="app-caption">${esc(message)}</p><div class="app-actions">${button('Back to your day','home','primary')}${button('See what Nura learns','learn')}</div></div>`
    };
    screen.innerHTML = (pages[view] || home)();
    const active = ['project','plan'].includes(view)?'tasks':view==='learn'?'you':view;
    navigation.innerHTML = [['home','Home'],['tasks','Tasks'],['capture','Tell Nu'],['calendar','Calendar'],['you','You']].map(([key,label])=>key==='capture'?`<button type="button" class="app-tab add" data-action="capture" aria-label="Tell Nu">+</button>`:`<button type="button" class="app-tab" data-action="${key}" ${active===key?'aria-current="page"':''}>${icon(key)}<span>${label}</span></button>`).join('');
    if (focusHeading) {
      const h = screen.querySelector('h1'); if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
      window.scrollTo({top:0,behavior:'instant'});
    }
  };
  const go = next => { view = next; if(next !== 'plan')message=''; render(); };
  const useStep = index => {
    const board = tasks.find(t=>t.id==='board'); if(!board)return;
    const step = steps[index]; Object.assign(board,{title:step.title,first:step.first,minutes:step.minutes,reason:'Next move on Prepare the Q4 board deck'});choose('board');
  };
  const finish = type => {
    const task = tasks.find(t=>t.id===session?.id) || current(); session=null;result=type;
    if(type==='finished'){
      message=task.title+' is finished. Everything else can wait.';done++;
      if(task.project && steps.length>1){const at=steps.findIndex(s=>s.title===task.title);steps.splice(Math.max(0,at),1);useStep(0);}else{tasks=tasks.filter(t=>t.id!==task.id);chosen=tasks[0]?.id;}
    }else{task.reason='Already started · a little progress made';message='You made space for '+task.title.toLowerCase()+'. It will be here when you come back.';}
    view='done';render();
  };
  const act = event => {
    const target=event.target.closest('[data-action]');if(!target)return;
    const action=target.dataset.action;message='';
    switch(action){
      case 'pick':choose(target.dataset.id);go('home');break;
      case 'open':choose(target.dataset.id);go(current()?.project?'project':'focus');break;
      case 'why':showWhy=!showWhy;render(false);break;
      case 'step':useStep(Number(target.dataset.index));go('project');break;
      case 'smaller':{
        const index=steps.findIndex(s=>s.title===current()?.title);
        if(index<0)break;
        if(current().title==='Pull the Q3 numbers: revenue, burn and runway'){
          steps.splice(index,1,{title:'Copy revenue by month into a new tab',first:'Open the finance sheet.',minutes:10},{title:'Work out burn and runway',first:'Use the revenue and spending totals.',minutes:10},{title:'Check the three numbers with Dana in finance',first:'Send Dana the figures to check.',minutes:5});
        }else if(!current().title.startsWith('Open what you need')){
          steps.splice(index,1,{title:'Open what you need for this step',first:'Find the file or note for: '+current().title,minutes:5});
        }
        useStep(index);message='A smaller first step. The rest of your plan is still here.';view='plan';render(false);announce.textContent=message;break;
      }
      case 'blocked':if(steps.length>1){const at=steps.findIndex(s=>s.title===current()?.title);const deferred=steps.splice(Math.max(0,at),1)[0];steps.push(deferred);useStep(0);message='Try another move while that one waits. The blocked step is kept in your plan.';}else message='Tell Nu what is blocking you, or keep this for later.';view='plan';render(false);break;
      case 'later':{const t=current();tasks=tasks.filter(x=>x.id!==t.id).concat(t);choose(tasks[0].id);go('home');break;}
      case 'five':current().budget=5;go('focus');break;
      case 'start-session':if(session){choose(session.id);}else{session={id:current().id,paused:false};seconds=0;}go('session');break;
      case 'session':if(session)go('session');break;
      case 'pause':if(session)session.paused=!session.paused;render(false);break;
      case 'wrap':if(session){session.paused=true;go('wrap');}break;
      case 'finished':finish('finished');break;
      case 'progress':finish('progress');break;
      case 'reject':pattern=!pattern;rejected=!pattern;view='learn';render(false);announce.textContent=pattern?'Sample pattern enabled.':'Work pattern switched off. Original estimates restored.';break;
      case 'recover':{
        const remaining=tasks.filter(t=>!t.project);if(remaining.length)choose(remaining.reduce((a,b)=>(a.minutes||30)<=(b.minutes||30)?a:b).id);
        if(current())current().reason='A small way back in. No catching up required.';go('home');break;
      }
      case 'example':document.querySelector('#capture-text').value='reply to Maya 10 min, call the dentist tomorrow, buy groceries';break;
      case 'reset':tasks=seed();steps=seedSteps();chosen='sam';done=2;pattern=true;rejected=false;session=null;seconds=0;go('home');break;
      default:if(['home','tasks','calendar','you','learn','capture','project','plan','focus'].includes(action))go(action);
    }
  };
  document.addEventListener('click',act);
  document.addEventListener('submit',event=>{
    if(!event.target.matches('.app-capture'))return;event.preventDefault();
    const text=document.querySelector('#capture-text').value.trim();if(!text)return;
    const P=window.NuraParser,read=P.understand(text);const parts=read.items?.length?read.items:[text];
    const added=parts.filter(raw=>P.understand(raw).type!=='note').map(raw=>{
      const parsed=P.parseTask(raw);return {id:'captured-'+nextId++,title:parsed.title,minutes:parsed.est_minutes||null,label:parsed.label||'personal',reason:parsed.due_at?'Has a date you mentioned':'One of the things you just put down'};
    });
    if(!added.length){message='What’s one thing you need to do? It can be small.';render(false);document.querySelector('#capture-text').value=text;return;}
    tasks.unshift(...added);choose(added[0].id);go('home');announce.textContent=`Nu is holding ${added.length} new ${added.length===1?'thing':'things'}.`;
  });
  setInterval(()=>{if(session&&!session.paused){seconds++;const timer=document.querySelector('#session-timer');if(timer)timer.textContent=timeText();}},1000);
  render(false);
})();
