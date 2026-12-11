// 2048 LIFE direct SeaDrop mint. No external library: calldata built by hand.
// Selectors verified against live SeaDrop on Robinhood Chain (4663):
// mintPublic 0x161ac21f, mintAllowList 0x4300a4e6, totalSupply 0x18160ddd.
(function () {
  "use strict";

  var CHAIN_ID = 4663;
  var CHAIN_HEX = "0x1237";
  var RPC_URL = "https://rpc.mainnet.chain.robinhood.com";
  var EXPLORER = "https://explorer.mainnet.chain.robinhood.com";
  var NFT = "0xb851e7156f6c7dda14b35a03320dae92c7dad046";
  var SEADROP = "0x00005EA00Ac477B1030CE78506496e8C2dE24bf5";
  // Fee recipient: project payout wallet. Public feeBps is 1000, so a zero
  // recipient would burn 10 percent of every public mint price.
  var FEE_RECIPIENT = "0x6A9A8DB90086a62089CE0e700347dE70f076a455";
  var ZERO = "0x0000000000000000000000000000000000000000";
  var PRICE_WEI = 700000000000000n; // 0.0007 ETH
  var MAX_SUPPLY = 2048;

  var WL_START = Date.parse("2026-12-11T08:00:00Z");
  var WL_END = Date.parse("2026-12-11T08:30:00Z");
  var PUB_START = WL_END;
  var PUB_END = Date.parse("2026-12-12T08:30:00Z");

  // AllowListMintParams, exactly as hashed into on-chain merkle root.
  var WL_PARAMS = {
    mintPrice: 0n,
    maxTotalMintableByWallet: 1n,
    startTime: 1796976000n,
    endTime: 1796977800n,
    dropStageIndex: 1n,
    maxTokenSupplyForStage: 512n,
    feeBps: 0n,
    restrictFeeRecipients: false
  };

  function word(value) {
    var hex = BigInt(value).toString(16);
    return "0".repeat(64 - hex.length) + hex;
  }
  function addrWord(address) {
    return "000000000000000000000000" + address.toLowerCase().replace(/^0x/, "");
  }
  function bytes32Word(value) {
    return value.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  }

  function encodeMintPublic(quantity) {
    return "0x161ac21f" + addrWord(NFT) + addrWord(FEE_RECIPIENT) +
      addrWord(ZERO) + word(quantity);
  }

  function encodeMintAllowList(proof) {
    var p = WL_PARAMS;
    var head = addrWord(NFT) + addrWord(FEE_RECIPIENT) + addrWord(ZERO) +
      word(1) +
      word(p.mintPrice) + word(p.maxTotalMintableByWallet) +
      word(p.startTime) + word(p.endTime) + word(p.dropStageIndex) +
      word(p.maxTokenSupplyForStage) + word(p.feeBps) +
      word(p.restrictFeeRecipients ? 1 : 0);
    // Head is 13 words once offset word is counted: 13 * 32 = 416 bytes.
    var offset = word(416);
    var tail = word(proof.length) + proof.map(bytes32Word).join("");
    return "0x4300a4e6" + head + offset + tail;
  }

  function phaseAt(now) {
    if (now < WL_START) return "before";
    if (now < WL_END) return "whitelist";
    if (now < PUB_END) return "public";
    return "closed";
  }

  var api = {
    encodeMintPublic: encodeMintPublic,
    encodeMintAllowList: encodeMintAllowList,
    phaseAt: phaseAt,
    PRICE_WEI: PRICE_WEI,
    WL_START: WL_START, WL_END: WL_END, PUB_END: PUB_END
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    connect: $("connectBtn"), account: $("accountLine"),
    phase: $("phaseLine"), countdown: $("countdownLine"),
    supply: $("supplyLine"), bar: $("supplyBar"),
    wlStatus: $("wlStatus"), wlBtn: $("wlMintBtn"),
    pubBtn: $("pubMintBtn"), qty: $("qtyValue"),
    minus: $("qtyMinus"), plus: $("qtyPlus"), total: $("pubTotal"),
    log: $("mintLog")
  };

  var account = null;
  var proofByAddress = null;
  var myProof = null;
  var quantity = 1;
  var busy = false;

  function log(message, isError) {
    els.log.textContent = message;
    els.log.className = "mint-log" + (isError ? " err" : "");
  }
  function shortAddr(a) { return a.slice(0, 6) + "…" + a.slice(-4); }
  function fmtEth(wei) {
    var s = (Number(wei) / 1e18).toFixed(4);
    return s.replace(/0+$/, "").replace(/\.$/, "") + " ETH";
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function fmtCountdown(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
    var m = Math.floor(s % 3600 / 60), sec = s % 60;
    var core = pad2(h) + ":" + pad2(m) + ":" + pad2(sec);
    return d > 0 ? d + "d " + core : core;
  }

  function refreshPhase() {
    var now = Date.now();
    var phase = phaseAt(now);
    if (phase === "before") {
      els.phase.textContent = "Whitelist mint opens 08:00 UTC, Dec 11";
      els.countdown.textContent = "Opens in " + fmtCountdown(WL_START - now);
    } else if (phase === "whitelist") {
      els.phase.textContent = "Whitelist mint is live, free";
      els.countdown.textContent = "Closes in " + fmtCountdown(WL_END - now) +
        " · Public mint follows at 08:30 UTC";
    } else if (phase === "public") {
      els.phase.textContent = "Public mint is live, 0.0007 ETH";
      els.countdown.textContent = "Closes in " + fmtCountdown(PUB_END - now);
    } else {
      els.phase.textContent = "Mint window has closed";
      els.countdown.textContent = "Tiles trade on OpenSea now";
    }
    els.wlBtn.disabled = busy || !account || !myProof || phase !== "whitelist";
    els.pubBtn.disabled = busy || !account || phase !== "public";
    els.wlBtn.textContent = phase === "whitelist" ? "Mint free tile" :
      phase === "before" ? "Whitelist opens 08:00 UTC" : "Whitelist window closed";
    els.pubBtn.textContent = phase === "public" ?
      "Mint " + quantity + (quantity === 1 ? " tile" : " tiles") :
      phase === "closed" ? "Public window closed" : "Public opens 08:30 UTC";
    els.qty.textContent = String(quantity);
    els.total.textContent = fmtEth(PRICE_WEI * BigInt(quantity));
  }

  function rpcCall(method, params) {
    return fetch(RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.error) throw new Error(j.error.message || "RPC error");
      return j.result;
    });
  }

  function refreshSupply() {
    rpcCall("eth_call", [{ to: NFT, data: "0x18160ddd" }, "latest"])
      .then(function (result) {
        var minted = Number(BigInt(result));
        els.supply.textContent = minted.toLocaleString("en-US") + " / 2,048 minted";
        els.bar.style.width = Math.min(100, minted / MAX_SUPPLY * 100) + "%";
      })
      .catch(function () { /* keep last shown value */ });
  }

  function loadProofs() {
    return fetch("wl-proofs.json?v=1")
      .then(function (r) {
        if (!r.ok) throw new Error("proof file " + r.status);
        return r.json();
      })
      .then(function (data) {
        proofByAddress = {};
        data.proofs.forEach(function (entry) {
          proofByAddress[entry.address.toLowerCase()] = entry.proof;
        });
      });
  }

  function updateWhitelistStatus() {
    if (!account) {
      els.wlStatus.textContent = "Connect a wallet to check whitelist status.";
      myProof = null;
    } else if (!proofByAddress) {
      els.wlStatus.textContent = "Loading whitelist proofs…";
      myProof = null;
    } else if (proofByAddress[account.toLowerCase()]) {
      myProof = proofByAddress[account.toLowerCase()];
      els.wlStatus.textContent = "Whitelist spot confirmed for " + shortAddr(account) + ". One free tile, gas only.";
    } else {
      myProof = null;
      els.wlStatus.textContent = shortAddr(account) + " has no whitelist spot. Public mint opens 08:30 UTC.";
    }
    refreshPhase();
  }

  function ensureChain() {
    return window.ethereum.request({ method: "eth_chainId" }).then(function (id) {
      if (id === CHAIN_HEX) return null;
      return window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: CHAIN_HEX }]
      }).catch(function (err) {
        if (err && err.code === 4902) {
          return window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [{
              chainId: CHAIN_HEX,
              chainName: "Robinhood Chain",
              nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
              rpcUrls: [RPC_URL],
              blockExplorerUrls: [EXPLORER]
            }]
          });
        }
        throw err;
      });
    });
  }

  function connect() {
    if (!window.ethereum) {
      log("No browser wallet found. Open this page inside a wallet browser, or mint on OpenSea.", true);
      return;
    }
    busy = true; refreshPhase();
    window.ethereum.request({ method: "eth_requestAccounts" })
      .then(function (accounts) {
        account = accounts[0];
        return ensureChain();
      })
      .then(function () {
        els.connect.textContent = "Wallet connected";
        els.account.textContent = shortAddr(account) + " · Robinhood Chain (4663)";
        log("Wallet connected. Pick a stage below.");
        return proofByAddress ? null : loadProofs();
      })
      .then(updateWhitelistStatus)
      .catch(function (err) {
        log(describeError(err), true);
      })
      .finally(function () { busy = false; refreshPhase(); });
  }

  var REVERT_REASONS = {
    "0x13da22f2": "Mint stage is not active yet, or has already closed.",
    "0x09bde339": "Whitelist proof was rejected. Reconnect with your registered wallet.",
    "0x02e649b1": "Payment amount does not match mint price.",
    "0xedc01273": "Wallet limit reached for this stage.",
    "0xe12d2314": "Stage supply is sold out.",
    "0x768dc598": "Fee recipient was rejected by SeaDrop.",
    "0x5136e8d5": "Fee recipient was rejected by SeaDrop.",
    "0x7b26e786": "Fee recipient was rejected by SeaDrop.",
    "0xc932f598": "Allowlist is not set on SeaDrop."
  };

  function describeError(err) {
    if (!err) return "Something went wrong. Try again.";
    if (err.code === 4001) return "Request rejected in wallet.";
    var data = err.data || (err.info && err.info.error && err.info.error.data) || "";
    if (typeof data === "string" && REVERT_REASONS[data.slice(0, 10)]) {
      return REVERT_REASONS[data.slice(0, 10)];
    }
    var msg = err.message || String(err);
    for (var sel in REVERT_REASONS) {
      if (msg.indexOf(sel.slice(2)) !== -1) return REVERT_REASONS[sel];
    }
    if (/insufficient funds/i.test(msg)) {
      return "Insufficient ETH on Robinhood Chain for price plus gas.";
    }
    return msg.length > 220 ? msg.slice(0, 220) + "…" : msg;
  }

  function waitReceipt(hash) {
    var tries = 0;
    return new Promise(function (resolve, reject) {
      (function poll() {
        rpcCall("eth_getTransactionReceipt", [hash])
          .then(function (receipt) {
            if (receipt) return resolve(receipt);
            if (++tries > 90) return reject(new Error("Receipt timeout. Check explorer link above."));
            setTimeout(poll, 2000);
          })
          .catch(function () { setTimeout(poll, 3000); });
      })();
    });
  }

  function sendMint(data, valueWei, label) {
    if (!account) { log("Connect a wallet first.", true); return; }
    busy = true; refreshPhase();
    log("Checking " + label + " on-chain…");
    ensureChain()
      .then(function () {
        // Preflight simulation: a revert here costs nothing.
        return window.ethereum.request({
          method: "eth_call",
          params: [{
            from: account, to: SEADROP, data: data,
            value: "0x" + valueWei.toString(16)
          }, "latest"]
        });
      })
      .then(function () {
        log("Simulation passed. Confirm " + label + " in your wallet.");
        return window.ethereum.request({
          method: "eth_sendTransaction",
          params: [{
            from: account, to: SEADROP, data: data,
            value: "0x" + valueWei.toString(16)
          }]
        });
      })
      .then(function (hash) {
        els.log.innerHTML = "Transaction sent. Waiting for confirmation… " +
          '<a href="' + EXPLORER + "/tx/" + hash + '" target="_blank" rel="noopener">View on explorer</a>';
        els.log.className = "mint-log";
        return waitReceipt(hash).then(function (receipt) { return { hash: hash, receipt: receipt }; });
      })
      .then(function (out) {
        if (out.receipt.status === "0x1") {
          els.log.innerHTML = "Mint confirmed. Welcome to 2048 LIFE. " +
            '<a href="' + EXPLORER + "/tx/" + out.hash + '" target="_blank" rel="noopener">View transaction</a>' +
            ' · <a href="https://opensea.io/collection/2048-life" target="_blank" rel="noopener">View collection on OpenSea</a>';
          els.log.className = "mint-log ok";
        } else {
          els.log.innerHTML = "Transaction reverted on-chain. " +
            '<a href="' + EXPLORER + "/tx/" + out.hash + '" target="_blank" rel="noopener">View transaction</a>';
          els.log.className = "mint-log err";
        }
        refreshSupply();
      })
      .catch(function (err) { log(describeError(err), true); })
      .finally(function () { busy = false; refreshPhase(); });
  }

  els.connect.addEventListener("click", connect);
  els.wlBtn.addEventListener("click", function () {
    if (!myProof) { log("No whitelist spot found for this wallet.", true); return; }
    sendMint(encodeMintAllowList(myProof), 0n, "free whitelist mint");
  });
  els.pubBtn.addEventListener("click", function () {
    sendMint(encodeMintPublic(quantity), PRICE_WEI * BigInt(quantity), "public mint");
  });
  els.minus.addEventListener("click", function () {
    quantity = Math.max(1, quantity - 1); refreshPhase();
  });
  els.plus.addEventListener("click", function () {
    quantity = Math.min(5, quantity + 1); refreshPhase();
  });

  if (window.ethereum && window.ethereum.on) {
    window.ethereum.on("accountsChanged", function (accounts) {
      account = accounts && accounts[0] ? accounts[0] : null;
      els.account.textContent = account ?
        shortAddr(account) + " · Robinhood Chain (4663)" : "No wallet connected";
      els.connect.textContent = account ? "Wallet connected" : "Connect wallet";
      updateWhitelistStatus();
    });
    window.ethereum.on("chainChanged", function () { refreshPhase(); });
  }

  loadProofs().then(updateWhitelistStatus).catch(function () {
    els.wlStatus.textContent = "Whitelist proofs failed to load. Refresh, or mint on OpenSea.";
  });
  refreshPhase();
  refreshSupply();
  setInterval(refreshPhase, 1000);
  setInterval(refreshSupply, 15000);
})();
