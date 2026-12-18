// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {BookingNFT} from "../src/BookingNFT.sol";
import {Comparison, Condition, Policy, Status, TripInsurance} from "../src/TripInsurance.sol";

contract TripInsuranceFuzzTest is Test {
    BookingNFT nft;
    TripInsurance insurance;

    address issuer = makeAddr("issuer");
    address treasury = makeAddr("treasury");
    address buyer = makeAddr("buyer");
    uint256 oracleKey = 0xA11CE;
    address oracle;

    bytes32 constant KIND = keccak256("rail.suspended");
    bytes32 constant SUBJECT = keccak256("KTX-101");
    uint64 constant MIN_GAP = 1 hours;
    uint64 constant JUDGE_PERIOD = 3 days;
    uint256 constant BIDDERS = 5;

    uint64 start;
    uint64 end;
    uint64 biddingEnd;

    function setUp() public {
        vm.warp(1_800_000_000);
        oracle = vm.addr(oracleKey);
        nft = new BookingNFT(issuer);
        insurance = new TripInsurance(nft, treasury, MIN_GAP, JUDGE_PERIOD);
        insurance.setOracle(oracle, true);
        start = uint64(block.timestamp + 2 days);
        end = start + 3 hours;
        biddingEnd = uint64(block.timestamp + 1 days);
    }

    function bidder(uint256 i) internal pure returns (address) {
        return address(uint160(0x1000 + (i % BIDDERS)));
    }

    function signed(uint256 policyId, int256 value) internal view returns (bytes memory) {
        bytes32 digest = insurance.observationHash(policyId, value);
        bytes32 message = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(oracleKey, message);
        return abi.encodePacked(r, s, v);
    }

    function drain(address who) internal {
        if (insurance.credits(who) == 0) return;
        vm.prank(who);
        insurance.withdraw();
    }

    /// forge-config: default.fuzz.runs = 1000
    function testFuzz_FundsAreConserved(uint256 seed, uint256 premium, uint8 bidCount, uint8 verdict) public {
        premium = bound(premium, 1, 5 ether);
        bidCount = uint8(bound(bidCount, 0, 40));
        verdict = uint8(bound(verdict, 0, 2));
        uint256 minCoverage = bound(uint256(keccak256(abi.encode(seed, "min"))), 1, 20 ether);

        vm.prank(issuer);
        uint256 tokenId = nft.mint(buyer, SUBJECT, start, end, 2 ether);
        vm.deal(buyer, premium);
        vm.prank(buyer);
        uint256 policyId = insurance.requestPolicy{value: premium}(
            tokenId,
            Condition({oracle: oracle, kind: KIND, comparison: Comparison.AtLeast, threshold: 1}),
            minCoverage,
            biddingEnd
        );

        uint256 totalIn = premium;
        uint256 floor = (minCoverage + 99) / 100;
        for (uint256 i; i < bidCount; ++i) {
            uint16 units = uint16(bound(uint256(keccak256(abi.encode(seed, i, "units"))), 1, 100));
            uint256 unitCoverage = floor + bound(uint256(keccak256(abi.encode(seed, i, "price"))), 0, 3 ether);
            uint256 deposit = uint256(units) * unitCoverage;
            vm.deal(bidder(i), bidder(i).balance + deposit);
            vm.prank(bidder(i));
            insurance.placeBid{value: deposit}(policyId, units, unitCoverage);
            totalIn += deposit;
        }
        assertEq(address(insurance).balance, totalIn);

        vm.warp(biddingEnd);
        if (verdict == 2) {
            vm.warp(end + JUDGE_PERIOD);
        } else if (bidCount > 0) {
            vm.warp(end);
            insurance.settle(
                policyId,
                verdict == 0 ? int256(1) : int256(0),
                signed(policyId, verdict == 0 ? int256(1) : int256(0))
            );
        }

        for (uint256 i; i < BIDDERS; ++i) {
            vm.prank(bidder(i));
            try insurance.claim(policyId) {} catch {}
        }
        if (bidCount == 0) insurance.bind(policyId);

        Status status = insurance.statusOf(policyId);
        assertTrue(status != Status.Auction && status != Status.None);

        uint256 totalOut;
        address[] memory holders = new address[](BIDDERS + 2);
        for (uint256 i; i < BIDDERS; ++i) {
            holders[i] = bidder(i);
        }
        holders[BIDDERS] = buyer;
        holders[BIDDERS + 1] = treasury;
        for (uint256 i; i < holders.length; ++i) {
            totalOut += insurance.credits(holders[i]);
        }
        assertEq(totalOut, address(insurance).balance, "credits must equal the contract balance");
        assertEq(totalOut, totalIn, "every wei that came in is owed to someone");

        for (uint256 i; i < holders.length; ++i) {
            drain(holders[i]);
        }
        assertEq(address(insurance).balance, 0, "nothing is stranded in the contract");
    }
}
