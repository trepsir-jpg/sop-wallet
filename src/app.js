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


const ETH_EXPLORER = "https://eth.blockscout.com";
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatUnits(raw, decimals, maxPlaces = 6) {
  try {
    const amount = BigInt(raw || "0");
    const places = Math.max(0, Math.min(36, Number(decimals) || 0));
    const base = 10n ** BigInt(places);
    const whole = amount / base;
    const fraction = amount % base;
    if (!places) return whole.toString();
    const fractionText = fraction.toString().padStart(places, "0").slice(0, maxPlaces).replace(/0+$/, "");
    return fractionText ? whole.toString() + "." + fractionText : whole.toString();
  } catch {
    return "—";
  }
}

function renderAddress(message = "") {
  title.textContent = "Публичный адрес";
  panel.innerHTML = `
    <div class="panel-heading"><b>Просмотр Ethereum</b><small>Только чтение</small></div>
    <p class="editor-help">Вставь публичный адрес Ethereum. SOP запросит баланс у Blockscout — публичного обозревателя блокчейна.</p>
    <form id="address-form" class="portfolio-form">
      <label class="amount-field">
        <span>Публичный адрес <small>Ethereum</small></span>
        <input id="public-address" name="address" type="text" placeholder="0x..." autocomplete="off" spellcheck="false" maxlength="42" required>
      </label>
      <button class="save-button" type="submit">Показать баланс</button>
    </form>
    <p class="form-error" id="address-error" role="alert"></p>
    <div id="address-result"></div>
    <p class="storage-note">Адрес не сохраняется в SOP. Запрос отправляется на eth.blockscout.com. Никогда не вводи seed-фразу или приватный ключ.</p>
    <p class="storage-note">${escapeHTML(message)}</p>`;
  panel.querySelector("#address-form").addEventListener("submit", async event => {
    event.preventDefault();
    const input = panel.querySelector("#public-address");
    const address = input.value.trim();
    const error = panel.querySelector("#address-error");
    const result = panel.querySelector("#address-result");
    if (!ADDRESS_RE.test(address)) {
      error.textContent = "Неверный формат. Адрес должен начинаться с 0x и содержать 40 символов после него.";
      return;
    }
    error.textContent = "";
    result.innerHTML = '<p class="storage-note">Загружаю данные из Ethereum...</p>';
    const submit = panel.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const base = ETH_EXPLORER + "/api/v2/addresses/" + encodeURIComponent(address);
      const addressResponse = await fetch(base, { headers: { Accept: "application/json" } });
      if (!addressResponse.ok) throw new Error(addressResponse.status === 404 ? "Адрес не найден в обозревателе." : "Blockscout вернул ошибку " + addressResponse.status + ".");
      const account = await addressResponse.json();
      let tokenData = [];
      try {
        const tokensResponse = await fetch(base + "/token-balances", { headers: { Accept: "application/json" } });
        if (tokensResponse.ok) {
          const payload = await tokensResponse.json();
          tokenData = Array.isArray(payload) ? payload : (Array.isArray(payload.items) ? payload.items : []);
        }
      } catch {
        // Token balances are optional; still show the native ETH balance.
      }
      const eth = formatUnits(account.coin_balance, 18);
      const tokenRows = tokenData.filter(item => item && item.token && item.token.type !== "ERC-721" && item.token.type !== "ERC-1155").slice(0, 25);
      const tokensHTML = tokenRows.length ? tokenRows.map(item => {
        const token = item.token || {};
        const symbol = escapeHTML(token.symbol || "TOKEN");
        const name = escapeHTML(token.name || "Токен");
        const amount = formatUnits(item.value, token.decimals);
        return '<div class="demo-asset"><span class="coin usdc">◈</span><span><b>' + name + '</b><small>' + symbol + '</small></span><strong>' + amount + '<small>ERC-20</small></strong></div>';
      }).join("") : '<p class="storage-note">Токены ERC-20 не найдены или обозреватель не вернул список.</p>';
      result.innerHTML = `
        <div class="total address-total">
          <small>Баланс ETH · Ethereum Mainnet</small>
          <b>${escapeHTML(eth)} ETH</b>
          <span>Данные из публичного блокчейна</span>
        </div>
        <div class="panel-heading"><b>Токены ERC-20</b><small>${tokenRows.length} показано</small></div>
        ${tokensHTML}
        <p class="storage-note"><a class="explorer-link" href="${ETH_EXPLORER}/address/${encodeURIComponent(address)}" target="_blank" rel="noopener noreferrer">Открыть адрес в Blockscout ↗</a></p>`;
    } catch (err) {
      result.innerHTML = "";
      error.textContent = "Не удалось загрузить баланс. " + (err && err.message ? err.message : "Проверь подключение и попробуй снова.");
    } finally {
      submit.disabled = false;
    }
  });
}


const TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;

function shortAddress(value) {
  if (!value) return "Контрактное создание / отсутствует";
  const text = String(value);
  return text.length > 18 ? text.slice(0, 10) + "…" + text.slice(-8) : text;
}

function renderTransaction() {
  title.textContent = "Проверка транзакции";
  panel.innerHTML = `
    <div class="panel-heading"><b>Ethereum transaction</b><small>Только чтение</small></div>
    <p class="editor-help">Вставь хеш транзакции Ethereum (Tx hash). SOP покажет публичные данные из Blockscout.</p>
    <form id="tx-form" class="portfolio-form">
      <label class="amount-field">
        <span>Хеш транзакции <small>Ethereum</small></span>
        <input id="tx-hash" name="hash" type="text" placeholder="0x..." autocomplete="off" spellcheck="false" maxlength="66" required>
      </label>
      <button class="save-button" type="submit">Найти транзакцию</button>
    </form>
    <p class="form-error" id="tx-error" role="alert"></p>
    <div id="tx-result"></div>
    <p class="storage-note">Хеш не сохраняется. SOP не подписывает и не отправляет транзакции. Не вводи seed-фразы или приватные ключи.</p>`;
  panel.querySelector("#tx-form").addEventListener("submit", async event => {
    event.preventDefault();
    const hash = panel.querySelector("#tx-hash").value.trim();
    const error = panel.querySelector("#tx-error");
    const result = panel.querySelector("#tx-result");
    const submit = panel.querySelector('button[type="submit"]');
    if (!TX_HASH_RE.test(hash)) {
      error.textContent = "Неверный формат. Хеш должен содержать 0x и 64 шестнадцатеричных символа.";
      return;
    }
    error.textContent = "";
    result.innerHTML = '<p class="storage-note">Ищу транзакцию в Ethereum...</p>';
    submit.disabled = true;
    try {
      const response = await fetch(ETH_EXPLORER + "/api/v2/transactions/" + encodeURIComponent(hash), {
        headers: { Accept: "application/json" }
      });
      if (!response.ok) {
        if (response.status === 404) throw new Error("Транзакция не найдена. Проверь хеш и сеть.");
        throw new Error("Blockscout вернул ошибку " + response.status + ".");
      }
      const tx = await response.json();
      const status = tx.status === "ok" ? "Успешно" : tx.status === "error" ? "Ошибка" : tx.status || "Неизвестно";
      const statusClass = tx.status === "ok" ? "positive" : tx.status === "error" ? "negative" : "";
      const value = formatUnits(tx.value, 18);
      const feeWei = tx.gas_used && tx.gas_price
        ? (BigInt(tx.gas_used) * BigInt(tx.gas_price)).toString()
        : null;
      const fee = feeWei === null ? "—" : formatUnits(feeWei, 18) + " ETH";
      const date = tx.timestamp ? new Date(tx.timestamp).toLocaleString("ru-RU") : "—";
      const from = tx.from && tx.from.hash ? tx.from.hash : "";
      const to = tx.to && tx.to.hash ? tx.to.hash : "";
      result.innerHTML = `
        <div class="total address-total">
          <small>Сумма перевода · Ethereum Mainnet</small>
          <b>${escapeHTML(value)} ETH</b>
          <span class="${statusClass}">Статус: ${escapeHTML(status)}</span>
        </div>
        <div class="tx-details">
          <div><small>Отправитель</small><b>${escapeHTML(shortAddress(from))}</b></div>
          <div><small>Получатель</small><b>${escapeHTML(shortAddress(to))}</b></div>
          <div><small>Комиссия сети</small><b>${escapeHTML(fee)}</b></div>
          <div><small>Дата</small><b>${escapeHTML(date)}</b></div>
          <div><small>Блок</small><b>${escapeHTML(tx.block_number ?? "—")}</b></div>
          <div><small>Хеш</small><b class="tx-hash-value">${escapeHTML(hash)}</b></div>
        </div>
        <p class="storage-note"><a class="explorer-link" href="${ETH_EXPLORER}/tx/${encodeURIComponent(hash)}" target="_blank" rel="noopener noreferrer">Открыть транзакцию в Blockscout ↗</a></p>`;
    } catch (err) {
      result.innerHTML = "";
      error.textContent = "Не удалось получить транзакцию. " + (err && err.message ? err.message : "Проверь подключение и попробуй снова.");
    } finally {
      submit.disabled = false;
    }
  });
}

function showTab(tab) {
  tabs.forEach(button => button.classList.toggle("active", button.dataset.tab === tab));
  title.textContent = tab === "overview" ? "Обзор" : tab === "activity" ? "Операции" : tab === "address" ? "Публичный адрес" : tab === "transaction" ? "Проверка транзакции" : "Активы";
  if (tab === "overview") renderOverview();
  if (tab === "activity") renderActivity();
  if (tab === "assets") renderAssets();
  if (tab === "address") renderAddress();
  if (tab === "transaction") renderTransaction();
}

tabs.forEach(button => button.addEventListener("click", () => showTab(button.dataset.tab)));
showTab("overview");
