const { getAddress, isAddress, parseEther, formatEther, NonceManager, ZeroAddress } = require("ethers");
const { CASES, caseOf, subjectOf, catalog } = require("./cases");
const { createJsonServer, RequestError } = require("./http");

const FAUCET_ETH = process.env.FAUCET_ETH || "0.05";
const START_AFTER = Number(process.env.BOOKING_START_AFTER || 30 * 60);
const DURATION = Number(process.env.BOOKING_DURATION || 60 * 60);
const WAIT_MS = 30_000;
const POLICY_PAGE = 100;

function walletAddress(to) {
  if (typeof to !== "string" || !isAddress(to) || getAddress(to) === ZeroAddress) throw new RequestError("지갑 주소가 아니에요");
  return getAddress(to);
}

function createPlatform({ chain, log = () => {} }) {
  const issuer = new NonceManager(chain.wallets.issuer);
  const faucetWallet = new NonceManager(chain.wallets.faucet);
  const nft = chain.nft(issuer);
  const granted = new Set();

  async function mintAll(owner, items) {
    const start = (await chain.now()) + START_AFTER;
    const end = start + DURATION;
    const sent = [];
    try {
      for (const item of items) sent.push(await nft.mint(owner, subjectOf(item), start, end, parseEther(item.amountEth)));
      const receipts = await Promise.all(sent.map((tx) => tx.wait(1, WAIT_MS)));
      return receipts.map((receipt, i) => {
        const tokenId = receipt.logs.map((l) => nft.interface.parseLog(l)).find((l) => l && l.name === "Transfer").args.tokenId;
        log(`issuer minted booking #${tokenId} (${items[i].key}) → ${owner.slice(0, 8)}`);
        return { tokenId: tokenId.toString(), case: items[i].key, start, end };
      });
    } catch (e) {
      issuer.reset();
      throw e;
    }
  }

  async function book({ to, case: key }) {
    const owner = walletAddress(to);
    const item = caseOf(key);
    if (!item) throw new RequestError("없는 예약 상품이에요");
    const [booked] = await mintAll(owner, [item]);
    return booked;
  }

  async function policiesOf(owner) {
    const insurance = chain.insurance();
    const first = await insurance.snapshot(owner, 1, POLICY_PAGE);
    const count = Number(first.count);
    const starts = Array.from({ length: Math.max(0, Math.ceil(count / POLICY_PAGE) - 1) }, (_, i) => 1 + (i + 1) * POLICY_PAGE);
    const rest = await Promise.all(starts.map((fromId) => insurance.snapshot(owner, fromId, POLICY_PAGE)));
    return { now: Number(first.time), policies: [first, ...rest].flatMap((page) => page.views.map((view) => view.policy)) };
  }

  async function importBookings({ to }) {
    const owner = walletAddress(to);
    const [[tokenIds, bookings], { now, policies }] = await Promise.all([chain.nft().bookingsOf(owner), policiesOf(owner)]);
    const insured = new Set(policies.filter((p) => p.insured === owner).map((p) => p.tokenId));
    const open = new Set(
      bookings.filter((booking, i) => !insured.has(tokenIds[i]) && Number(booking.start) - now > chain.minGap + 60).map((booking) => booking.subject)
    );
    const missing = CASES.filter((item) => !open.has(subjectOf(item)));
    const added = missing.length ? await mintAll(owner, missing) : [];
    return { added: added.length, bookings: added };
  }

  async function faucet({ to }) {
    const address = walletAddress(to);
    if (granted.has(address)) throw new RequestError("이미 받은 지갑이에요", 409);
    granted.add(address);
    try {
      const value = parseEther(FAUCET_ETH);
      const tx = await faucetWallet.sendTransaction({ to: address, value });
      await tx.wait(1, WAIT_MS);
      log(`faucet ${formatEther(value)} ETH → ${address.slice(0, 8)}`);
      return { hash: tx.hash, amount: value.toString() };
    } catch (e) {
      granted.delete(address);
      faucetWallet.reset();
      throw e;
    }
  }

  const routes = {
    "GET /cases": catalog,
    "GET /config": () => ({ ...chain.addresses, chainId: chain.chainId, local: chain.local, rpc: chain.publicRpc, oracle: chain.wallets.oracle.address, participants: process.env.PARTICIPANTS_URL || "" }),
    "POST /bookings": book,
    "POST /bookings/import": importBookings,
    "POST /faucet": faucet,
  };

  return { book, importBookings, faucet, cases: catalog, serve: (port, host = "127.0.0.1") => createJsonServer(routes, log).listen(port, host) };
}

module.exports = { createPlatform, subjectOf };
