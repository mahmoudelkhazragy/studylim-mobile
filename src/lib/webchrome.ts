/** Makes a page of the site look like part of the app: no site header, footer, menus or floating buttons. */
export const APP_CHROME = `(function(){try{
var css='header,footer,body>div>header,body>div>footer,nav[aria-label="breadcrumb"],[data-site-header],[data-site-footer]{display:none!important}body{padding-top:0!important}';
var st=document.createElement('style');st.textContent=css;(document.head||document.documentElement).appendChild(st);
function sweep(){document.querySelectorAll('body *').forEach(function(el){var cs=getComputedStyle(el);
if(cs.position==='fixed'&&!el.closest('[role=dialog],[role=alertdialog],[data-sonner-toaster],[data-radix-popper-content-wrapper],iframe')&&el.getAttribute('role')!=='dialog'&&!el.querySelector('[role=dialog],iframe')){el.style.setProperty('display','none','important')}})}
var n=0;var iv=setInterval(function(){sweep();if(++n>20)clearInterval(iv)},500);
document.addEventListener('DOMContentLoaded',sweep);}catch(e){}})();true;`;
