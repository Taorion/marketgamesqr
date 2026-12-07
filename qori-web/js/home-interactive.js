(() => {
  'use strict';
  const content=JSON.parse(document.getElementById('qxContent').textContent);
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const $=selector=>document.querySelector(selector);
  const $$=selector=>Array.from(document.querySelectorAll(selector));
  const wrap=(value,length)=>(value+length)%length;
  let toolIndex=0,caseIndex=0,stepIndex=0,playTimer=null;
  const openers=new WeakMap();
  function enter(element,direction=1){
    if(!element||reduceMotion.matches||!element.animate)return;
    element.getAnimations().forEach(animation=>animation.cancel());
    element.animate([{opacity:.3,transform:`translate3d(${direction*14}px,8px,0)`},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:450,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  function syncDialogState(){
    const menuOpen=$('#qxMenu').open;
    document.body.classList.toggle('qx-dialog-open',Boolean($('dialog[open]')));
    $('#qxMenuToggle').setAttribute('aria-expanded',String(menuOpen));
  }
  function openDialog(dialog,opener=document.activeElement){
    stopPlayback();
    const parent=opener?.closest('dialog');
    if(parent)opener=openers.get(parent)||$('#qxMenuToggle');
    $$('dialog[open]').forEach(item=>item.close());
    openers.set(dialog,opener);dialog.showModal();dialog.scrollTop=0;syncDialogState();
  }
  $$('dialog').forEach(dialog=>{
    dialog.addEventListener('close',()=>{
      syncDialogState();
      if(!$('dialog[open]'))openers.get(dialog)?.focus({preventScroll:true});
    });
    dialog.querySelectorAll('[data-close-dialog]').forEach(button=>button.addEventListener('click',()=>dialog.close()));
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
    });
  });
  $('#qxMenuToggle').addEventListener('click',event=>openDialog($('#qxMenu'),event.currentTarget));
  $$('[data-menu-link]').forEach(link=>link.addEventListener('click',()=>$('#qxMenu').close()));
  function revealTabInStrip(tab){
    const strip=tab.parentElement;
    if(strip.scrollWidth<=strip.clientWidth)return;
    const left=tab.offsetLeft-strip.offsetLeft-(strip.clientWidth-tab.offsetWidth)/2;
    strip.scrollTo({left,behavior:reduceMotion.matches?'instant':'smooth'});
  }
  function keyboardTabs(selector,activate){
    const tabs=$$(selector);
    tabs.forEach((tab,index)=>tab.addEventListener('keydown',event=>{
      let next=index;
      if(event.key==='ArrowRight')next=wrap(index+1,tabs.length);
      else if(event.key==='ArrowLeft')next=wrap(index-1,tabs.length);
      else if(event.key==='Home')next=0;
      else if(event.key==='End')next=tabs.length-1;
      else return;
      event.preventDefault();activate(next);tabs[next].focus({preventScroll:true});revealTabInStrip(tabs[next]);
    }));
  }
  function selectScene(index){
    $$('[data-scene]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.scene)===index)));
    $$('[data-scene-image]').forEach(image=>{const selected=Number(image.dataset.sceneImage)===index;image.classList.toggle('is-active',selected);image.setAttribute('aria-hidden',String(!selected));});
    $('#qxSceneNumber').textContent=`0${index+1} / 03`;
    $('#qxSceneTitle').textContent=content.scenes[index][2];$('#qxSceneFlow').textContent=content.scenes[index][3];enter($('.qx-scene-card'));
  }
  $$('[data-scene]').forEach(button=>button.addEventListener('click',()=>selectScene(Number(button.dataset.scene))));
  $$('[data-scene-image]').forEach((image,i)=>image.setAttribute('aria-hidden',String(i!==0)));
  function selectTool(index){
    const direction=index>=toolIndex?1:-1;toolIndex=wrap(index,content.tools.length);
    $$('[data-tool]').forEach((tab,i)=>{const active=i===toolIndex;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;});
    $$('.qx-slide').forEach((panel,i)=>panel.hidden=i!==toolIndex);
    $('#qxToolStatus').textContent=`0${toolIndex+1} / 06 · ${content.tools[toolIndex].label}`;
    $('#qxToolProgress').style.transform=`translateX(${toolIndex*100}%)`;
    revealTabInStrip($(`#qxToolTab${toolIndex}`));enter($(`#qxToolPanel${toolIndex}`),direction);
  }
  $$('[data-tool]').forEach(button=>button.addEventListener('click',()=>selectTool(Number(button.dataset.tool))));
  $$('[data-tool-direction]').forEach(button=>button.addEventListener('click',()=>selectTool(toolIndex+Number(button.dataset.toolDirection))));
  keyboardTabs('[data-tool]',selectTool);
  $$('[data-tool-detail]').forEach(button=>button.addEventListener('click',()=>{
    const tool=content.tools[Number(button.dataset.toolDetail)];
    $('#qxDetailTitle').textContent=tool.title;$('#qxDetailDescription').textContent=tool.explanation;$('#qxDetailNote').textContent=tool.note;
    $('#qxDetailList').replaceChildren(...tool.items.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
    openDialog($('#qxToolDetail'),button);
  }));
  function selectStep(index,{automatic=false}={}){
    const direction=index>=stepIndex?1:-1;stepIndex=wrap(index,4);
    const step=content.cases[caseIndex].steps[stepIndex];
    $$('[data-step]').forEach((tab,i)=>{const active=i===stepIndex;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;});
    $('#qxStepPanel').setAttribute('aria-labelledby',`qxStep${stepIndex}`);
    $('#qxStepCount').textContent=`MOMENTO 0${stepIndex+1} / 04`;$('#qxStepTitle').textContent=step.title;$('#qxStepText').textContent=step.text;
    $('#qxStepSymbol').textContent=['↗','◎','✧','↻'][stepIndex];
    if(!automatic)$('#qxJourneyStatus').textContent=`Momento ${stepIndex+1} de 4: ${step.title}. ${step.text}`;
    enter($('#qxStepPanel'),direction);
  }
  function stopPlayback(){
    if(playTimer!==null){clearInterval(playTimer);playTimer=null;}
    const button=$('#qxPlayJourney');button.setAttribute('aria-pressed','false');button.innerHTML='<span aria-hidden="true">▷</span> Reproducir recorrido';
  }
  function manualStep(index){stopPlayback();selectStep(index);}
  $$('[data-step]').forEach(button=>button.addEventListener('click',()=>manualStep(Number(button.dataset.step))));
  $$('[data-step-direction]').forEach(button=>button.addEventListener('click',()=>manualStep(stepIndex+Number(button.dataset.stepDirection))));
  keyboardTabs('[data-step]',manualStep);
  $('#qxBusinessType').addEventListener('change',event=>{
    stopPlayback();caseIndex=Number(event.target.value);const item=content.cases[caseIndex];
    $('#qxCaseLabel').textContent=event.target.selectedOptions[0].textContent;
    $('#qxCaseTitle').textContent=item.title;$('#qxCaseDescription').textContent=item.description;
    $$('[data-step]').forEach((button,i)=>button.querySelector('strong').textContent=item.steps[i].title);
    selectStep(0);enter($('.qx-journey-copy'));
  });
  $('#qxPlayJourney').addEventListener('click',()=>{
    if(playTimer!==null){stopPlayback();return;}
    if(stepIndex===3)selectStep(0);
    $('#qxPlayJourney').setAttribute('aria-pressed','true');$('#qxPlayJourney').innerHTML='<span aria-hidden="true">Ⅱ</span> Pausar recorrido';
    playTimer=setInterval(()=>{if(stepIndex===3){stopPlayback();return;}selectStep(stepIndex+1,{automatic:true});if(stepIndex===3)stopPlayback();},3500);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback();});
  window.addEventListener('pagehide',stopPlayback);
  reduceMotion.addEventListener('change',()=>{stopPlayback();document.querySelector('[data-tilt]').style.removeProperty('--tilt-x');document.querySelector('[data-tilt]').style.removeProperty('--tilt-y');});
  if('IntersectionObserver' in window){
    const playbackObserver=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stopPlayback();},{threshold:.15});
    playbackObserver.observe($('.qx-simulator'));
  }
  function methodTab(index){
    $$('[data-method-tab]').forEach((tab,i)=>{const active=i===index;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;});
    $$('.qx-method-panel').forEach((panel,i)=>panel.hidden=i!==index);
    $('#qxMethod').scrollTop=0;enter($(`#qxMethodPanel${index}`));
  }
  function openMethod(index,opener){methodTab(index);openDialog($('#qxMethod'),opener);}
  $$('[data-method]').forEach(button=>button.addEventListener('click',()=>openMethod(Number(button.dataset.method),button)));
  $$('[data-method-tab]').forEach(button=>button.addEventListener('click',()=>methodTab(Number(button.dataset.methodTab))));
  keyboardTabs('[data-method-tab]',methodTab);
  $$('[data-contact]').forEach(button=>button.addEventListener('click',()=>openDialog($('#qxContact'),button)));
  function oldAnchor(){
    const aliases={filosofia:0,principios:1,maquina:2,relaciones:2,academia:3,'cultivar-ventas':3};
    const key=location.hash.slice(1);
    if(Object.hasOwn(aliases,key))openMethod(aliases[key],$('#qxMenuToggle'));
    else if(key==='contact')openDialog($('#qxContact'),$('#qxMenuToggle'));
    else if(key==='software-aplicado'){selectTool(2);$('#herramientas').scrollIntoView();}
    else if(key==='para-quien')$('#en-tu-negocio').scrollIntoView();
  }
  window.addEventListener('hashchange',oldAnchor);oldAnchor();
  // Swipes complement visible controls; vertical scrolling and form gestures remain native.
  $$('[data-swipe]').forEach(surface=>{
    let start=null;
    surface.addEventListener('touchstart',event=>{if(event.touches.length!==1||event.target.closest('button,a,input,select,textarea'))return;const p=event.touches[0];start={x:p.clientX,y:p.clientY};},{passive:true});
    surface.addEventListener('touchend',event=>{
      if(!start||!event.changedTouches.length)return;const p=event.changedTouches[0],dx=p.clientX-start.x,dy=p.clientY-start.y;start=null;
      if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*1.5)return;
      const direction=dx<0?1:-1;
      if(surface.dataset.swipe==='tools')selectTool(toolIndex+direction);else manualStep(stepIndex+direction);
    },{passive:true});
    surface.addEventListener('touchcancel',()=>{start=null;},{passive:true});
  });
  const stage=$('[data-tilt]');let tiltFrame=0;
  stage.addEventListener('pointermove',event=>{
    if(reduceMotion.matches||event.pointerType!=='mouse'||tiltFrame)return;
    tiltFrame=requestAnimationFrame(()=>{const r=stage.getBoundingClientRect();stage.style.setProperty('--tilt-x',`${(event.clientX-r.left-r.width/2)/r.width*5}deg`);stage.style.setProperty('--tilt-y',`${-(event.clientY-r.top-r.height/2)/r.height*4}deg`);tiltFrame=0;});
  });
  stage.addEventListener('pointerleave',()=>{cancelAnimationFrame(tiltFrame);tiltFrame=0;stage.style.setProperty('--tilt-x','0deg');stage.style.setProperty('--tilt-y','0deg');});
  if('IntersectionObserver' in window&&!reduceMotion.matches){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.remove('qx-waiting');observer.unobserve(entry.target);}}),{threshold:.08});
    $$('[data-reveal]').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight){el.classList.add('qx-waiting');observer.observe(el);}});document.body.classList.add('qx-ready');
  }
  let scrollFrame=0;
  function scrollProgress(){scrollFrame=0;const max=document.documentElement.scrollHeight-innerHeight;document.documentElement.style.setProperty('--qx-progress',String(max>0?Math.min(1,Math.max(0,scrollY/max)):0));}
  window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollProgress);},{passive:true});window.addEventListener('resize',scrollProgress);scrollProgress();
  $$('[data-year]').forEach(el=>el.textContent=String(new Date().getFullYear()));
  initContactForm();
})();

function initContactForm() {
  const form = document.getElementById("contact-form");

  if (!form) {
    return;
  }

  const status = document.getElementById("contact-form-status");
  const submitButton = form.querySelector("button[type='submit']");
  const defaultButtonText = submitButton ? submitButton.textContent : "";

  function setStatus(message, type = "") {
    if (!status) {
      return;
    }
    status.textContent = message;
    status.dataset.state = type;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitButton?.disabled) return;

    const formData = new FormData(form);
    const payload = {
      name: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      document_type: String(formData.get("document_type") || "").trim(),
      document_id: String(formData.get("document_id") || "").trim(),
      company: String(formData.get("company") || "").trim(),
      message: String(formData.get("message") || "").trim(),
      terms_accepted: formData.get("terms_accepted") === "on",
      privacy_accepted: formData.get("privacy_accepted") === "on",
      source_url: window.location.href
    };

    setStatus("Enviando consulta...", "pending");
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Enviando...";
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 18_000);

    try {
      const response = await fetch(form.getAttribute("action") || "/api/public/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error?.message || "No se pudo enviar la consulta.");
      }

      form.reset();
      setStatus(data.message || "Mensaje enviado. Qori recibió tu consulta.", "success");
    } catch (error) {
      const message = error.name === "AbortError"
        ? "El envío tardó demasiado. Intenta nuevamente o escríbenos por WhatsApp."
        : error.message || "No se pudo enviar la consulta. Intenta nuevamente.";
      setStatus(message, "error");
    } finally {
      window.clearTimeout(timeoutId);
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = defaultButtonText;
      }
    }
  });
}
