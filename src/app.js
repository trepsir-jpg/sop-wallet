const title = document.getElementById("panel-title");
const panel = document.getElementById("panel-content");
const tabs = [...document.querySelectorAll(".tab")];
const statusBadge = document.getElementById("wallet-status");
const ETH_EXPLORER = "https://eth.blockscout.com";
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;
let provider = null;
let connectedAddress = null;
let connectedChain = null;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function formatUnits(raw, decimals = 18, maxPlaces = 6) {
  try {
    const amount = BigInt(raw || "0");
    const base = 10n ** BigInt(decimals);
    const whole = amount / base;
    const fraction = (amount % base).toString().padStart(decimals, "0").slice(0, maxPlaces).replace(/0+$/, "");
    return fraction ? whole.toString() + "." + fraction : whole.toString();
  } catch { return "—"; }
}
function shortAddress(value) {
  return value ? value.slice(0, 8) + "…" + value.slice(-6) : "—";
}
function networkName(chainId) {
  const names = {"0x1":"Ethereum Mainnet","0xaa36a7":"Sepolia Testnet","0x5":"Goerli (устарела)","0x89":"Polygon","0xa":"Optimism","0xa4b1":"Arbitrum One","0x2105":"Base"};
  return names[String(chainId).toLowerCase()] || "Неизвестная сеть (" + chainId + ")";
}
function setStatus(text) {
  if (statusBadge) statusBadge.textContent = text;
}
function renderWallet(message = "") {
  title.textContent = "Кошелёк";
  if (!connectedAddress || !provider) {
    setStatus("● НЕ ПОДКЛЮЧЁН");
    panel.innerHTML = `
      <div class="wallet-empty">
        <div class="wallet-empty-icon">◇</div>
        <h4>Подключи свой кошелёк</h4>
        <p>Поддерживается MetaMask и другие кошельки с Ethereum Provider (EIP-1193).</p>
        <button class="save-button" id="connect-wallet" type="button">Подключить кошелёк</button>
        <p class="form-error" id="wallet-error" role="alert">${escapeHTML(message)}</p>
        <p class="storage-note">SOP никогда не просит seed-фразу или приватный ключ.</p>
      </div>`;
    panel.querySelector("#connect-wallet").addEventListener("click", connectWallet);
    return;
  }
  setStatus("● ПОДКЛЮЧЁН");
  panel.innerHTML = `
    <div class="panel-heading"><b>Твой кошелёк</b><small id="network-name">${escapeHTML(networkName(connectedChain))}</small></div>
    <div class="total address-total">
      <small>Реальный баланс ETH</small>
      <b id="eth-balance">Загрузка…</b>
      <span>Данные запрашиваются из выбранной сети</span>
    </div>
    <div class="wallet-address-card">
      <small>Публичный адрес</small>
      <b>${escapeHTML(connectedAddress)}</b>
      <div class="demo-actions">
        <button type="button" id="copy-address">Копировать адрес</button>
        <button type="button" id="refresh-balance">Обновить</button>
      </div>
    </div>
    <p class="storage-note">Подключение не передаёт SOP твои приватные ключи. Отправка транзакций пока отключена.</p>
    <p class="form-error" id="wallet-error" role="alert">${escapeHTML(message)}</p>`;
  panel.querySelector("#copy-address").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(connectedAddress); panel.querySelector("#wallet-error").textContent = "Адрес скопирован."; }
    catch { panel.querySelector("#wallet-error").textContent = "Не удалось скопировать. Выдели адрес вручную."; }
  });
  panel.querySelector("#refresh-balance").addEventListener("click", loadWalletBalance);
  loadWalletBalance();
}
async function loadWalletBalance() {
  const output = panel.querySelector("#eth-balance");
  if (!output || !provider || !connectedAddress) return;
  output.textContent = "Загрузка…";
  try {
    const [balance, chainId] = await Promise.all([
      provider.request({method:"eth_getBalance",params:[connectedAddress,"latest"]}),
      provider.request({method:"eth_chainId"})
    ]);
    connectedChain = chainId;
    const network = panel.querySelector("#network-name");
    if (network) network.textContent = networkName(chainId);
    output.textContent = formatUnits(balance) + " ETH";
  } catch (error) {
    output.textContent = "Не удалось загрузить";
    const err = panel.querySelector("#wallet-error");
    if (err) err.textContent = error && error.message ? error.message : "Ошибка запроса баланса.";
  }
}
async function connectWallet() {
  const error = panel.querySelector("#wallet-error");
  if (!window.ethereum || typeof window.ethereum.request !== "function") {
    if (error) error.textContent = "Кошелёк не найден. Установи MetaMask или открой SOP во встроенном браузере Web3-кошелька.";
    return;
  }
  provider = window.ethereum;
  const button = panel.querySelector("#connect-wallet");
  if (button) button.disabled = true;
  if (error) error.textContent = "Подтверди подключение в окне своего кошелька.";
  try {
    const accounts = await provider.request({method:"eth_requestAccounts"});
    if (!Array.isArray(accounts) || !accounts[0] || !ADDRESS_RE.test(accounts[0])) throw new Error("Кошелёк не вернул корректный адрес.");
    connectedAddress = accounts[0];
    connectedChain = await provider.request({method:"eth_chainId"});
    renderWallet();
  } catch (err) {
    provider = null;
    connectedAddress = null;
    renderWallet(err && err.code === 4001 ? "Подключение отклонено в кошельке." : (err.message || "Не удалось подключить кошелёк."));
  }
}
function handleAccountsChanged(accounts) {
  connectedAddress = Array.isArray(accounts) && accounts[0] ? accounts[0] : null;
  if (!connectedAddress) { provider = null; renderWallet("Кошелёк отключён или доступ к аккаунту отозван."); }
  else renderWallet();
}
function handleChainChanged(chainId) { connectedChain = chainId; renderWallet(); }
function renderAddress() {
  title.textContent = "Публичный адрес";
  panel.innerHTML = `
    <div class="panel-heading"><b>Просмотр Ethereum</b><small>Только чтение</small></div>
    <p class="editor-help">Вставь публичный адрес Ethereum. SOP запросит баланс и токены у Blockscout.</p>
    <form id="address-form" class="portfolio-form">
      <label class="amount-field"><span>Публичный адрес <small>Ethereum</small></span><input id="public-address" type="text" placeholder="0x..." autocomplete="off" spellcheck="false" maxlength="42" required></label>
      <button class="save-button" type="submit">Показать баланс</button>
    </form>
    <p class="form-error" id="address-error" role="alert"></p><div id="address-result"></div>
    <p class="storage-note">Публичный адрес отправляется сервису Blockscout. Не вводи seed-фразу или приватный ключ.</p>`;
  panel.querySelector("#address-form").addEventListener("submit", async event => {
    event.preventDefault();
    const address = panel.querySelector("#public-address").value.trim();
    const error = panel.querySelector("#address-error");
    const result = panel.querySelector("#address-result");
    if (!ADDRESS_RE.test(address)) { error.textContent = "Неверный формат Ethereum-адреса."; return; }
    error.textContent = ""; result.textContent = "Загружаю…";
    try {
      const base = ETH_EXPLORER + "/api/v2/addresses/" + encodeURIComponent(address);
      const response = await fetch(base, {headers:{Accept:"application/json"}});
      if (!response.ok) throw new Error("Blockscout: HTTP " + response.status);
      const account = await response.json();
      let tokens = [];
      try { const r = await fetch(base + "/token-balances"); if (r.ok) { const data = await r.json(); tokens = Array.isArray(data) ? data : (data.items || []); } } catch {}
      const rows = tokens.filter(x => x && x.token && !["ERC-721","ERC-1155"].includes(x.token.type)).slice(0,20).map(x =>
        '<div class="demo-asset"><span class="coin usdc">◈</span><span><b>' + escapeHTML(x.token.name || "Token") + '</b><small>' + escapeHTML(x.token.symbol || "TOKEN") + '</small></span><strong>' + escapeHTML(formatUnits(x.value, x.token.decimals)) + '</strong></div>').join("");
      result.innerHTML = '<div class="total address-total"><small>Баланс ETH · Ethereum Mainnet</small><b>' + escapeHTML(formatUnits(account.coin_balance)) + ' ETH</b><span>Публичные данные блокчейна</span></div><div class="panel-heading"><b>Токены ERC-20</b></div>' + (rows || '<p class="storage-note">Токены не найдены.</p>') + '<p class="storage-note"><a class="explorer-link" target="_blank" rel="noopener noreferrer" href="' + ETH_EXPLORER + '/address/' + encodeURIComponent(address) + '">Открыть в Blockscout ↗</a></p>';
    } catch (err) { result.textContent = ""; error.textContent = err.message || "Не удалось загрузить баланс."; }
  });
}
function renderTransaction() {
  title.textContent = "Проверка транзакции";
  panel.innerHTML = `
    <div class="panel-heading"><b>Ethereum transaction</b><small>Только чтение</small></div>
    <form id="tx-form" class="portfolio-form"><label class="amount-field"><span>Хеш транзакции <small>Ethereum</small></span><input id="tx-hash" type="text" placeholder="0x..." maxlength="66" required></label><button class="save-button" type="submit">Найти транзакцию</button></form>
    <p class="form-error" id="tx-error" role="alert"></p><div id="tx-result"></div>`;
  panel.querySelector("#tx-form").addEventListener("submit", async event => {
    event.preventDefault();
    const hash = panel.querySelector("#tx-hash").value.trim();
    const error = panel.querySelector("#tx-error"); const result = panel.querySelector("#tx-result");
    if (!TX_HASH_RE.test(hash)) { error.textContent = "Нужен хеш 0x и 64 шестнадцатеричных символа."; return; }
    error.textContent = ""; result.textContent = "Ищу транзакцию…";
    try {
      const response = await fetch(ETH_EXPLORER + "/api/v2/transactions/" + encodeURIComponent(hash));
      if (!response.ok) throw new Error("Blockscout: HTTP " + response.status);
      const tx = await response.json();
      const fee = tx.gas_used && tx.gas_price ? formatUnits((BigInt(tx.gas_used)*BigInt(tx.gas_price)).toString()) + " ETH" : "—";
      result.innerHTML = '<div class="total address-total"><small>Сумма · Ethereum</small><b>' + escapeHTML(formatUnits(tx.value)) + ' ETH</b><span>Статус: ' + escapeHTML(tx.status || "неизвестно") + '</span></div><div class="tx-details"><div><small>Отправитель</small><b>' + escapeHTML(shortAddress(tx.from && tx.from.hash)) + '</b></div><div><small>Получатель</small><b>' + escapeHTML(shortAddress(tx.to && tx.to.hash)) + '</b></div><div><small>Комиссия</small><b>' + escapeHTML(fee) + '</b></div><div><small>Блок</small><b>' + escapeHTML(tx.block_number ?? "—") + '</b></div></div><p class="storage-note"><a class="explorer-link" target="_blank" rel="noopener noreferrer" href="' + ETH_EXPLORER + '/tx/' + encodeURIComponent(hash) + '">Открыть в Blockscout ↗</a></p>';
    } catch (err) { result.textContent = ""; error.textContent = err.message || "Не удалось получить транзакцию."; }
  });
}
function showTab(tab) {
  tabs.forEach(button => button.classList.toggle("active", button.dataset.tab === tab));
  if (tab === "wallet") renderWallet();
  if (tab === "address") renderAddress();
  if (tab === "transaction") renderTransaction();
}
tabs.forEach(button => button.addEventListener("click", () => showTab(button.dataset.tab)));
if (window.ethereum && typeof window.ethereum.on === "function") {
  window.ethereum.on("accountsChanged", handleAccountsChanged);
  window.ethereum.on("chainChanged", handleChainChanged);
}
showTab("wallet");
