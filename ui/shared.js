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
const STATUS_CHIP = ["gray", "info", "info", "gray", "bad", "good", "warn"];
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
const weiToKrwCeil = (wei) => Math.ceil(Number(ethers.formatEther(wei)) * ETH_KRW);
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
  el.textContent = message;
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
  const text = e?.shortMessage || e?.message || String(e);
  if (LIMITED.test(`${text} ${e?.info?.error?.message || ""}`) || /missing revert data/.test(text)) return "체인 연결이 잠시 바빠요. 다시 시도해 주세요";
  const named = Object.keys(ERRORS).find((k) => text.includes(k));
  return named ? ERRORS[named] : text;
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

function askKey(label) {
  return new Promise((resolve) => {
    const bg = Object.assign(document.createElement("div"), { className: "sheet-bg on" });
    const sheet = Object.assign(document.createElement("div"), { className: "sheet on" });
    sheet.innerHTML = `<h3>${esc(label)} 서명 키</h3>
      <div class="meta">이 탭에서만 쓰고, 탭을 닫으면 지워져요.</div>
      <div class="field"><input type="password" autocomplete="off" spellcheck="false" placeholder="0x…" aria-label="${esc(label)} 서명 키"></div>
      <div class="row" style="gap: 8px;"><button class="btn ghost" data-act="cancel">취소</button><button class="btn" data-act="ok">확인</button></div>`;
    const input = sheet.querySelector("input");
    const close = (value) => {
      bg.remove();
      sheet.remove();
      resolve(value);
    };
    sheet.querySelector('[data-act="ok"]').onclick = () => close(input.value.trim());
    sheet.querySelector('[data-act="cancel"]').onclick = () => close("");
    bg.onclick = () => close("");
    input.onkeydown = (e) => e.key === "Enter" && close(input.value.trim());
    document.body.append(bg, sheet);
    input.focus();
  });
}

async function roleKey(role, label) {
  const known = injectedKey(role) || roleKeys.get(role);
  if (known) return known;
  const key = await askKey(label);
  if (!key) throw new Error(`${label} 키를 넣지 않았어요`);
  try {
    new ethers.Wallet(key);
  } catch {
    throw new Error(`${label}의 키 형식이 아니에요`);
  }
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
      const open = new Set(owned.filter((b) => !insured.has(b.tokenId) && Number(b.booking.start) - now > BOOKING_START_AFTER / 2).map((b) => b.booking.subject));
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

  ctx.connect = async () => {
    const key = select.value === "temp" ? tempKey() : select.value === "key" ? await roleKey("wallet", "내 지갑") : TEST_KEYS[select.value];
    ctx.wallet = new ethers.Wallet(key, provider);
    ctx.address = ctx.wallet.address;
    ctx.write = new ethers.Contract(config.insurance, INSURANCE_ABI, ctx.wallet);
    $("dot").className = "dot on";
  };
  if (select) {
    if (!config.local) [...select.options].filter((o) => o.value !== "temp" && o.value !== "key").forEach((o) => o.remove());
    const offered = (value) => [...select.options].some((o) => o.value === value);
    const use = async () => {
      if (select.value !== "key") store("trip.wallet", select.value);
      try {
        await ctx.connect();
      } catch (e) {
        toast(e.message, true);
        select.value = "temp";
        await ctx.connect();
      }
    };
    select.value = [QUERY.get("wallet"), stored("trip.wallet"), "temp"].find(offered) || select.value;
    if (QUERY.get("wallet")) await use();
    else await ctx.connect();
    select.addEventListener("change", async () => {
      await use();
      ctx.refresh?.();
    });
  }

  ctx.caseOf = (subject) => cases.find((c) => c.subjectId === subject);
  ctx.now = async () => Number((await provider.getBlock("latest")).timestamp);

  ctx.send = async (label, run) => {
    try {
      const tx = await run();
      toast(`${label} 보내는 중…`);
      await tx.wait();
      toast(`${label} 완료`);
      return true;
    } catch (e) {
      toast(reason(e, ctx.read.interface), true);
      return false;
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

const LOCK_ICON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

function missionStep(state, n, label, right = "") {
  const dot = state === "done" ? "✓" : state === "fail" ? "✕" : state === "lock" ? LOCK_ICON : n;
  return `<div class="ms ${state}"><span class="ms-dot">${dot}</span><span class="ms-l">${label}</span><span class="ms-r">${right}</span></div>`;
}

const carouselAt = {};

function carousel(id, slides) {
  if (slides.length <= 1) return slides.join("");
  const at = Math.min(carouselAt[id] || 0, slides.length - 1);
  const dots = slides.map((_, i) => `<button type="button" class="${i === at ? "on" : ""}" aria-label="${i + 1}번째"></button>`).join("");
  return `<div class="car" data-car="${id}"><div class="car-stack${slides.length > 2 ? " deep" : ""}"><div class="car-track">${slides.map((s, i) => `<div class="car-slide${i === at ? " on" : ""}">${s}</div>`).join("")}</div></div><div class="car-dots">${dots}</div></div>`;
}

function bindCarousels() {
  document.querySelectorAll("[data-car]").forEach((el) => {
    const id = el.dataset.car;
    const track = el.querySelector(".car-track");
    const dots = [...el.querySelectorAll(".car-dots button")];
    const slides = [...el.querySelectorAll(".car-slide")];
    const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
    const show = (i) => {
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
      slides.forEach((s, k) => s.classList.toggle("on", k === i));
    };
    track.scrollLeft = Math.min(carouselAt[id] || 0, dots.length - 1) * step();
    track.onscroll = () => {
      const i = Math.min(dots.length - 1, Math.round(track.scrollLeft / step()));
      if (i === carouselAt[id]) return;
      carouselAt[id] = i;
      show(i);
    };
    dots.forEach((d, i) => (d.onclick = () => track.scrollTo({ left: i * step(), behavior: "smooth" })));
  });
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

function conditionText(item) {
  return item ? `${item.label} ${item.threshold}${item.unit} 이상이면 지급` : "알 수 없는 조건";
}

function createViews(titles) {
  const show = (name, push = true) => {
    document.querySelectorAll("[data-view]").forEach((el) => (el.hidden = el.dataset.view !== name));
    $("back").hidden = name === "home";
    $("heading").textContent = titles[name];
    if (push) history.pushState({ view: name }, "", `#${name}`);
    window.scrollTo(0, 0);
  };
  $("back").onclick = () => history.back();
  $("nav").search = location.search;
  window.onpopstate = (e) => show(e.state?.view || "home", false);
  history.replaceState({ view: "home" }, "", location.pathname + location.search);
  return show;
}
