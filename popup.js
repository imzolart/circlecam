'use strict';
const info=document.getElementById('info');
const title=document.getElementById('title');
function explain(heading,text){title.textContent=heading;info.textContent=text}
async function openPanel(){
  const [tab]=await chrome.tabs.query({currentWindow:true,active:true});
  if(!tab?.id)return;
  let out;
  // Chrome pages and the Web Store reject scripts: keep the default hint there.
  try{[out]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:mountCircle})}
  catch{return}
  if(out?.result==='outside')return;
  if(out?.result==='ready'){window.close();return}
  if(out?.result==='old')explain('Открыта старая версия','Отключи прежнюю CircleCam и обнови вкладку мессенджера.');
  else throw Error('panel did not open');
}
openPanel().catch(()=>explain('Панель не открылась','Обнови вкладку мессенджера и снова нажми значок CircleCam.'));
