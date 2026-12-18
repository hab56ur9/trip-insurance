# Trip Insurance

> This repository is a demo project built as the final project for a blockchain course. It runs only on local chains and testnets, and it is not a real insurance product.

Trip Insurance is a single-trip travel insurance PoC that pays out automatically when a trip goes wrong. A traveler requests a policy with a cost NFT that proves the booking, and investors split the 100 shares of that policy through an ascending auction. The contract judges and pays from an observation signed by an oracle.

![Trip Insurance at a glance](docs/diagrams/trip-insurance-flow.svg)

## Demo

The demo site holds the slide deck and the demo screens on the Base Sepolia testnet. The site explains how to take part in the demo.

**[hab56ur9.github.io/trip-insurance](https://hab56ur9.github.io/trip-insurance/)**

The design documents are published next to the demo.

- [PRD](https://hab56ur9.github.io/trip-insurance/docs/prd.html): requirements for joining, the auction, judging and settlement
- [Tech doc](https://hab56ur9.github.io/trip-insurance/docs/tech.html): architecture, methods, limits and trade-offs

## Agent Plugin

This repository supports an agent plugin for Claude Code and Codex. The plugin runs the demo and supports development.

Claude Code installs the plugin with two commands.

```text
/plugin marketplace add hab56ur9/trip-insurance
/plugin install trip-insurance@trip-insurance
```

Codex adds the marketplace, and the plugin installs from `/plugins`.

```text
codex plugin marketplace add hab56ur9/trip-insurance
```

## Flow

A policy moves through joining, the auction, judging and settlement.

### Join

The traveler sets a premium, a cost NFT, a coverage condition and a minimum coverage, and requests a policy.

![Join flow](docs/diagrams/flow-join.svg)

### Auction

Investors bid a coverage amount per share, and the highest bids receive the 100 shares first. Each investor pays what they bid, and unallocated deposits return on claim.

![Auction example](docs/diagrams/flow-auction.svg)

### Judging

The contract accepts only the signature of the oracle named in the condition. A met condition pays out, an unmet condition expires the policy, and a missing judgment voids it.

![Judging flow](docs/diagrams/flow-judge.svg)

### Settlement

The premium minus a 2% fee goes to investors in proportion to their shares. Every amount accrues to a per-address balance, and each party withdraws it.

![Settlement flow](docs/diagrams/flow-settle.svg)

## Architecture

One contract handles every policy. The mock issuer and the mock oracle only sign and never decide asset movements. State changes that follow a deadline run on the first call after it.

![Architecture](docs/diagrams/tech-architecture.svg)

## Repository layout

The contracts, the deploy scripts and the off-chain code that calls them live in separate folders.

| Path | Role |
|---|---|
| `src/` | Contracts: `TripInsurance.sol` runs policies, the auction, judging and settlement, and `BookingNFT.sol` is the cost NFT |
| `test/` | Foundry tests for the contracts: one test per requirement, fuzz tests and the documented limits |
| `script/` | Deploy: `Deploy.s.sol`, `local-up.sh` (local chain and services), `deploy-remote.sh` (public testnet) and `export-network.js` (writes `ui/networks/*.json`). `participants/Code.gs` is the Apps Script behind the participant sheet |
| `services/` | Mock issuer, oracle and faucet servers that call the contracts |
| `ui/` | Demo screens (invest, buy, oracle, fund) and the slide deck |
| `e2e/` | Scenarios that deploy to a local chain and run the whole stack |
| `docs/` | PRD, tech doc and diagrams |

## Develop

[Foundry](https://book.getfoundry.sh/) and Node are required. `npm run e2e` looks for `forge` and `anvil` in `~/.foundry/bin`.

```bash
git submodule update --init   # forge-std, needed by forge test
forge test                    # contract tests
npm ci && npm run e2e         # deploy to a local anvil chain (port 18545) and run the end-to-end scenarios
./script/local-up.sh          # local anvil chain, deploy and mock services for the demo screens
```

`local-up.sh` mines a block every second (`BLOCK_TIME`) and approves anvil account #3 as the oracle. `docs/demo-runbook.md` walks through the demo scenarios on those screens.

A deploy approves one oracle, and a policy can name only an approved oracle. `deploy-remote.sh` takes that address from `ORACLE`, then from the `ORACLE_KEY` address, then from the deployer. A public testnet deploy reads its keys from the environment, so use a throwaway key that only holds testnet ETH.

```bash
RPC=https://sepolia.base.org UNSAFE_DEMO_KEY=<throwaway key> npm run deploy:base-sepolia
```

## License

The project is released under the [MIT License](LICENSE).
