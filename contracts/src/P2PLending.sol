// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title P2PLending
/// @notice Peer-to-peer loans in ERC-20 tokens with fixed principal, rate and term.
///         The principal and the collateral are held by this contract until the loan is closed.
/// @dev There is no price oracle: the lender decides whether the requested collateral is enough.
///      Fee-on-transfer tokens are not supported.
contract P2PLending is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum LoanStatus {
        None,
        Open,
        Cancelled,
        Active,
        Repaid,
        Defaulted
    }

    /// @dev Fields are ordered so that the struct takes 6 storage slots instead of 7.
    struct Loan {
        address lender;
        uint16 rateBps;
        uint64 duration;
        LoanStatus status;
        address borrower;
        uint64 deadline;
        address loanToken;
        address collateralToken;
        uint256 principal;
        uint256 collateralAmount;
    }

    uint256 public constant BPS_DENOMINATOR = 10_000;
    uint256 public constant YEAR = 365 days;

    uint256 public nextLoanId;
    mapping(uint256 => Loan) private _loans;

    event LoanOfferCreated(
        uint256 indexed loanId,
        address indexed lender,
        address indexed borrower,
        address loanToken,
        uint256 principal,
        address collateralToken,
        uint256 collateralAmount,
        uint16 rateBps,
        uint64 duration
    );
    event LoanAccepted(uint256 indexed loanId, address indexed lender, address indexed borrower, uint64 deadline);
    event LoanRepaid(uint256 indexed loanId, address indexed lender, address indexed borrower, uint256 amount);
    event CollateralClaimed(
        uint256 indexed loanId, address indexed lender, address indexed borrower, uint256 collateralAmount
    );
    event LoanOfferCancelled(uint256 indexed loanId, address indexed lender);

    error ZeroAddress();
    error ZeroAmount();
    error ZeroDuration();
    error InvalidBorrower();
    error WrongStatus(LoanStatus expected, LoanStatus actual);
    error NotLender();
    error NotBorrower();
    error LoanExpired();
    error LoanNotExpired();

    /// @notice Creates a loan offer and locks the principal in the contract.
    /// @dev The caller must approve `principal` of `loanToken` to this contract beforehand.
    /// @param borrower Address allowed to accept the offer, or address(0) to let anyone accept it.
    /// @return loanId Identifier of the new loan.
    function createLoanOffer(
        address loanToken,
        uint256 principal,
        address collateralToken,
        uint256 collateralAmount,
        uint16 rateBps,
        uint64 duration,
        address borrower
    ) external nonReentrant returns (uint256 loanId) {
        if (loanToken == address(0) || collateralToken == address(0)) revert ZeroAddress();
        if (principal == 0 || collateralAmount == 0) revert ZeroAmount();
        if (duration == 0) revert ZeroDuration();
        if (borrower == msg.sender) revert InvalidBorrower();

        loanId = nextLoanId++;
        _loans[loanId] = Loan({
            lender: msg.sender,
            rateBps: rateBps,
            duration: duration,
            status: LoanStatus.Open,
            borrower: borrower,
            deadline: 0,
            loanToken: loanToken,
            collateralToken: collateralToken,
            principal: principal,
            collateralAmount: collateralAmount
        });

        IERC20(loanToken).safeTransferFrom(msg.sender, address(this), principal);

        emit LoanOfferCreated(
            loanId, msg.sender, borrower, loanToken, principal, collateralToken, collateralAmount, rateBps, duration
        );
    }

    /// @notice Accepts an open offer: locks the collateral and sends the principal to the caller.
    /// @dev The caller must approve `collateralAmount` of `collateralToken` to this contract beforehand.
    function acceptLoan(uint256 loanId) external nonReentrant {
        Loan storage loan = _loans[loanId];
        _requireStatus(loan, LoanStatus.Open);
        if (msg.sender == loan.lender) revert InvalidBorrower();
        if (loan.borrower != address(0) && loan.borrower != msg.sender) revert NotBorrower();

        // block.timestamp fits into uint64 for billions of years, the cast cannot truncate.
        // forge-lint: disable-next-line(unsafe-typecast)
        uint64 deadline = uint64(block.timestamp) + loan.duration;
        loan.borrower = msg.sender;
        loan.deadline = deadline;
        loan.status = LoanStatus.Active;

        IERC20(loan.collateralToken).safeTransferFrom(msg.sender, address(this), loan.collateralAmount);
        IERC20(loan.loanToken).safeTransfer(msg.sender, loan.principal);

        emit LoanAccepted(loanId, loan.lender, msg.sender, deadline);
    }

    /// @notice Repays the loan before the deadline and returns the collateral to the borrower.
    /// @dev The caller must approve `repaymentAmount(loanId)` of `loanToken` to this contract beforehand.
    function repay(uint256 loanId) external nonReentrant {
        Loan storage loan = _loans[loanId];
        _requireStatus(loan, LoanStatus.Active);
        if (msg.sender != loan.borrower) revert NotBorrower();
        if (block.timestamp >= loan.deadline) revert LoanExpired();

        uint256 amount = calculateRepayment(loan.principal, loan.rateBps, loan.duration);
        loan.status = LoanStatus.Repaid;

        IERC20(loan.loanToken).safeTransferFrom(msg.sender, loan.lender, amount);
        IERC20(loan.collateralToken).safeTransfer(msg.sender, loan.collateralAmount);

        emit LoanRepaid(loanId, loan.lender, msg.sender, amount);
    }

    /// @notice Transfers the collateral to the lender once the deadline has passed without repayment.
    function claimCollateralOnDefault(uint256 loanId) external nonReentrant {
        Loan storage loan = _loans[loanId];
        _requireStatus(loan, LoanStatus.Active);
        if (msg.sender != loan.lender) revert NotLender();
        if (block.timestamp < loan.deadline) revert LoanNotExpired();

        loan.status = LoanStatus.Defaulted;

        IERC20(loan.collateralToken).safeTransfer(msg.sender, loan.collateralAmount);

        emit CollateralClaimed(loanId, msg.sender, loan.borrower, loan.collateralAmount);
    }

    /// @notice Cancels an offer that nobody has accepted yet and returns the principal to the lender.
    function cancelLoanOffer(uint256 loanId) external nonReentrant {
        Loan storage loan = _loans[loanId];
        _requireStatus(loan, LoanStatus.Open);
        if (msg.sender != loan.lender) revert NotLender();

        loan.status = LoanStatus.Cancelled;

        IERC20(loan.loanToken).safeTransfer(msg.sender, loan.principal);

        emit LoanOfferCancelled(loanId, msg.sender);
    }

    function getLoan(uint256 loanId) external view returns (Loan memory) {
        return _loans[loanId];
    }

    /// @notice Amount the borrower has to pay back for the given loan.
    function repaymentAmount(uint256 loanId) external view returns (uint256) {
        Loan storage loan = _loans[loanId];
        return calculateRepayment(loan.principal, loan.rateBps, loan.duration);
    }

    /// @notice Principal plus simple interest for the whole term: P + P * rate * term / (10000 * year).
    /// @dev Multiplication goes first and division last, so no precision is lost on the way.
    function calculateRepayment(uint256 principal, uint16 rateBps, uint64 duration) public pure returns (uint256) {
        return principal + principal * rateBps * duration / (BPS_DENOMINATOR * YEAR);
    }

    function _requireStatus(Loan storage loan, LoanStatus expected) private view {
        if (loan.status != expected) revert WrongStatus(expected, loan.status);
    }
}
