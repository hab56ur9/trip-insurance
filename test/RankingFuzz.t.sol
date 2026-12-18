// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {BookingNFT} from "../src/BookingNFT.sol";
import {Bid, Comparison, Condition, Policy, TripInsurance} from "../src/TripInsurance.sol";

contract RankingFuzzTest is Test {
    BookingNFT nft;
    TripInsurance insurance;
    address buyer = makeAddr("buyer");
    address issuer = makeAddr("issuer");
    address oracle = makeAddr("oracle");

    function setUp() public {
        vm.warp(1_800_000_000);
        nft = new BookingNFT(issuer);
        insurance = new TripInsurance(nft, makeAddr("treasury"), 1 hours, 3 days);
        insurance.setOracle(oracle, true);
    }

    function insertionOrder(uint256[] memory prices) internal pure returns (uint256[] memory order) {
        uint256 n = prices.length;
        order = new uint256[](n);
        uint256[] memory sorted = new uint256[](n);
        for (uint256 i; i < n; ++i) {
            uint256 price = prices[i];
            uint256 j = i;
            while (j > 0 && sorted[j - 1] < price) {
                order[j] = order[j - 1];
                sorted[j] = sorted[j - 1];
                --j;
            }
            order[j] = i;
            sorted[j] = price;
        }
    }

    function requestPolicy() internal returns (uint256) {
        uint64 start = uint64(block.timestamp + 2 days);
        vm.prank(issuer);
        uint256 tokenId = nft.mint(buyer, keccak256("s"), start, start + 1 hours, 1 ether);
        vm.deal(buyer, 1 ether);
        vm.prank(buyer);
        return insurance.requestPolicy{value: 1 ether}(
            tokenId,
            Condition({oracle: oracle, kind: keccak256("k"), comparison: Comparison.AtLeast, threshold: 1}),
            100,
            uint64(block.timestamp + 1 days)
        );
    }

    /// forge-config: default.fuzz.runs = 500
    function testFuzz_A5_AllocationMatchesInsertionSort(uint256 seed, uint8 count, uint8 spread) public {
        uint256 n = bound(count, 1, insurance.MAX_BIDS());
        uint256 width = bound(spread, 0, 8);
        uint256 policyId = requestPolicy();
        uint256[] memory units = new uint256[](n);
        uint256[] memory prices = new uint256[](n);
        for (uint256 i; i < n; ++i) {
            units[i] = bound(uint256(keccak256(abi.encode(seed, i, "units"))), 1, 40);
            prices[i] = 1 + bound(uint256(keccak256(abi.encode(seed, i, "price"))), 0, width);
            address who = address(uint160(0x5000 + i));
            vm.deal(who, units[i] * prices[i]);
            vm.prank(who);
            insurance.placeBid{value: units[i] * prices[i]}(policyId, uint16(units[i]), prices[i]);
        }
        vm.warp(block.timestamp + 1 days);
        insurance.bind(policyId);

        uint256[] memory order = insertionOrder(prices);
        uint256[] memory expected = new uint256[](n);
        uint256 remaining = 100;
        uint256 coverage;
        for (uint256 k; k < n && remaining > 0; ++k) {
            uint256 taken = units[order[k]] < remaining ? units[order[k]] : remaining;
            expected[order[k]] = taken;
            remaining -= taken;
            coverage += taken * prices[order[k]];
        }
        Bid[] memory list = insurance.bidsOf(policyId);
        for (uint256 i; i < n; ++i) {
            assertEq(list[i].filled, expected[i]);
        }
        Policy memory policy = insurance.policyOf(policyId);
        assertEq(policy.soldUnits, 100 - remaining);
        assertEq(policy.coverage, coverage);
    }
}
