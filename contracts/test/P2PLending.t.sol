// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {P2PLending} from "../src/P2PLending.sol";
import {TestToken} from "../src/TestToken.sol";

/// @dev Token that calls back into the lending contract while it is sending tokens out.
contract ReentrantToken is TestToken {
    P2PLending private immutable _lending;
    uint256 private _targetLoanId;
    bool private _armed;

    constructor(P2PLending lending_) TestToken("Evil", "EVIL", 18) {
        _lending = lending_;
    }

    function arm(uint256 loanId) external {
        _targetLoanId = loanId;
        _armed = true;
    }

    function transfer(address to, uint256 amount) public override returns (bool) {
        if (_armed) {
            _armed = false;
            _lending.cancelLoanOffer(_targetLoanId);
        }
        return super.transfer(to, amount);
    }
}

contract P2PLendingTest is Test {
    P2PLending private lending;
    TestToken private usdc;
    TestToken private weth;

    address private lender = makeAddr("lender");
    address private borrower = makeAddr("borrower");
    address private stranger = makeAddr("stranger");

    uint256 private constant PRINCIPAL = 1_000e6;
    uint256 private constant COLLATERAL = 1e18;
    uint16 private constant RATE_BPS = 1_000;
    uint64 private constant DURATION = 30 days;
    uint256 private constant REPAYMENT = 1_008_219_178;

    function setUp() public {
        lending = new P2PLending();
        usdc = new TestToken("Test USDC", "tUSDC", 6);
        weth = new TestToken("Test WETH", "tWETH", 18);

        usdc.mint(lender, 10 * PRINCIPAL);
        usdc.mint(borrower, PRINCIPAL);
        weth.mint(borrower, 10 * COLLATERAL);

        vm.startPrank(lender);
        usdc.approve(address(lending), type(uint256).max);
        vm.stopPrank();

        vm.startPrank(borrower);
        usdc.approve(address(lending), type(uint256).max);
        weth.approve(address(lending), type(uint256).max);
        vm.stopPrank();
    }

    function _createOffer(address allowedBorrower) private returns (uint256) {
        vm.prank(lender);
        return lending.createLoanOffer(
            address(usdc), PRINCIPAL, address(weth), COLLATERAL, RATE_BPS, DURATION, allowedBorrower
        );
    }

    function _createActiveLoan() private returns (uint256 loanId) {
        loanId = _createOffer(address(0));
        vm.prank(borrower);
        lending.acceptLoan(loanId);
    }

    function _expectWrongStatus(P2PLending.LoanStatus expected, P2PLending.LoanStatus actual) private {
        vm.expectRevert(abi.encodeWithSelector(P2PLending.WrongStatus.selector, expected, actual));
    }

    // createLoanOffer

    function test_CreateLoanOffer_LocksPrincipalAndStoresLoan() public {
        uint256 loanId = _createOffer(address(0));

        assertEq(loanId, 0);
        assertEq(lending.nextLoanId(), 1);
        assertEq(usdc.balanceOf(address(lending)), PRINCIPAL);
        assertEq(usdc.balanceOf(lender), 9 * PRINCIPAL);

        P2PLending.Loan memory loan = lending.getLoan(loanId);
        assertEq(loan.lender, lender);
        assertEq(loan.borrower, address(0));
        assertEq(loan.loanToken, address(usdc));
        assertEq(loan.principal, PRINCIPAL);
        assertEq(loan.collateralToken, address(weth));
        assertEq(loan.collateralAmount, COLLATERAL);
        assertEq(loan.rateBps, RATE_BPS);
        assertEq(loan.duration, DURATION);
        assertEq(loan.deadline, 0);
        assertEq(uint8(loan.status), uint8(P2PLending.LoanStatus.Open));
    }

    function test_CreateLoanOffer_EmitsEvent() public {
        vm.expectEmit(address(lending));
        emit P2PLending.LoanOfferCreated(
            0, lender, borrower, address(usdc), PRINCIPAL, address(weth), COLLATERAL, RATE_BPS, DURATION
        );
        _createOffer(borrower);
    }

    function test_CreateLoanOffer_AssignsSequentialIds() public {
        assertEq(_createOffer(address(0)), 0);
        assertEq(_createOffer(address(0)), 1);
        assertEq(lending.nextLoanId(), 2);
    }

    function test_RevertWhen_CreateWithZeroTokenAddress() public {
        vm.startPrank(lender);
        vm.expectRevert(P2PLending.ZeroAddress.selector);
        lending.createLoanOffer(address(0), PRINCIPAL, address(weth), COLLATERAL, RATE_BPS, DURATION, address(0));
        vm.expectRevert(P2PLending.ZeroAddress.selector);
        lending.createLoanOffer(address(usdc), PRINCIPAL, address(0), COLLATERAL, RATE_BPS, DURATION, address(0));
        vm.stopPrank();
    }

    function test_RevertWhen_CreateWithZeroAmount() public {
        vm.startPrank(lender);
        vm.expectRevert(P2PLending.ZeroAmount.selector);
        lending.createLoanOffer(address(usdc), 0, address(weth), COLLATERAL, RATE_BPS, DURATION, address(0));
        vm.expectRevert(P2PLending.ZeroAmount.selector);
        lending.createLoanOffer(address(usdc), PRINCIPAL, address(weth), 0, RATE_BPS, DURATION, address(0));
        vm.stopPrank();
    }

    function test_RevertWhen_CreateWithZeroDuration() public {
        vm.prank(lender);
        vm.expectRevert(P2PLending.ZeroDuration.selector);
        lending.createLoanOffer(address(usdc), PRINCIPAL, address(weth), COLLATERAL, RATE_BPS, 0, address(0));
    }

    function test_RevertWhen_CreateOfferForSelf() public {
        vm.prank(lender);
        vm.expectRevert(P2PLending.InvalidBorrower.selector);
        lending.createLoanOffer(address(usdc), PRINCIPAL, address(weth), COLLATERAL, RATE_BPS, DURATION, lender);
    }

    function test_RevertWhen_CreateWithoutApproval_NothingIsStored() public {
        usdc.mint(stranger, PRINCIPAL);

        vm.prank(stranger);
        vm.expectRevert(
            abi.encodeWithSelector(
                IERC20Errors.ERC20InsufficientAllowance.selector, address(lending), 0, PRINCIPAL
            )
        );
        lending.createLoanOffer(address(usdc), PRINCIPAL, address(weth), COLLATERAL, RATE_BPS, DURATION, address(0));

        assertEq(lending.nextLoanId(), 0);
        assertEq(uint8(lending.getLoan(0).status), uint8(P2PLending.LoanStatus.None));
    }

    // acceptLoan

    function test_AcceptLoan_LocksCollateralAndPaysOutPrincipal() public {
        uint256 loanId = _createOffer(address(0));

        vm.expectEmit(address(lending));
        emit P2PLending.LoanAccepted(loanId, lender, borrower, uint64(block.timestamp) + DURATION);
        vm.prank(borrower);
        lending.acceptLoan(loanId);

        assertEq(usdc.balanceOf(borrower), 2 * PRINCIPAL);
        assertEq(usdc.balanceOf(address(lending)), 0);
        assertEq(weth.balanceOf(address(lending)), COLLATERAL);

        P2PLending.Loan memory loan = lending.getLoan(loanId);
        assertEq(loan.borrower, borrower);
        assertEq(loan.deadline, block.timestamp + DURATION);
        assertEq(uint8(loan.status), uint8(P2PLending.LoanStatus.Active));
    }

    function test_RevertWhen_LenderAcceptsOwnOffer() public {
        uint256 loanId = _createOffer(address(0));
        vm.prank(lender);
        vm.expectRevert(P2PLending.InvalidBorrower.selector);
        lending.acceptLoan(loanId);
    }

    function test_RevertWhen_AcceptNonexistentLoan() public {
        _expectWrongStatus(P2PLending.LoanStatus.Open, P2PLending.LoanStatus.None);
        vm.prank(borrower);
        lending.acceptLoan(42);
    }

    function test_RevertWhen_AcceptActiveLoan() public {
        uint256 loanId = _createActiveLoan();
        _expectWrongStatus(P2PLending.LoanStatus.Open, P2PLending.LoanStatus.Active);
        vm.prank(stranger);
        lending.acceptLoan(loanId);
    }

    function test_TargetedOffer_AcceptedByTarget() public {
        uint256 loanId = _createOffer(borrower);
        vm.prank(borrower);
        lending.acceptLoan(loanId);
        assertEq(uint8(lending.getLoan(loanId).status), uint8(P2PLending.LoanStatus.Active));
    }

    function test_RevertWhen_TargetedOfferAcceptedByOther() public {
        uint256 loanId = _createOffer(borrower);
        weth.mint(stranger, COLLATERAL);
        vm.prank(stranger);
        vm.expectRevert(P2PLending.NotBorrower.selector);
        lending.acceptLoan(loanId);
    }

    // repay

    function test_Repay_PaysLenderAndReturnsCollateral() public {
        uint256 loanId = _createActiveLoan();
        assertEq(lending.repaymentAmount(loanId), REPAYMENT);

        vm.expectEmit(address(lending));
        emit P2PLending.LoanRepaid(loanId, lender, borrower, REPAYMENT);
        vm.prank(borrower);
        lending.repay(loanId);

        assertEq(usdc.balanceOf(lender), 9 * PRINCIPAL + REPAYMENT);
        assertEq(usdc.balanceOf(borrower), 2 * PRINCIPAL - REPAYMENT);
        assertEq(weth.balanceOf(borrower), 10 * COLLATERAL);
        assertEq(weth.balanceOf(address(lending)), 0);
        assertEq(uint8(lending.getLoan(loanId).status), uint8(P2PLending.LoanStatus.Repaid));
    }

    function test_Repay_OneSecondBeforeDeadline() public {
        uint256 loanId = _createActiveLoan();
        vm.warp(lending.getLoan(loanId).deadline - 1);
        vm.prank(borrower);
        lending.repay(loanId);
        assertEq(uint8(lending.getLoan(loanId).status), uint8(P2PLending.LoanStatus.Repaid));
    }

    function test_RevertWhen_RepayAtDeadline() public {
        uint256 loanId = _createActiveLoan();
        vm.warp(lending.getLoan(loanId).deadline);
        vm.prank(borrower);
        vm.expectRevert(P2PLending.LoanExpired.selector);
        lending.repay(loanId);
    }

    function test_RevertWhen_StrangerRepays() public {
        uint256 loanId = _createActiveLoan();
        vm.prank(stranger);
        vm.expectRevert(P2PLending.NotBorrower.selector);
        lending.repay(loanId);
    }

    function test_RevertWhen_RepayOpenOffer() public {
        uint256 loanId = _createOffer(address(0));
        _expectWrongStatus(P2PLending.LoanStatus.Active, P2PLending.LoanStatus.Open);
        vm.prank(borrower);
        lending.repay(loanId);
    }

    // claimCollateralOnDefault

    function test_ClaimCollateral_AtDeadline() public {
        uint256 loanId = _createActiveLoan();
        vm.warp(lending.getLoan(loanId).deadline);

        vm.expectEmit(address(lending));
        emit P2PLending.CollateralClaimed(loanId, lender, borrower, COLLATERAL);
        vm.prank(lender);
        lending.claimCollateralOnDefault(loanId);

        assertEq(weth.balanceOf(lender), COLLATERAL);
        assertEq(weth.balanceOf(address(lending)), 0);
        assertEq(uint8(lending.getLoan(loanId).status), uint8(P2PLending.LoanStatus.Defaulted));
    }

    function test_RevertWhen_ClaimBeforeDeadline() public {
        uint256 loanId = _createActiveLoan();
        vm.warp(lending.getLoan(loanId).deadline - 1);
        vm.prank(lender);
        vm.expectRevert(P2PLending.LoanNotExpired.selector);
        lending.claimCollateralOnDefault(loanId);
    }

    function test_RevertWhen_StrangerClaims() public {
        uint256 loanId = _createActiveLoan();
        vm.warp(lending.getLoan(loanId).deadline);
        vm.prank(stranger);
        vm.expectRevert(P2PLending.NotLender.selector);
        lending.claimCollateralOnDefault(loanId);
    }

    function test_RevertWhen_ClaimRepaidLoan() public {
        uint256 loanId = _createActiveLoan();
        vm.prank(borrower);
        lending.repay(loanId);
        vm.warp(block.timestamp + DURATION);

        _expectWrongStatus(P2PLending.LoanStatus.Active, P2PLending.LoanStatus.Repaid);
        vm.prank(lender);
        lending.claimCollateralOnDefault(loanId);
    }

    // cancelLoanOffer

    function test_Cancel_ReturnsPrincipal() public {
        uint256 loanId = _createOffer(address(0));

        vm.expectEmit(address(lending));
        emit P2PLending.LoanOfferCancelled(loanId, lender);
        vm.prank(lender);
        lending.cancelLoanOffer(loanId);

        assertEq(usdc.balanceOf(lender), 10 * PRINCIPAL);
        assertEq(usdc.balanceOf(address(lending)), 0);
        assertEq(uint8(lending.getLoan(loanId).status), uint8(P2PLending.LoanStatus.Cancelled));
    }

    function test_RevertWhen_StrangerCancels() public {
        uint256 loanId = _createOffer(address(0));
        vm.prank(stranger);
        vm.expectRevert(P2PLending.NotLender.selector);
        lending.cancelLoanOffer(loanId);
    }

    function test_RevertWhen_CancelActiveLoan() public {
        uint256 loanId = _createActiveLoan();
        _expectWrongStatus(P2PLending.LoanStatus.Open, P2PLending.LoanStatus.Active);
        vm.prank(lender);
        lending.cancelLoanOffer(loanId);
    }

    function test_RevertWhen_CancelledOfferAccepted() public {
        uint256 loanId = _createOffer(address(0));
        vm.prank(lender);
        lending.cancelLoanOffer(loanId);

        _expectWrongStatus(P2PLending.LoanStatus.Open, P2PLending.LoanStatus.Cancelled);
        vm.prank(borrower);
        lending.acceptLoan(loanId);
    }

    // interest

    function test_CalculateRepayment_KnownValues() public view {
        assertEq(lending.calculateRepayment(1_000e6, 1_000, 365 days), 1_100e6);
        assertEq(lending.calculateRepayment(1_000e6, 1_000, 30 days), REPAYMENT);
        assertEq(lending.calculateRepayment(1_000e6, 0, 30 days), 1_000e6);
    }

    function testFuzz_CalculateRepayment_NeverBelowPrincipalAndGrowsWithTime(
        uint128 principal,
        uint16 rateBps,
        uint64 duration
    ) public view {
        duration = uint64(bound(duration, 1, 10 * 365 days));
        uint256 shorter = lending.calculateRepayment(principal, rateBps, duration - 1);
        uint256 longer = lending.calculateRepayment(principal, rateBps, duration);
        assertGe(shorter, principal);
        assertGe(longer, shorter);
    }

    function testFuzz_FullCycle_ContractKeepsNothing(uint128 principal, uint128 collateral, uint16 rateBps, uint64 duration)
        public
    {
        principal = uint128(bound(principal, 1, 1e30));
        collateral = uint128(bound(collateral, 1, 1e30));
        duration = uint64(bound(duration, 1, 10 * 365 days));
        uint256 repayment = lending.calculateRepayment(principal, rateBps, duration);

        usdc.mint(lender, principal);
        usdc.mint(borrower, repayment);
        weth.mint(borrower, collateral);
        uint256 lenderBefore = usdc.balanceOf(lender);

        vm.prank(lender);
        uint256 loanId =
            lending.createLoanOffer(address(usdc), principal, address(weth), collateral, rateBps, duration, address(0));
        vm.startPrank(borrower);
        lending.acceptLoan(loanId);
        lending.repay(loanId);
        vm.stopPrank();

        assertEq(usdc.balanceOf(address(lending)), 0);
        assertEq(weth.balanceOf(address(lending)), 0);
        assertEq(usdc.balanceOf(lender), lenderBefore - principal + repayment);
    }

    // test token

    function test_TestToken_UsesConfiguredDecimalsAndMintsToAnyone() public {
        assertEq(usdc.decimals(), 6);
        assertEq(weth.decimals(), 18);

        vm.prank(stranger);
        usdc.mint(stranger, 5e6);
        assertEq(usdc.balanceOf(stranger), 5e6);
    }

    // reentrancy

    function test_RevertWhen_TokenReentersDuringTransfer() public {
        ReentrantToken evil = new ReentrantToken(lending);
        evil.mint(lender, PRINCIPAL);

        vm.startPrank(lender);
        evil.approve(address(lending), PRINCIPAL);
        uint256 loanId =
            lending.createLoanOffer(address(evil), PRINCIPAL, address(weth), COLLATERAL, RATE_BPS, DURATION, address(0));
        vm.stopPrank();

        evil.arm(loanId);
        vm.prank(lender);
        vm.expectRevert(ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        lending.cancelLoanOffer(loanId);

        assertEq(uint8(lending.getLoan(loanId).status), uint8(P2PLending.LoanStatus.Open));
        assertEq(evil.balanceOf(address(lending)), PRINCIPAL);
    }
}
