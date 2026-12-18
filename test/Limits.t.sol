// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {BookingNFT} from "../src/BookingNFT.sol";
import {Comparison, Condition, Policy, Status, TripInsurance} from "../src/TripInsurance.sol";

contract LimitsTest is Test {
    BookingNFT nft;
    TripInsurance insurance;

    address issuer = makeAddr("issuer");
    address treasury = makeAddr("treasury");
    address buyer = makeAddr("buyer");
    address alice = makeAddr("alice");
    uint256 oracleKey = 0xA11CE;
    address oracle;

    bytes32 constant KIND = keccak256("rail.suspended");
    bytes32 constant SUBJECT = keccak256("KTX-101");
    uint64 constant MIN_GAP = 1 hours;
    uint64 constant JUDGE_PERIOD = 3 days;
    uint256 constant PREMIUM = 1 ether;
    uint256 constant MIN_COVERAGE = 10 ether;

    uint64 start;
    uint64 end;
    uint64 biddingEnd;
    uint256 tokenId;

    function setUp() public {
        vm.warp(1_800_000_000);
        oracle = vm.addr(oracleKey);
        nft = new BookingNFT(issuer);
        insurance = new TripInsurance(nft, treasury, MIN_GAP, JUDGE_PERIOD);
        insurance.setOracle(oracle, true);
        start = uint64(block.timestamp + 2 days);
        end = start + 3 hours;
        biddingEnd = uint64(block.timestamp + 1 days);
        vm.prank(issuer);
        tokenId = nft.mint(buyer, SUBJECT, start, end, 2 ether);
        vm.deal(buyer, 100 ether);
        vm.deal(alice, 1000 ether);
    }

    function conditionWith(address who) internal pure returns (Condition memory) {
        return Condition({oracle: who, kind: KIND, comparison: Comparison.AtLeast, threshold: 1});
    }

    function request(uint256 minCoverage) internal returns (uint256) {
        vm.prank(buyer);
        return insurance.requestPolicy{value: PREMIUM}(tokenId, conditionWith(oracle), minCoverage, biddingEnd);
    }

    function signed(uint256 policyId, int256 value) internal view returns (bytes memory) {
        bytes32 digest = insurance.observationHash(policyId, value);
        bytes32 message = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(oracleKey, message);
        return abi.encodePacked(r, s, v);
    }

    function test_L1_FloorBidsFillEverySlotAndWinTheWholePolicy() public {
        uint256 policyId = request(MIN_COVERAGE);
        address attacker = makeAddr("attacker");
        uint256 floor = MIN_COVERAGE / 100;
        vm.deal(attacker, floor * insurance.MAX_BIDS());
        for (uint256 i; i < insurance.MAX_BIDS(); ++i) {
            vm.prank(attacker);
            insurance.placeBid{value: floor}(policyId, 1, floor);
        }
        assertEq(address(insurance).balance, PREMIUM + 2 * MIN_COVERAGE);

        uint256 better = 5 * floor;
        vm.prank(alice);
        vm.expectRevert(TripInsurance.TooManyBids.selector);
        insurance.placeBid{value: 10 * better}(policyId, 10, better);

        vm.warp(biddingEnd);
        insurance.bind(policyId);
        (uint256 units,) = insurance.holdingOf(policyId, attacker);
        assertEq(units, 100);
        assertEq(insurance.policyOf(policyId).coverage, MIN_COVERAGE);
    }

    function test_L2_CoverageHasNoCapAgainstTheBookingAmount() public {
        uint256 policyId = request(50 ether);
        vm.prank(alice);
        insurance.placeBid{value: 50 ether}(policyId, 100, 0.5 ether);
        vm.warp(biddingEnd);
        insurance.bind(policyId);
        insurance.settle(policyId, 1, signed(policyId, 1));
        assertEq(nft.bookingOf(tokenId).amount, 2 ether);
        assertEq(insurance.credits(buyer), 50 ether);
    }

    function test_L2_SameBookingCanBeInsuredTwice() public {
        uint256 first = request(MIN_COVERAGE);
        uint256 second = request(MIN_COVERAGE);
        assertEq(insurance.policyOf(first).tokenId, insurance.policyOf(second).tokenId);
    }

    function test_L3_JudgedBeforeTheTripStarts() public {
        uint256 policyId = request(MIN_COVERAGE);
        vm.prank(alice);
        insurance.placeBid{value: 20 ether}(policyId, 100, 0.2 ether);
        vm.warp(biddingEnd);
        insurance.bind(policyId);
        assertLt(block.timestamp, start);
        insurance.settle(policyId, 0, signed(policyId, 0));
        assertEq(uint8(insurance.policyOf(policyId).status), uint8(Status.Expired));
    }

    function test_L4_OneUnitSoldBindsAtOnePercentOfMinimumCoverage() public {
        uint256 policyId = request(MIN_COVERAGE);
        vm.prank(alice);
        insurance.placeBid{value: MIN_COVERAGE / 100}(policyId, 1, MIN_COVERAGE / 100);
        vm.warp(biddingEnd);
        insurance.bind(policyId);
        Policy memory policy = insurance.policyOf(policyId);
        assertEq(uint8(policy.status), uint8(Status.Bound));
        assertEq(policy.coverage, MIN_COVERAGE / 100);
        assertEq(policy.usedPremium, PREMIUM / 100);
    }

    function test_L5_PayoutGoesToTheRequesterAfterTheBookingMoves() public {
        uint256 policyId = request(MIN_COVERAGE);
        vm.prank(alice);
        insurance.placeBid{value: 20 ether}(policyId, 100, 0.2 ether);
        vm.prank(buyer);
        nft.transferFrom(buyer, alice, tokenId);
        vm.warp(biddingEnd);
        insurance.bind(policyId);
        insurance.settle(policyId, 1, signed(policyId, 1));
        assertEq(nft.ownerOf(tokenId), alice);
        assertEq(insurance.credits(buyer), 20 ether);
        assertEq(insurance.credits(alice), 0);
    }

    function test_X1_RequesterCannotNameOwnKeyAsOracle() public {
        address buyerOracle = vm.addr(0xB0B0);
        vm.prank(buyer);
        vm.expectRevert(TripInsurance.OracleNotApproved.selector);
        insurance.requestPolicy{value: PREMIUM}(tokenId, conditionWith(buyerOracle), MIN_COVERAGE, biddingEnd);
        assertEq(insurance.policyCount(), 0);
    }
}
