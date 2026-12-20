const title = document.getElementById("panel-title");
const panel = document.getElementById("panel-content");
const tabs = [...document.querySelectorAll(".tab")];

const STORAGE_KEY = "sop-wallet-demo-portfolio-v1";
const ASSETS = [
  { id: "eth", name: "Ethereum", symbol: "ETH", network: "Ethereum", price: 3210, icon: "◆", initial: 4.2 },
  { id: "btc", name: "Bitcoin", symbol: "BTC", network: "Bitcoin", price: 73000, icon: "₿", initial: 0.12 },
  { id: "usdc", name: "USD Coin", symbol: "USDC", network: "Ethereum", price: 1, icon: "$", initial: 2438.52 }
];

function loadPortfolio() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      return Object.fromEntries(ASSETS.map(asset => {
        const value = Number(saved[asset.id]);
        return [asset.id, Number.isFinite(value) && value >= 0 ? value : asset.initial];
      }));
    }
  } catch (error) {
    // Storage may be unavailable; the demo still works in memory.
  }
  return Object.fromEntries(ASSETS.map(asset => [asset.id, asset.initial]));
}

let portfolio = loadPortfolio();

function savePortfolio() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio));
    return true;
  } catch (error) {
    return false;
  }
}

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
}

function quantity(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 6
  }).format(value);
}

function assetValue(asset) {
  return portfolio[asset.id] * asset.price;
}

function totalValue() {
  return ASSETS.reduce((sum, asset) => sum + assetValue(asset), 0);
}

function assetRow(asset) {
  const value = assetValue(asset);
  const total = totalValue();
  const share = total > 0 ? (value / total) * 100 : 0;
  return `<div class="demo-asset">
    <span class="coin ${asset.id}">${asset.icon}</span>
    <span><b>${asset.name}</b><small>${asset.symbol} · ${asset.network}</small></span>
    <strong>${money(value)}<small>${quantity(portfolio[asset.id])} ${asset.symbol} · ${share.toFixed(1)}%</small></strong>
  </div>`;
}

function renderOverview() {
  const total = totalValue();
  panel.innerHTML = `
    <div class="total">
      <small>Общая стоимость портфеля · условные курсы</small>
      <b>${money(total)}</b>
      <span>Демо-расчёт · не является рыночной котировкой</span>
    </div>
    <div class="panel-heading"><b>Мои активы</b><button class="text-button" data-action="edit">Изменить портфель</button></div>
    ${ASSETS.map(assetRow).join("")}
    <div class="demo-actions">
      <button id="receive-btn">↓ Получить</button>
      <button id="send-btn">↑ Отправить</button>
    </div>
    <p id="demo-message" class="demo-message" role="status" aria-live="polite"></p>
    <p class="storage-note">Изменения хранятся только в этом браузере на этом устройстве.</p>`;
  wireDemoActions();
  const edit = panel.querySelector('[data-action="edit"]');
  if (edit) edit.addEventListener("click", renderEditor);
}

function renderAssets() {
  panel.innerHTML = `
    <div class="panel-heading"><b>Активы портфеля</b><small>${ASSETS.length} демо-актива</small></div>
    ${ASSETS.map(assetRow).join("")}
    <button class="secondary-action" data-action="edit">Изменить количества</button>
    <p class="storage-note">Курсы фиксированные и используются только для демонстрации расчётов.</p>`;
  panel.querySelector('[data-action="edit"]').addEventListener("click", renderEditor);
}

function renderEditor(message = "") {
  title.textContent = "Настройка демо";
  panel.innerHTML = `
    <div class="panel-heading"><b>Количество активов</b><small>Только тестовые данные</small></div>
    <p class="editor-help">Укажи любое количество. SOP пересчитает примерную стоимость по условным курсам.</p>
    <form id="portfolio-form" class="portfolio-form">
      ${ASSETS.map(asset => `
        <label class="amount-field">
          <span>${asset.name} <small>${asset.symbol}</small></span>
          <input name="${asset.id}" type="number" min="0" max="1000000000" step="any" value="${portfolio[asset.id]}" required inputmode="decimal">
          <small>Демо-курс: ${money(asset.price)} за 1 ${asset.symbol}</small>
        </label>`).join("")}
      <p class="form-error" id="form-error" role="alert"></p>
      <button class="save-button" type="submit">Сохранить изменения</button>
      <button class="secondary-action" type="button" id="reset-demo">Сбросить демо-данные</button>
      <button class="text-button cancel-button" type="button" id="cancel-edit">Отмена</button>
    </form>
    <p class="storage-note">${message}</p>`;

  panel.querySelector("#portfolio-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = {};
    for (const asset of ASSETS) {
      const raw = form.get(asset.id);
      const value = raw === "" ? NaN : Number(raw);
      if (!Number.isFinite(value) || value < 0 || value > 1000000000) {
        panel.querySelector("#form-error").textContent = "Проверь количество: нужны числа от 0 до 1 000 000 000.";
        return;
      }
      next[asset.id] = value;
    }
    portfolio = next;
    const saved = savePortfolio();
    showTab("overview");
    const status = document.getElementById("demo-message");
    if (status) status.textContent = saved
      ? "Портфель обновлён и сохранён в этом браузере."
      : "Портфель обновлён до закрытия страницы, но браузер не разрешил сохранение.";
  });

  panel.querySelector("#reset-demo").addEventListener("click", () => {
    portfolio = Object.fromEntries(ASSETS.map(asset => [asset.id, asset.initial]));
    savePortfolio();
    renderEditor("Исходные демонстрационные количества восстановлены.");
  });
  panel.querySelector("#cancel-edit").addEventListener("click", () => showTab("overview"));
}

function renderActivity() {
  panel.innerHTML = `
    <div class="panel-heading"><b>Последние операции</b><small>Вымышленная история</small></div>
    <div class="demo-asset"><span class="coin eth">◆</span><span><b>Получение ETH</b><small>Сегодня · Ethereum</small></span><strong class="positive">+0.35 ETH<small>Демо-запись</small></strong></div>
    <div class="demo-asset"><span class="coin btc">₿</span><span><b>Отправка BTC</b><small>Вчера · Bitcoin</small></span><strong>-0.015 BTC<small>Демо-запись</small></strong></div>
    <div class="demo-asset"><span class="coin usdc">$</span><span><b>Получение USDC</b><small>18 дек · Ethereum</small></span><strong class="positive">+250 USDC<small>Демо-запись</small></strong></div>
    <p class="storage-note">Это примеры интерфейса. Они не связаны с блокчейном и не меняют баланс.</p>`;
}

function wireDemoActions() {
  const msg = document.getElementById("demo-message");
  const receive = document.getElementById("receive-btn");
  const send = document.getElementById("send-btn");
  if (receive && msg) receive.addEventListener("click", () => {
    msg.textContent = "Демо: адрес для получения не создан. Реальный адрес отсутствует.";
  });
  if (send && msg) send.addEventListener("click", () => {
    msg.textContent = "Демо: отправка отключена. Средства не перемещаются.";
  });
}

function showTab(tab) {
  tabs.forEach(button => button.classList.toggle("active", button.dataset.tab === tab));
  title.textContent = tab === "overview" ? "Обзор" : tab === "activity" ? "Операции" : "Активы";
  if (tab === "overview") renderOverview();
  if (tab === "activity") renderActivity();
  if (tab === "assets") renderAssets();
}

tabs.forEach(button => button.addEventListener("click", () => showTab(button.dataset.tab)));
showTab("overview");
