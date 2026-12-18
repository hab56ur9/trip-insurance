const POLICY_TUPLE = "tuple(address insured,uint256 tokenId,bytes32 subject,tuple(address oracle,bytes32 kind,uint8 comparison,int256 threshold) condition,uint64 biddingEnd,uint64 windowStart,uint64 windowEnd,uint64 judgingEnd,uint256 premium,uint256 minCoverage,uint256 coverage,uint256 usedPremium,uint256 unitShare,uint16 soldUnits,uint8 status)";
const BID_TUPLE = "tuple(address bidder,uint16 units,uint16 filled,bool refunded,bool claimed,uint256 unitCoverage)";
const BOOKING_TUPLE = "tuple(bytes32 subject,uint64 start,uint64 end,uint256 amount)";
const INSURANCE_ABI = [
  "function policyCount() view returns (uint256)",
  `function policyOf(uint256) view returns (${POLICY_TUPLE})`,
  "function statusOf(uint256) view returns (uint8)",
  `function bidsOf(uint256) view returns (${BID_TUPLE}[])`,
  `function snapshot(address account, uint256 fromId, uint256 limit) view returns (uint256 time, uint256 credit, uint256 count, tuple(uint256 id, uint8 status, ${POLICY_TUPLE} policy, ${BID_TUPLE}[] bids)[] views)`,
  "function holdingOf(uint256,address) view returns (uint256 units,uint256 deposit)",
  "function credits(address) view returns (uint256)",
  "function owner() view returns (address)",
  "function approvedOracle(address) view returns (bool)",
  "function setOracle(address oracle, bool approved)",
  "function requestPolicy(uint256 tokenId, tuple(address oracle,bytes32 kind,uint8 comparison,int256 threshold) condition, uint256 minCoverage, uint64 biddingEnd) payable returns (uint256)",
  "function placeBid(uint256 policyId, uint16 units, uint256 unitCoverage) payable",
  "function bind(uint256 policyId)",
  "function voidPolicy(uint256 policyId)",
  "function claim(uint256 policyId)",
  "function withdraw()",
  "error NotBookingOwner()",
  "error InvalidRequest()",
  "error WrongStatus()",
  "error BiddingClosed()",
  "error BiddingOpen()",
  "error NotAllowed()",
  "error BelowMinimum()",
  "error WrongPayment()",
  "error TooManyBids()",
  "error JudgingClosed()",
  "error JudgingOpen()",
  "error WrongOracle()",
  "error NothingToClaim()",
  "error TransferFailed()",
  "error Reentrancy()",
  "error NotOwner()",
  "error OracleNotApproved()",
];
const NFT_ABI = [
  "function issuer() view returns (address)",
  "function mint(address to, bytes32 subject, uint64 start, uint64 end, uint256 amount) returns (uint256)",
  "function totalMinted() view returns (uint256)",
  "function ownerOf(uint256) view returns (address)",
  `function bookingOf(uint256) view returns (${BOOKING_TUPLE})`,
  `function bookingsOf(address owner) view returns (uint256[] tokenIds, ${BOOKING_TUPLE}[] list)`,
  "error NotIssuer()",
  "error NotOwner()",
  "error UnknownToken()",
  "error InvalidBooking()",
];
const ERRORS = {
  NotBookingOwner: "이 예약 NFT의 소유자가 아니에요",
  InvalidRequest: "입력값을 확인해 주세요 (모집 마감은 예약 시작 전이어야 해요)",
  WrongStatus: "지금 단계에서는 할 수 없어요",
  BiddingClosed: "입찰이 마감됐어요",
  BiddingOpen: "아직 입찰 중이에요",
  NotAllowed: "구매자와 오라클은 입찰할 수 없어요",
  BelowMinimum: "지분당 보장금액이 시작가보다 낮아요",
  WrongPayment: "예치금이 지분 수 × 지분당 보장금액과 달라요",
  TooManyBids: "이 보험의 입찰이 가득 찼어요",
  JudgingClosed: "판정 기간이 아니에요",
  JudgingOpen: "아직 판정 기간이에요",
  WrongOracle: "조건에 지정된 오라클의 서명이 아니에요",
  NothingToClaim: "청구할 금액이 없어요",
  OracleNotApproved: "승인된 오라클이 아니에요",
  NotOwner: "권한이 없어요",
};
const STATUS = ["없음", "모집 중", "보장 중", "유찰", "지급", "만료", "무효"];
const STATUS_CHIP = ["gray", "info", "info", "gray", "good", "gray", "warn"];
const TEST_KEYS = {
  4: "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
  5: "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba",
  6: "0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e",
  7: "0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356",
};

const BOOKING_START_AFTER = 1800;
const BOOKING_DURATION = 60;
const SNAPSHOT_PAGE = 50;

const QUERY = new URLSearchParams(location.search);
const HOST = location.hostname || "127.0.0.1";
const SITE = new URL(".", document.currentScript.src);
const LOCAL_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(HOST);
const NETWORK = QUERY.get("network") || (LOCAL_HOST ? "local" : "base-sepolia");
const PLATFORM = QUERY.get("platform") || `http://${HOST}:8787`;
const ORACLE_API = QUERY.get("oracle") || "http://127.0.0.1:8788";
const ETH_KRW = Number(QUERY.get("krw")) > 0 ? Number(QUERY.get("krw")) : 3258000;

let provider;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const eth = (wei) => `${Number(ethers.formatEther(wei)).toLocaleString("ko-KR", { maximumFractionDigits: 6 })} ETH`;
const krw = (wei) => `${Math.round(Number(ethers.formatEther(wei)) * ETH_KRW).toLocaleString("ko-KR")}원`;
const krwToWei = (won) => ethers.parseEther((Number(String(won).replace(/[^0-9]/g, "")) / ETH_KRW).toFixed(12));
const weiToKrw = (wei) => Math.round(Number(ethers.formatEther(wei)) * ETH_KRW / 10) * 10;
const weiToKrwCeil = (wei) => Math.ceil(Number(ethers.formatEther(wei)) * ETH_KRW - 1e-3);
const won = (n) => Number(n).toLocaleString("ko-KR");
const ethHint = (value) => {
  try {
    return `≈ ${eth(krwToWei(value))}`;
  } catch {
    return "";
  }
};
const money = (wei) => `<span class="money"><span>${krw(wei)}</span><small>${eth(wei)}</small></span>`;
const when = (ts) => new Date(Number(ts) * 1000).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const left = (ts, now) => {
  const s = Number(ts) - now;
  if (s <= 0) return "지남";
  return s >= 3600 ? `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분 남음` : `${Math.ceil(s / 60)}분 남음`;
};

async function api(base, path, body) {
  const res = await fetch(`${base}${path}`, body ? { method: "POST", body: JSON.stringify(body) } : undefined);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${res.status}`);
  return data;
}

function toast(message, error = false) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.setAttribute("role", error ? "alert" : "status");
  el.className = `toast on${error ? " err" : ""}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.className = "toast"), error ? 4200 : 2400);
}

function reason(e, iface) {
  const data = e?.data || e?.info?.error?.data || e?.error?.data;
  reason.errors ||= new ethers.Interface([...new Set([...INSURANCE_ABI, ...NFT_ABI].filter((f) => f.startsWith("error ")))]);
  for (const known of data ? [iface, reason.errors] : []) {
    try {
      const parsed = known?.parseError(data);
      if (parsed) return ERRORS[parsed.name] || parsed.name;
    } catch {}
  }
  if (e?.code === "INSUFFICIENT_FUNDS") return "잔액이 부족해요";
  const text = e?.shortMessage || e?.message || String(e);
  if (LIMITED.test(`${text} ${e?.info?.error?.message || ""}`) || /missing revert data/.test(text)) return "체인 연결이 잠시 바빠요. 다시 시도해 주세요";
  const named = Object.keys(ERRORS).find((k) => text.includes(k));
  if (named) return ERRORS[named];
  if (/[가-힣]/.test(text)) return text;
  console.warn(text);
  return "체인 연결이 잠시 바빠요. 다시 시도해 주세요";
}

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function tempKey() {
  try {
    let key = localStorage.getItem("trip.tempKey");
    if (!key) localStorage.setItem("trip.tempKey", (key = ethers.Wallet.createRandom().privateKey));
    return key;
  } catch {
    return (tempKey.memory ||= ethers.Wallet.createRandom().privateKey);
  }
}

const roleKeys = {
  get: (role) => {
    try {
      return sessionStorage.getItem(`trip.key.${role}`) || "";
    } catch {
      return roleKeys[`memory.${role}`] || "";
    }
  },
  set: (role, key) => {
    try {
      sessionStorage.setItem(`trip.key.${role}`, key);
    } catch {
      roleKeys[`memory.${role}`] = key;
    }
  },
  clear: (role) => {
    try {
      sessionStorage.removeItem(`trip.key.${role}`);
    } catch {}
    delete roleKeys[`memory.${role}`];
  },
};

function injectedKey(role) {
  try {
    return (window.parent !== window && window.parent.tripKeys?.[role]) || window.tripKeys?.[role] || "";
  } catch {
    return window.tripKeys?.[role] || "";
  }
}

const KEY_CHECKS = {};

function askKey(label, check) {
  return sheet({
    id: "key",
    title: `${label} 서명 키`,
    hint: "이 탭에서만 쓰고, 탭을 닫으면 지워져요",
    body: `<div class="field"><input type="password" autocomplete="off" spellcheck="false" placeholder="0x…" aria-label="${esc(label)} 서명 키" enterkeyhint="done"></div>`,
    actions: [{ id: "cancel", label: "취소", ghost: true }, { id: "ok", label: "확인" }],
    focus: "input",
    onOpen(ctl, act) {
      const input = ctl.el.querySelector("input");
      input.addEventListener("keydown", (e) => e.key === "Enter" && act("ok", ctl.el.querySelector('[data-act="ok"]')));
    },
    async onAction(name, ctl, button) {
      const key = ctl.el.querySelector("input").value.trim();
      let wallet;
      try {
        wallet = new ethers.Wallet(key);
      } catch {
        return ctl.error(`${label}의 키 형식이 아니에요`);
      }
      if (check) {
        const state = busy(button, "확인");
        const problem = await check(wallet).catch(() => "");
        state.done();
        if (problem) return ctl.error(problem);
      }
      return ctl.close(key);
    },
  }).then((key) => key || "");
}

async function roleKey(role, label) {
  const known = injectedKey(role) || roleKeys.get(role);
  if (known) return known;
  const key = await askKey(label, KEY_CHECKS[role]);
  if (!key) throw Object.assign(new Error(`${label} 키를 넣지 않았어요`), { cancelled: true });
  roleKeys.set(role, key);
  return key;
}

function serverIssuer() {
  return { issue: (to) => api(PLATFORM, "/bookings/import", { to }) };
}

function pageIssuer(ctx) {
  return {
    issue: async (to, onProgress) => {
      const wallet = new ethers.Wallet(await roleKey("issuer", "발급사"), ctx.provider);
      const [issuer, { time: now, views }, owned] = await Promise.all([ctx.nft.issuer(), ctx.snapshot(to), ctx.bookingsOf(to)]);
      if (wallet.address !== issuer) {
        roleKeys.clear("issuer");
        throw new Error("예약 NFT의 발급사 키가 아니에요");
      }
      const insured = new Set(views.filter((p) => p.policy.insured === to).map((p) => Number(p.policy.tokenId)));
      const open = new Set(owned.filter((b) => !insured.has(b.tokenId) && Number(b.booking.start) - now > Number(ctx.config.minGap) + 60).map((b) => b.booking.subject));
      const nft = new ethers.Contract(ctx.config.nft, NFT_ABI, new ethers.NonceManager(wallet));
      const missing = ctx.cases.filter((item) => !open.has(item.subjectId));
      const start = now + BOOKING_START_AFTER;
      const sent = [];
      for (const [i, item] of missing.entries()) {
        onProgress(i + 1, missing.length);
        sent.push(await nft.mint(to, item.subjectId, start, start + BOOKING_DURATION, ethers.parseEther(item.amountEth)));
      }
      await Promise.all(sent.map((tx) => tx.wait()));
      return { added: missing.length };
    },
  };
}

class PatientProvider extends ethers.JsonRpcProvider {
  async _send(payload) {
    for (let attempt = 1; ; attempt++) {
      try {
        const results = await super._send(payload);
        if (attempt >= 6 || !results.some((r) => LIMITED.test(r?.error?.message || ""))) return results;
      } catch (e) {
        if (attempt >= 6 || !LIMITED.test(e?.message || "")) throw e;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
}
const LIMITED = /limit|rate|429|too many/i;

async function loadNetwork() {
  if (NETWORK === "local") {
    const [config, cases] = await Promise.all([api(PLATFORM, "/config"), api(PLATFORM, "/cases")]);
    return { config, cases };
  }
  const res = await fetch(new URL(`networks/${NETWORK}.json`, SITE), { cache: "no-store" });
  const network = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(network.error || `${res.status}`);
  if (!network.config?.insurance) throw new Error("아직 공개 체인에 배포되지 않았어요");
  return network;
}

function networkProvider(config) {
  const network = ethers.Network.from(Number(config.chainId));
  return new PatientProvider(QUERY.get("rpc") || config.rpc || `http://${HOST}:8545`, network, {
    staticNetwork: network,
    batchMaxCount: 5,
    pollingInterval: config.local ? 250 : 1000,
  });
}

async function setup() {
  const select = $("walletMode");
  const { config, cases } = await loadNetwork();
  provider = networkProvider(config);
  const ctx = { config, cases, provider };
  ctx.read = new ethers.Contract(config.insurance, INSURANCE_ABI, provider);
  ctx.nft = new ethers.Contract(config.nft, NFT_ABI, provider);

  ctx.connect = async (mode = select?.value || "temp") => {
    const key = mode === "temp" ? tempKey() : mode === "key" ? await roleKey("wallet", "내 지갑") : TEST_KEYS[mode];
    ctx.wallet = new ethers.Wallet(key, provider);
    ctx.address = ctx.wallet.address;
    ctx.write = new ethers.Contract(config.insurance, INSURANCE_ABI, ctx.wallet);
    ctx.walletMode = mode;
    if ($("dot")) $("dot").className = "dot on";
  };
  if (select) {
    if (!config.local) [...select.options].filter((o) => o.value !== "temp" && o.value !== "key").forEach((o) => o.remove());
    const offered = (value) => [...select.options].some((o) => o.value === value);
    const remember = `trip.wallet.${document.body.dataset.role || "page"}`;
    ctx.useWallet = async (mode) => {
      const before = ctx.address;
      try {
        await ctx.connect(mode);
      } catch (e) {
        if (!ctx.wallet) await ctx.connect("temp");
        if (!e.cancelled) toast(e.message, true);
      }
      select.value = ctx.walletMode;
      if (ctx.walletMode !== "key") store(remember, ctx.walletMode);
      walletChip(ctx);
      if (before && before !== ctx.address) {
        forgetCarousels();
        ctx.onWalletChange?.();
      }
      return ctx.walletMode === mode;
    };
    await ctx.useWallet([QUERY.get("wallet"), stored(remember), "temp"].find(offered) || "temp");
    select.addEventListener("change", async () => {
      if (select.value !== ctx.walletMode && (await ctx.useWallet(select.value))) ctx.refresh?.();
    });
  }

  ctx.caseOf = (subject) => cases.find((c) => c.subjectId === subject);
  ctx.now = async () => Number((await provider.getBlock("latest")).timestamp);

  ctx.sendTx = async (button, run, { onError = (text) => toast(text, true) } = {}) => {
    const state = busy(button, "보내는 중…");
    try {
      const tx = await run(state.set);
      state.set("블록을 기다리는 중…");
      return (await tx.wait()) || { status: 1 };
    } catch (e) {
      onError(e?.code === "INSUFFICIENT_FUNDS" ? "잔액이 부족해요" : reason(e, ctx.read.interface));
      return null;
    } finally {
      state.done();
    }
  };

  const policyView = (view) => ({
    id: Number(view.id),
    policy: view.policy,
    status: Number(view.status),
    stored: Number(view.policy.status),
    bids: view.bids,
    item: ctx.caseOf(view.policy.subject),
  });
  ctx.snapshot = async (account = ctx.address) => {
    const who = account || ethers.ZeroAddress;
    const first = await ctx.read.snapshot(who, 1, SNAPSHOT_PAGE);
    const count = Number(first.count);
    const starts = [];
    for (let from = 1 + SNAPSHOT_PAGE; from <= count; from += SNAPSHOT_PAGE) starts.push(from);
    const rest = await Promise.all(starts.map((from) => ctx.read.snapshot(who, from, SNAPSHOT_PAGE)));
    return { time: Number(first.time), credit: first.credit, count, views: [first, ...rest].flatMap((page) => page.views.map(policyView)) };
  };
  ctx.policies = async () => (await ctx.snapshot()).views;

  ctx.bookingsOf = async (address) => {
    if (!address) return [];
    const [tokenIds, list] = await ctx.nft.bookingsOf(address);
    return tokenIds.map((tokenId, i) => ({ tokenId: Number(tokenId), booking: list[i] }));
  };

  ctx.issuer = NETWORK === "local" ? serverIssuer() : pageIssuer(ctx);
  ctx.importBookings = (onProgress = () => {}) => ctx.issuer.issue(ctx.address, onProgress);

  ctx.gasBanner = async () => {
    if (NETWORK !== "local" || config.participants) return;
    const low = (await provider.getBalance(ctx.address)) < ethers.parseEther("0.01");
    $("gas").hidden = !low;
  };
  $("gasBtn")?.addEventListener("click", async () => {
    try {
      await api(PLATFORM, "/faucet", { to: ctx.address });
      toast("테스트 ETH를 받았어요");
      ctx.refresh?.();
    } catch (e) {
      toast(e.message, true);
    }
  });
  return ctx;
}

const ICON = {
  check: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`,
  cross: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
  back: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>`,
  next: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`,
  down: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  swap: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="m17 20 4-4-4-4"/><path d="M21 16H7"/></svg>`,
  minus: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
};

const short = (address) => (address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "");
const PAID_OUT = new ethers.Interface(["event Withdrawn(address indexed account, uint256 amount)", "event Claimed(uint256 indexed policyId, address indexed holder, uint256 amount)"]);
const loggedAmount = (receipt, name, fallback) => {
  for (const log of receipt?.logs || []) {
    try {
      const parsed = PAID_OUT.parseLog(log);
      if (parsed?.name === name) return parsed.args.amount;
    } catch {}
  }
  return fallback;
};
const withdrawn = (receipt, fallback) => loggedAmount(receipt, "Withdrawn", fallback);
const claimed = (receipt, fallback) => loggedAmount(receipt, "Claimed", fallback);
const RESERVE = { local: "0.001", public: "0.00002" };
const gasReserve = (config) => ethers.parseEther(config.local ? RESERVE.local : RESERVE.public);

function fillIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    if (el.dataset.filled) return;
    el.dataset.filled = "1";
    el.insertAdjacentHTML("afterbegin", ICON[el.dataset.icon] || "");
  });
}

const painted = new WeakMap();
function paint(el, html) {
  if (!el || painted.get(el) === html) return false;
  painted.set(el, html);
  el.innerHTML = html;
  return true;
}

function session(key, value) {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    sessionStorage.setItem(key, value);
  } catch {}
  return null;
}

const nav = (() => {
  let embedded = false;
  try {
    embedded = window.top !== window.self;
  } catch {
    embedded = true;
  }
  const stack = [];
  const sheets = new Map();
  const waiters = [];
  const scrolls = {};
  let titles = {};
  let first = "home";
  let wired = false;
  const state = (view, depth = 0, pages = 0, sheet = "") => ({ trip: 1, view, depth, pages, sheet });
  let cur = state("home");

  function paintView(next, dir) {
    document.querySelectorAll("section[data-view]").forEach((el) => {
      const on = el.dataset.view === next.view;
      el.hidden = !on;
      if (!on || !dir) return;
      el.classList.remove("enter-forward", "enter-back", "enter-fade");
      void el.offsetWidth;
      el.classList.add(`enter-${dir}`);
    });
    document.body.dataset.screen = next.view;
    if ($("back")) $("back").hidden = next.pages === 0;
    if ($("heading")) $("heading").textContent = titles[next.view] || "";
    if ($("toast")) $("toast").className = "toast";
  }

  function settle() {
    for (const waiter of waiters.slice()) {
      if (!waiter.test()) continue;
      waiters.splice(waiters.indexOf(waiter), 1);
      waiter.resolve();
    }
  }

  function wait(test) {
    return new Promise((resolve) => {
      if (test()) return resolve();
      const waiter = { test, resolve };
      waiters.push(waiter);
      setTimeout(() => {
        const at = waiters.indexOf(waiter);
        if (at < 0) return;
        waiters.splice(at, 1);
        resolve();
      }, 1500);
    });
  }

  function apply(next, dir) {
    const before = cur;
    cur = next;
    if (before.sheet && before.sheet !== next.sheet) {
      const open = sheets.get(before.sheet);
      sheets.delete(before.sheet);
      open?.hide();
    }
    if (next.view !== before.view) {
      scrolls[before.view] = window.scrollY;
      paintView(next, dir);
      window.scrollTo(0, dir === "back" ? scrolls[next.view] || 0 : 0);
      if (dir && document.activeElement !== document.body && !document.activeElement?.closest(".sheet")) $("heading")?.focus({ preventScroll: true });
    }
    settle();
  }

  function onPop(e) {
    if (embedded) return;
    const next = e.state?.trip ? e.state : state(first);
    if (next.sheet && !sheets.has(next.sheet)) {
      cur = { ...next };
      history.back();
      return;
    }
    apply(next, next.depth < cur.depth ? "back" : "forward");
  }

  function onKey(e) {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (!cur.sheet && cur.pages === 0) return;
    e.preventDefault();
    api.back();
  }

  function wire() {
    if (wired) return;
    wired = true;
    addEventListener("popstate", onPop);
    addEventListener("keydown", onKey);
    if (embedded) addEventListener("keydown", passToDeck);
  }

  function passToDeck(e) {
    if (e.defaultPrevented || !["ArrowLeft", "ArrowRight", "PageUp", "PageDown"].includes(e.key) || e.target.closest?.("input, textarea, select")) return;
    e.preventDefault();
    window.parent.postMessage({ deckKey: e.key }, location.origin);
  }

  const api = {
    embedded,
    init(viewTitles, start = "home") {
      titles = viewTitles;
      first = start;
      wire();
      fillIcons();
      const prior = embedded ? null : history.state;
      cur = state(start);
      paintView(cur);
      if (prior?.trip && prior.depth > 0) history.go(-prior.depth);
      else if (!embedded) history.replaceState(cur, "", location.pathname + location.search);
      if ($("back")) $("back").onclick = () => api.back();
    },
    push(view) {
      const next = state(view, cur.depth + 1, cur.pages + 1);
      if (embedded) stack.push(cur);
      else history.pushState(next, "");
      apply(next, "forward");
    },
    replace(view) {
      const next = { ...cur, view, sheet: "" };
      if (!embedded) history.replaceState(next, "");
      apply(next, "fade");
    },
    back() {
      if (cur.depth === 0) return Promise.resolve();
      const target = cur.depth - 1;
      const done = wait(() => cur.depth <= target);
      if (embedded) {
        const prev = stack.pop();
        if (prev) apply(prev, "back");
      } else history.back();
      return done;
    },
    home() {
      if (cur.depth === 0) return Promise.resolve();
      const done = wait(() => cur.depth === 0);
      if (embedded) {
        const root = stack[0];
        stack.length = 0;
        apply(root, "back");
      } else history.go(-cur.depth);
      return done;
    },
    openSheet(id, handle) {
      wire();
      const next = { ...cur, depth: cur.depth + 1, sheet: id };
      sheets.set(id, handle);
      if (embedded) stack.push(cur);
      else history.pushState(next, "");
      cur = next;
    },
    closeSheet(id) {
      return cur.sheet === id ? api.back() : Promise.resolve();
    },
    get view() {
      return cur.view;
    },
    get depth() {
      return cur.depth;
    },
  };
  return api;
})();

function keepFocusInside(e, root) {
  const items = [...root.querySelectorAll("button, input, [tabindex]:not([tabindex='-1'])")].filter((x) => !x.disabled && !x.hidden && x.offsetParent !== null);
  if (!items.length) return;
  const head = items[0];
  const tail = items[items.length - 1];
  if (e.shiftKey && (document.activeElement === head || document.activeElement === root)) {
    e.preventDefault();
    tail.focus();
  } else if (!e.shiftKey && document.activeElement === tail) {
    e.preventDefault();
    head.focus();
  }
}

function sheet({ id, title, hint = "", body = "", actions = [], onOpen, onAction, focus = "primary" }) {
  return new Promise((resolve) => {
    const opener = document.activeElement;
    const bg = Object.assign(document.createElement("div"), { className: "sheet-bg" });
    const el = Object.assign(document.createElement("div"), { className: "sheet", tabIndex: -1 });
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", `${id}-title`);
    const buttons = actions.map((a) => `<button type="button" class="btn${a.ghost ? " ghost" : ""}" data-act="${a.id}"${a.hidden ? " hidden" : ""}>${esc(a.label)}</button>`).join("");
    el.innerHTML = `<div class="grab" aria-hidden="true"></div><h3 id="${id}-title">${esc(title)}</h3>${hint ? `<p class="sheet-hint">${esc(hint)}</p>` : ""}${body}<div class="sheet-err" role="alert"></div>${buttons ? `<div class="sheet-act">${buttons}</div>` : ""}`;
    let value = null;
    let closed = false;
    const hide = () => {
      if (closed) return;
      closed = true;
      bg.classList.remove("on");
      el.classList.remove("on");
      document.body.classList.remove("sheet-open");
      setTimeout(() => {
        bg.remove();
        el.remove();
      }, 320);
      if (opener?.isConnected && opener !== document.body) opener.focus?.({ preventScroll: true });
      resolve(value);
    };
    const ctl = {
      el,
      get open() {
        return !closed;
      },
      error(text) {
        if (closed) {
          if (text) toast(text, true);
          return;
        }
        el.querySelector(".sheet-err").textContent = text || "";
      },
      close(result = null) {
        if (closed) return Promise.resolve();
        value = result;
        return nav.closeSheet(id);
      },
    };
    const act = async (name, button) => {
      if (closed) return;
      if (!name || name === "cancel") return ctl.close(null);
      ctl.error("");
      if (onAction) return onAction(name, ctl, button);
      return ctl.close(name);
    };
    bg.addEventListener("click", () => ctl.close(null));
    el.addEventListener("keydown", (e) => e.key === "Tab" && keepFocusInside(e, el));
    el.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => act(b.dataset.act, b)));
    fillIcons(el);
    document.body.append(bg, el);
    document.body.classList.add("sheet-open");
    nav.openSheet(id, { hide });
    onOpen?.(ctl, act);
    requestAnimationFrame(() => {
      bg.classList.add("on");
      el.classList.add("on");
      const target = focus === "input" ? el.querySelector("input") : focus === "primary" ? el.querySelector(".sheet-act .btn:not(.ghost):not([hidden])") : null;
      (target || el).focus({ preventScroll: true });
    });
  });
}

function lockSwitches(on) {
  ["walletChip", "swap"].forEach((id) => {
    const el = $(id);
    if (el) el.disabled = on;
  });
}

function busy(button, text) {
  const idle = button.innerHTML;
  const label = (next) => (button.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${esc(next)}</span>`);
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  label(text);
  busy.count = (busy.count || 0) + 1;
  lockSwitches(true);
  let open = true;
  return {
    set: label,
    done() {
      if (!open) return;
      open = false;
      busy.count -= 1;
      lockSwitches(busy.count > 0);
      button.disabled = false;
      button.removeAttribute("aria-busy");
      button.innerHTML = idle;
    },
  };
}

function pop(text, amount = "", note = "") {
  let el = $("pop");
  if (!el) {
    el = Object.assign(document.createElement("div"), { id: "pop", className: "pop" });
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.append(el);
  }
  el.innerHTML = `<div class="pop-card"><span class="pop-ic">${ICON.check}</span><b>${esc(text)}</b>${amount ? `<span class="pop-amt">${esc(amount)}</span>` : ""}${note ? `<small>${esc(note)}</small>` : ""}</div>`;
  el.classList.remove("on");
  void el.offsetWidth;
  el.classList.add("on");
  clearTimeout(pop.timer);
  pop.timer = setTimeout(() => el.classList.remove("on"), 1600);
}

const SKELETON = {
  card: `<div class="car sk-car" data-n="1" aria-busy="true"><div class="car-head"><span class="sk sk-label"></span></div><div class="car-stack"><div class="card"><span class="sk sk-title"></span><div class="sk-steps"><span class="sk sk-step"></span><span class="sk sk-step"></span><span class="sk sk-step"></span></div><span class="sk sk-foot"></span></div></div></div>`,
  rows: `<div class="sk-rows" aria-busy="true">${`<div class="sk-row"><span class="sk sk-line"></span><span class="sk sk-line short"></span></div>`.repeat(3)}</div>`,
};

const emptyBlock = (text) => `<div class="empty">${esc(text)}</div>`;
const errorBlock = () => `<div class="empty err-block"><p>체인 연결이 잠시 바빠요. 다시 시도해 주세요</p><button type="button" class="btn sm ghost" onclick="location.reload()">새로고침</button></div>`;

function missionStep(state, n, label, value = "") {
  const dot = state === "done" ? ICON.check : state === "fail" ? ICON.cross : state === "lock" ? ICON.lock : n;
  return `<div class="ms ${state}"><span class="ms-dot">${dot}</span><span class="ms-l">${label}</span><span class="ms-r">${value}</span></div>`;
}

const carousels = new Map();

function carousel(slot, { id, label, slides }) {
  const keys = slides.map((s) => String(s.key));
  let car = carousels.get(id);
  if (car && (car.slot !== slot || !slot.contains(car.root))) car = null;
  if (car && Date.now() < car.holdUntil) {
    car.pending = { slot, id, label, slides };
    clearTimeout(car.timer);
    car.timer = setTimeout(() => carousels.get(id) === car && car.pending && carousel(car.pending.slot, car.pending), car.holdUntil - Date.now() + 50);
    return car;
  }
  if (car) car.pending = null;
  if (!car || car.keys.join() !== keys.join() || car.label !== label) return buildCarousel(slot, id, label, slides, keys, car);
  slides.forEach((s, i) => paint(car.slides[i], s.html));
  return car;
}

function buildCarousel(slot, id, label, slides, keys, previous) {
  if (previous) {
    clearTimeout(previous.timer);
    previous.observer.disconnect();
  }
  const n = slides.length;
  const saved = previous?.currentKey ?? session(`trip.car.${id}`);
  const at = Math.max(0, keys.indexOf(String(saved)));
  const dots = n >= 2 && n <= 6 ? `<div class="car-dots">${keys.map((_, i) => `<button type="button" aria-label="${i + 1} / ${n}"></button>`).join("")}</div>` : "";
  const html = `<div class="car" data-n="${Math.min(n, 3)}" role="region" aria-roledescription="carousel" aria-label="${esc(label)}">
    <div class="car-head"><span class="car-label">${esc(label)}</span>${n >= 2 ? `<span class="car-count" aria-hidden="true"><b>1</b> / ${n}</span>` : ""}</div>
    <div class="car-stack"><div class="car-track">${slides.map((s, i) => `<div class="car-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${n}" data-key="${esc(s.key)}"></div>`).join("")}</div></div>${dots}</div>`;
  painted.set(slot, null);
  slot.innerHTML = html;
  const root = slot.firstElementChild;
  const track = root.querySelector(".car-track");
  const car = { id, slot, root, track, keys, label, n, at: -1, currentKey: null, holdUntil: 0, pending: null, timer: 0 };
  car.slides = [...root.querySelectorAll(".car-slide")];
  car.slides.forEach((el, i) => paint(el, slides[i].html));
  car.count = root.querySelector(".car-count b");
  car.dots = [...root.querySelectorAll(".car-dots button")];
  car.mark = (i) => {
    if (i === car.at) return;
    car.at = i;
    car.currentKey = keys[i];
    session(`trip.car.${id}`, keys[i]);
    if (car.count) car.count.textContent = String(i + 1);
    car.dots.forEach((d, k) => {
      d.tabIndex = k === i ? 0 : -1;
      if (k === i) d.setAttribute("aria-current", "true");
      else d.removeAttribute("aria-current");
    });
    car.slides.forEach((el, k) => (el.inert = k !== i));
  };
  car.place = () => {
    const width = track.clientWidth;
    if (width) track.scrollLeft = car.at * width;
  };
  const hold = (ms) => (car.holdUntil = Math.max(car.holdUntil, Date.now() + ms));
  track.addEventListener("scroll", () => {
    const width = track.clientWidth;
    if (!width) return;
    hold(400);
    car.mark(Math.min(n - 1, Math.max(0, Math.round(track.scrollLeft / width))));
  }, { passive: true });
  const release = () => (car.holdUntil = Math.min(car.holdUntil, Date.now() + 300));
  track.addEventListener("pointerdown", () => hold(1500), { passive: true });
  track.addEventListener("touchstart", () => hold(1500), { passive: true });
  track.addEventListener("pointerup", release, { passive: true });
  track.addEventListener("pointercancel", release, { passive: true });
  track.addEventListener("touchend", release, { passive: true });
  car.dots.forEach((d, i) => {
    d.addEventListener("click", () => track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" }));
    d.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      const next = Math.min(n - 1, Math.max(0, i + step));
      if (!step || next === i) return;
      e.preventDefault();
      car.mark(next);
      car.place();
      car.dots[next].focus();
    });
  });
  car.observer = new ResizeObserver(() => car.place());
  car.observer.observe(track);
  car.mark(at);
  car.place();
  carousels.set(id, car);
  return car;
}

function focusCard(id, key) {
  const car = carousels.get(id);
  if (!car) return;
  const i = car.keys.indexOf(String(key));
  if (i < 0) return;
  car.holdUntil = 0;
  car.mark(i);
  car.place();
  const slide = car.slides[i];
  slide.classList.remove("pulse");
  void slide.offsetWidth;
  slide.classList.add("pulse");
  setTimeout(() => slide.classList.remove("pulse"), 1000);
}

function dropCarousel(id) {
  const car = carousels.get(id);
  if (!car) return;
  clearTimeout(car.timer);
  car.observer.disconnect();
  carousels.delete(id);
}

const landed = new Set();

function landOnAction(id) {
  const car = carousels.get(id);
  if (!car || landed.has(id)) return;
  landed.add(id);
  const acts = car.slides.map((el) => Boolean(el.querySelector(".card-foot .btn")));
  if (acts[Math.max(0, car.at)] || !acts.includes(true)) return;
  car.mark(acts.indexOf(true));
  car.place();
}

function forgetCarousels() {
  landed.clear();
  try {
    Object.keys(sessionStorage).filter((key) => key.startsWith("trip.car.")).forEach((key) => sessionStorage.removeItem(key));
  } catch {}
}

function stepperHtml(label, unit) {
  return `<div class="stepper"><button type="button" data-delta="-1" aria-label="${esc(label)} 줄이기">${ICON.minus}</button><span class="num"><input inputmode="numeric" autocomplete="off" aria-label="${esc(label)}"><span class="unit">${esc(unit)}</span></span><button type="button" data-delta="1" aria-label="${esc(label)} 늘리기">${ICON.plus}</button></div>`;
}

function bindStepper(root, { value, step, min = 0, max = Infinity, onChange }) {
  const input = root.querySelector("input");
  const [down, up] = root.querySelectorAll("button");
  const limits = { min, max };
  let current = value;
  const clamp = (v) => Math.min(limits.max, Math.max(limits.min, v));
  const fit = () => {
    const digits = input.value.replace(/[^0-9]/g, "").length;
    input.style.width = `${Math.max(2, digits + (input.value.length - digits) * 0.4)}ch`;
  };
  const show = () => {
    input.value = won(current);
    down.disabled = current <= limits.min;
    up.disabled = current >= limits.max;
    fit();
  };
  const set = (v) => {
    current = clamp(v);
    show();
    onChange(current);
  };
  down.onclick = () => set(current - step);
  up.onclick = () => set(current + step);
  input.oninput = () => {
    fit();
    const typed = Number(input.value.replace(/[^0-9]/g, "")) || 0;
    if (typed > limits.max) return set(limits.max);
    current = clamp(typed);
    down.disabled = current <= limits.min;
    up.disabled = current >= limits.max;
    onChange(current);
  };
  input.onblur = show;
  input.onkeydown = (e) => e.key === "Enter" && input.blur();
  show();
  return {
    get value() {
      return current;
    },
    set(v) {
      current = clamp(v);
      show();
    },
    limit(next) {
      Object.assign(limits, next);
      current = clamp(current);
      show();
    },
  };
}

const WALLET_SHORT = { 4: "구매자 #4", 5: "alice #5", 6: "bob #6", 7: "carol #7", temp: "임시 지갑" };

function walletChip(ctx) {
  const label = $("walletLabel");
  if (!label) return;
  label.textContent = ctx.walletMode === "key" ? short(ctx.address) : WALLET_SHORT[ctx.walletMode] || short(ctx.address);
  $("walletChip")?.setAttribute("aria-label", `지갑 ${label.textContent}`);
}

function walletSheet(ctx) {
  const select = $("walletMode");
  const known = () => injectedKey("wallet") || roleKeys.get("wallet");
  const addressOf = (mode) => {
    try {
      const key = mode === "temp" ? tempKey() : mode === "key" ? known() : TEST_KEYS[mode];
      return key ? new ethers.Wallet(key).address : "";
    } catch {
      return "";
    }
  };
  const rows = [...select.options]
    .map((o) => {
      const on = o.value === ctx.walletMode;
      const address = addressOf(o.value);
      return `<button type="button" class="wrow${on ? " on" : ""}" role="radio" aria-checked="${on}" data-wallet="${o.value}"><span class="radio" aria-hidden="true"></span><span class="wrow-l"><b>${esc(o.textContent)}</b>${address ? `<small>${short(address)}</small>` : ""}</span></button>`;
    })
    .join("");
  const body = `<div class="wrows" role="radiogroup" aria-label="지갑">${rows}</div>
    <div class="key-field" hidden><h4>내 지갑 서명 키</h4><p class="sheet-hint">이 탭에서만 쓰고, 탭을 닫으면 지워져요</p><div class="field"><input type="password" autocomplete="off" spellcheck="false" placeholder="0x…" aria-label="내 지갑 서명 키" enterkeyhint="done"></div></div>`;
  return sheet({
    id: "wallet",
    title: "지갑",
    body,
    focus: "none",
    actions: [{ id: "cancel", label: "취소", ghost: true }, { id: "ok", label: "확인", hidden: true }],
    onOpen(ctl, act) {
      const field = ctl.el.querySelector(".key-field");
      const input = field.querySelector("input");
      const ok = ctl.el.querySelector('[data-act="ok"]');
      ctl.el.querySelectorAll("[data-wallet]").forEach((row) =>
        row.addEventListener("click", async () => {
          const mode = row.dataset.wallet;
          if (mode === "key" && !known()) {
            ctl.el.querySelectorAll("[data-wallet]").forEach((r) => {
              r.classList.toggle("on", r === row);
              r.setAttribute("aria-checked", String(r === row));
              r.hidden = r !== row;
            });
            field.hidden = false;
            ok.hidden = false;
            input.focus();
            return;
          }
          await ctl.close();
          if (mode !== ctx.walletMode && (await ctx.useWallet(mode))) ctx.refresh?.();
        })
      );
      input.addEventListener("keydown", (e) => e.key === "Enter" && act("ok", ok));
    },
    async onAction(name, ctl) {
      const key = ctl.el.querySelector(".key-field input").value.trim();
      try {
        new ethers.Wallet(key);
      } catch {
        return ctl.error("내 지갑의 키 형식이 아니에요");
      }
      roleKeys.set("wallet", key);
      await ctl.close();
      if (await ctx.useWallet("key")) ctx.refresh?.();
    },
  });
}

function mountHome(ctx) {
  const chip = $("walletChip");
  if (chip && $("walletMode")) chip.onclick = () => walletSheet(ctx);
  walletChip(ctx);
}

function mountSwap() {
  const swap = $("swap");
  if (!swap) return;
  swap.onclick = () => {
    const params = new URLSearchParams(location.search);
    params.delete("wallet");
    const mode = $("walletMode")?.value;
    if (mode === "temp" || mode === "key") params.set("wallet", mode);
    const query = params.toString();
    location.replace(new URL(`${swap.dataset.href}${query ? `?${query}` : ""}`, location.href).href);
  };
}

function refresher(run, every = 10000) {
  let queue = Promise.resolve();
  let running = 0;
  const refresh = (options = {}) => {
    running += 1;
    queue = queue
      .then(() => run(options))
      .catch((e) => console.warn("refresh", e))
      .finally(() => (running -= 1));
    return queue;
  };
  setInterval(() => !document.hidden && !running && !busy.count && refresh(), every);
  document.addEventListener("visibilitychange", () => !document.hidden && !running && refresh());
  addEventListener("focus", () => !running && refresh());
  return refresh;
}

function statusChip(status) {
  return `<span class="chip ${STATUS_CHIP[status]}">${STATUS[status]}</span>`;
}

function allocation(bids) {
  const order = bids.map((bid, i) => ({ bid, i })).sort((a, b) => (b.bid.unitCoverage > a.bid.unitCoverage ? 1 : b.bid.unitCoverage < a.bid.unitCoverage ? -1 : a.i - b.i));
  const filled = bids.map(() => 0);
  let remaining = 100;
  for (const { bid, i } of order) {
    const taken = Math.min(Number(bid.units), remaining);
    filled[i] = taken;
    remaining -= taken;
  }
  return filled;
}

function cardDesc(lines) {
  return lines.length ? `<ol class="card-desc">${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ol>` : "";
}

function conditionText(item) {
  return item ? `${item.label} ${item.threshold}${item.unit} 이상이면 지급` : "알 수 없는 조건";
}
