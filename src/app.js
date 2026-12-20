const title=document.getElementById("panel-title");
const panel=document.getElementById("panel-content");
const tabs=[...document.querySelectorAll(".tab")];
const overview=panel.innerHTML;
const views={
 activity:`<div class="panel-heading"><b>Последние операции</b><small>Демо-история</small></div>
 <div class="demo-asset"><span class="coin eth">◆</span><span><b>Получение ETH</b><small>Сегодня · Ethereum</small></span><strong style="color:#42d99b">+0.35 ETH<small>Завершено</small></strong></div>
 <div class="demo-asset"><span class="coin btc">₿</span><span><b>Отправка BTC</b><small>Вчера · Bitcoin</small></span><strong>-0.015 BTC<small>Завершено</small></strong></div>
 <div class="demo-asset"><span class="coin usdc">$</span><span><b>Получение USDC</b><small>18 дек · Ethereum</small></span><strong style="color:#42d99b">+250 USDC<small>Завершено</small></strong></div><p class="demo-message">Это вымышленные операции для демонстрации.</p>`,
 assets:`<div class="panel-heading"><b>Все активы</b><small>3 актива</small></div>
 <div class="demo-asset"><span class="coin eth">◆</span><span><b>Ethereum</b><small>ETH · Ethereum</small></span><strong>$13,482.00<small>54.6% портфеля</small></strong></div>
 <div class="demo-asset"><span class="coin btc">₿</span><span><b>Bitcoin</b><small>BTC · Bitcoin</small></span><strong>$8,760.00<small>35.5% портфеля</small></strong></div>
 <div class="demo-asset"><span class="coin usdc">$</span><span><b>USD Coin</b><small>USDC · Ethereum</small></span><strong>$2,438.52<small>9.9% портфеля</small></strong></div>`
};
function wireActions(){const msg=document.getElementById("demo-message");const receive=document.getElementById("receive-btn");const send=document.getElementById("send-btn");if(receive&&msg)receive.onclick=()=>msg.textContent="Демо: адрес для получения не создан. Реальный адрес отсутствует.";if(send&&msg)send.onclick=()=>msg.textContent="Демо: отправка отключена. Средства не перемещаются."}
tabs.forEach(button=>button.addEventListener("click",()=>{tabs.forEach(tab=>tab.classList.toggle("active",tab===button));const tab=button.dataset.tab;title.textContent=tab==="overview"?"Обзор":tab==="activity"?"Операции":"Активы";panel.innerHTML=tab==="overview"?overview:views[tab];wireActions()}));
wireActions();