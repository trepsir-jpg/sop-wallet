const menu = document.querySelector(".menu-toggle");
const header = document.querySelector(".topbar");
if (menu && header) {
  menu.addEventListener("click", () => {
    const open = header.classList.toggle("menu-open");
    menu.setAttribute("aria-expanded", String(open));
    menu.textContent = open ? "×" : "☰";
  });
  header.querySelectorAll("nav a").forEach(link => link.addEventListener("click", () => {
    header.classList.remove("menu-open");
    menu.setAttribute("aria-expanded", "false");
    menu.textContent = "☰";
  }));
}

// Local-only wallet demo. Private key material stays in this page's memory.
const API = "http://127.0.0.1:8787";
const walletPanel = document.querySelector("#wallet-tools");
if (walletPanel) {
  let wallet = null;
  const status = document.querySelector("#wallet-status");
  const addressBox = document.querySelector("#wallet-address");
  const balanceBox = document.querySelector("#wallet-balance");
  const createButton = document.querySelector("#create-wallet");
  const sendButton = document.querySelector("#send-sop");
  const recipientInput = document.querySelector("#recipient-address");
  const amountInput = document.querySelector("#send-amount");

  const say = (message, kind = "") => {
    status.textContent = message;
    status.dataset.kind = kind;
  };
  const b64 = bytes => {
    let binary = "";
    for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
    return btoa(binary);
  };
  const toAtomic = value => {
    if (!/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(value)) throw new Error("Укажи сумму до 8 знаков после точки.");
    const [whole, fraction = ""] = value.split(".");
    return BigInt(whole) * 100000000n + BigInt((fraction + "00000000").slice(0, 8));
  };
  const fromAtomic = value => {
    const n = BigInt(value);
    const whole = n / 100000000n;
    const fraction = (n % 100000000n).toString().padStart(8, "0").replace(/0+$/, "");
    return whole.toString() + (fraction ? "." + fraction : "");
  };
  async function request(path, options = {}) {
    let response;
    try {
      response = await fetch(API + path, {
        ...options,
        headers: { "content-type": "application/json", ...(options.headers || {}) }
      });
    } catch {
      throw new Error("Локальная SOP Chain не запущена. Запусти npm run devnet и открой сайт на localhost:5500.");
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Ошибка сети");
    return data;
  }
  async function refreshBalance() {
    if (!wallet) return;
    const data = await request("/balance/" + encodeURIComponent(wallet.address));
    balanceBox.textContent = fromAtomic(data.balanceAtomic) + " SOP";
    wallet.nonce = data.nonce;
  }

  createButton.addEventListener("click", async () => {
    createButton.disabled = true;
    try {
      if (!crypto.subtle) throw new Error("WebCrypto недоступен. Открой сайт через localhost или HTTPS.");
      const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
      const publicDer = await crypto.subtle.exportKey("spki", pair.publicKey);
      const privateDer = await crypto.subtle.exportKey("pkcs8", pair.privateKey);
      const publicKey = b64(publicDer);
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", publicDer));
      const address = "sop1" + Array.from(digest.slice(0, 20), x => x.toString(16).padStart(2, "0")).join("");
      wallet = { address, publicKey, privateKey: pair.privateKey, nonce: 0 };
      addressBox.textContent = address;
      addressBox.hidden = false;
      createButton.hidden = true;
      sendButton.disabled = false;
      say("Кошелёк создан только в этой вкладке. Закроешь или обновишь страницу — ключ будет потерян без возможности восстановления.", "warning");
      // Deliberately discard the export; no private key is sent to the server or persisted.
      new Uint8Array(privateDer).fill(0);
      await refreshBalance();
    } catch (error) {
      say(error.message, "error");
    } finally {
      createButton.disabled = false;
    }
  });

  sendButton.addEventListener("click", async () => {
    if (!wallet) return;
    sendButton.disabled = true;
    try {
      const to = recipientInput.value.trim();
      if (!/^sop1[a-f0-9]{40}$/.test(to)) throw new Error("Неверный SOP-адрес получателя.");
      const amountBig = toAtomic(amountInput.value.trim());
      if (amountBig <= 0n || amountBig > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Недопустимая сумма.");
      const amount = Number(amountBig);
      await refreshBalance();
      const body = { from: wallet.address, to, amount, nonce: wallet.nonce, publicKey: wallet.publicKey };
      const payload = JSON.stringify(body);
      const signature = b64(await crypto.subtle.sign({ name: "Ed25519" }, wallet.privateKey, new TextEncoder().encode(payload)));
      await request("/transactions", { method: "POST", body: JSON.stringify({ ...body, signature }) });
      await refreshBalance();
      say("Перевод принят локальной тестовой сетью.", "success");
    } catch (error) {
      say(error.message, "error");
    } finally {
      sendButton.disabled = false;
    }
  });
}


// Local development admin console. Token is held in memory only.
const adminPanel = document.querySelector("#admin-panel");
if (adminPanel) {
  let token = "";
  const adminStatus = document.querySelector("#admin-status");
  const controls = document.querySelector("#admin-controls");
  const adminSay = (message) => { adminStatus.textContent = message; };
  const adminRequest = async (path, body) => {
    let response;
    try {
      response = await fetch(API + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-sop-admin-token": token }, body: body ? JSON.stringify(body) : undefined });
    } catch {
      throw new Error("Локальная SOP Chain не запущена. Запусти npm run devnet.");
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Ошибка администрирования");
    return data;
  };
  document.querySelector("#admin-toggle").addEventListener("click", () => { adminPanel.hidden = !adminPanel.hidden; });
  document.querySelector("#admin-login").addEventListener("click", async () => {
    token = document.querySelector("#admin-token").value;
    try {
      const state = await adminRequest("/admin/state");
      controls.hidden = false;
      adminSay("Вход выполнен. Админка доступна только в этой вкладке.");
      document.querySelector("#admin-data").textContent = JSON.stringify(state, null, 2);
    } catch (error) { token = ""; controls.hidden = true; adminSay(error.message); }
  });
  document.querySelector("#admin-mint").addEventListener("click", async () => {
    try {
      const address = document.querySelector("#admin-address").value.trim();
      const raw = document.querySelector("#admin-amount").value.trim();
      if (!/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(raw)) throw new Error("Укажи сумму до 8 знаков после точки");
      const [whole, fraction = ""] = raw.split(".");
      const amount = BigInt(whole) * 100000000n + BigInt((fraction + "00000000").slice(0, 8));
      if (amount > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Слишком большая сумма");
      const data = await adminRequest("/admin/mint", { address, amount: Number(amount) });
      adminSay("Тестовые SOP выпущены. Денежной стоимости не имеют.");
      document.querySelector("#admin-data").textContent = JSON.stringify(data, null, 2);
    } catch (error) { adminSay(error.message); }
  });
  for (const [id, frozen] of [["admin-freeze", true], ["admin-unfreeze", false]]) {
    document.querySelector("#" + id).addEventListener("click", async () => {
      try {
        const data = await adminRequest("/admin/freeze", { address: document.querySelector("#admin-address").value.trim(), frozen });
        adminSay(frozen ? "Адрес заморожен." : "Адрес разморожен.");
        document.querySelector("#admin-data").textContent = JSON.stringify(data, null, 2);
      } catch (error) { adminSay(error.message); }
    });
  }

  for (const [id, paused] of [["admin-pause", true], ["admin-resume", false]]) {
    document.querySelector("#" + id).addEventListener("click", async () => {
      try {
        const data = await adminRequest("/admin/settings", { paused });
        adminSay(paused ? "Переводы приостановлены." : "Переводы возобновлены.");
        document.querySelector("#admin-data").textContent = JSON.stringify(data, null, 2);
      } catch (error) { adminSay(error.message); }
    });
  }
}


// Read-only explorer for the local experimental chain.
const explorerList = document.querySelector("#explorer-list");
if (explorerList) {
  const explorerStatus = document.querySelector("#explorer-status");
  const refreshExplorer = document.querySelector("#explorer-refresh");
  const explorerText = (id, value) => {
    const node = document.querySelector(id);
    if (node) node.textContent = value;
  };
  async function loadExplorer() {
    refreshExplorer.disabled = true;
    explorerStatus.textContent = "Загружаю данные SOP Chain…";
    try {
      const [infoResponse, chainResponse] = await Promise.all([
        fetch(API + "/health", { cache: "no-store" }),
        fetch(API + "/chain", { cache: "no-store" })
      ]);
      if (!infoResponse.ok || !chainResponse.ok) throw new Error("Не удалось получить данные сети.");
      const info = await infoResponse.json();
      const blocks = await chainResponse.json();
      explorerText("#explorer-network", info.network);
      explorerText("#explorer-height", String(info.height));
      explorerText("#explorer-blocks", String(info.blocks));
      explorerText("#explorer-valid", info.chainValid ? "Цепочка цела" : "Ошибка проверки");
      const fragment = document.createDocumentFragment();
      [...blocks].reverse().slice(0, 12).forEach(block => {
        const card = document.createElement("article");
        card.className = "explorer-block";
        const head = document.createElement("div");
        head.className = "explorer-block-head";
        const number = document.createElement("b");
        number.textContent = "Блок #" + block.index;
        const time = document.createElement("time");
        time.textContent = new Date(block.timestamp).toLocaleString("ru-RU");
        head.append(number, time);
        const hash = document.createElement("code");
        hash.textContent = block.hash;
        const count = document.createElement("span");
        count.textContent = block.transactions.length + " операций";
        card.append(head, hash, count);
        block.transactions.forEach(tx => {
          const line = document.createElement("p");
          line.className = "explorer-tx";
          if (tx.type === "transfer") line.textContent = "Перевод · " + tx.amount + " atomic SOP · " + tx.from.slice(0, 12) + "… → " + tx.to.slice(0, 12) + "…";
          else if (tx.type === "admin_mint") line.textContent = "Выпуск тестовых SOP · " + tx.amount + " atomic SOP";
          else if (tx.type === "genesis") line.textContent = "Создание генезис-блока";
          else if (tx.type === "admin_freeze" || tx.type === "admin_unfreeze") line.textContent = (tx.type === "admin_freeze" ? "Заморозка адреса · " : "Разморозка адреса · ") + tx.address;
          else if (tx.type === "admin_settings") line.textContent = "Настройки сети · переводы " + (tx.paused ? "приостановлены" : "разрешены");
          else line.textContent = "Операция: " + tx.type;
          card.append(line);
        });
        fragment.append(card);
      });
      explorerList.replaceChildren(fragment);
      explorerStatus.textContent = "Подключено к локальному узлу. Показаны последние 12 блоков.";
    } catch (error) {
      explorerStatus.textContent = "Нет соединения с локальной SOP Chain. Запусти npm run devnet.";
      explorerText("#explorer-network", "Нет соединения");
      explorerText("#explorer-height", "—");
      explorerText("#explorer-blocks", "—");
      explorerText("#explorer-valid", "Не проверено");
      explorerList.replaceChildren();
      const empty = document.createElement("div");
      empty.className = "explorer-empty";
      empty.textContent = error.message;
      explorerList.append(empty);
    } finally {
      refreshExplorer.disabled = false;
    }
  }
  refreshExplorer.addEventListener("click", loadExplorer);
  loadExplorer();
}
