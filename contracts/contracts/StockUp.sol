// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Stock Up
/// @notice Buy links for tokenized stocks that only work while the person
///         sharing the link holds the stock.
///
///         A creator posts a "call" for a stock their wallet holds. Anyone can
///         then buy that stock with USDC through the call. One percent of the
///         USDC goes to the creator in the same transaction; the rest is
///         swapped, and the stock is delivered straight to the buyer.
///
///         The moment the creator's balance drops below the stock's floor,
///         buys through the call revert, and anyone can close it for good.
///
///         This contract never holds stock, and holds USDC only for the
///         length of a single buy.
contract StockUp is Ownable2Step, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Creator fee, in basis points of the USDC paid. Fixed forever.
    uint256 public constant FEE_BPS = 100;
    uint256 private constant BPS = 10_000;

    /// @notice The only token buyers pay with.
    IERC20 public immutable usdc;

    /// @notice The swap router that buy routes are executed against.
    address public router;

    struct Call {
        address creator;
        address stock;
        uint64 postedAt; // the stamp: block time of postCall
        uint64 closedAt; // 0 while open
        bytes32 clip; // hash of the clip the creator posted with the call
    }

    /// @notice Minimum raw units of a stock a creator must hold. Zero means
    ///         the stock is not listed.
    mapping(address stock => uint256) public floor;

    /// @notice Calls by id. Ids start at 1; id 0 means "no call".
    mapping(uint256 callId => Call) private _calls;
    uint256 public callCount;

    /// @notice A creator's open call for a stock, or 0. One per stock.
    mapping(address creator => mapping(address stock => uint256)) public openCall;

    event CallPosted(uint256 indexed callId, address indexed creator, address indexed stock, bytes32 clip);
    event CallClosed(uint256 indexed callId, address indexed creator, address indexed stock);
    event Bought(
        uint256 indexed callId,
        address indexed buyer,
        address indexed creator,
        address stock,
        uint256 usdcIn,
        uint256 fee,
        uint256 stockOut
    );
    event StockSet(address indexed stock, uint256 floor);
    event RouterSet(address indexed router);

    error NotListed();
    error BelowFloor();
    error CallAlreadyOpen(uint256 callId);
    error NoSuchCall();
    error CallIsClosed();
    error CreatorStillHolds();
    error ZeroAmount();
    error ZeroAddress();
    error SwapFailed();
    error TooLittleStock(uint256 stockOut, uint256 minStockOut);

    constructor(IERC20 usdc_, address router_, address owner_) Ownable(owner_) {
        if (address(usdc_) == address(0) || router_ == address(0)) revert ZeroAddress();
        usdc = usdc_;
        router = router_;
        emit RouterSet(router_);
    }

    // ------------------------------------------------------------------
    // Creators
    // ------------------------------------------------------------------

    /// @notice Post a call for a stock you hold. The block time is the stamp.
    /// @param stock The stock token.
    /// @param clip  Hash of the clip that goes with the call.
    function postCall(address stock, bytes32 clip) external whenNotPaused returns (uint256 callId) {
        uint256 min = floor[stock];
        if (min == 0) revert NotListed();
        if (IERC20(stock).balanceOf(msg.sender) < min) revert BelowFloor();

        uint256 existing = openCall[msg.sender][stock];
        if (existing != 0) revert CallAlreadyOpen(existing);

        callId = ++callCount;
        _calls[callId] =
            Call({creator: msg.sender, stock: stock, postedAt: uint64(block.timestamp), closedAt: 0, clip: clip});
        openCall[msg.sender][stock] = callId;

        emit CallPosted(callId, msg.sender, stock, clip);
    }

    /// @notice Close a call whose creator no longer holds the floor. Anyone
    ///         can call this. A closed call never reopens: the creator has to
    ///         buy again and post a new call, with a new stamp.
    function close(uint256 callId) external {
        Call storage c = _calls[callId];
        if (c.creator == address(0)) revert NoSuchCall();
        if (c.closedAt != 0) revert CallIsClosed();
        if (_holds(c.creator, c.stock)) revert CreatorStillHolds();

        c.closedAt = uint64(block.timestamp);
        delete openCall[c.creator][c.stock];

        emit CallClosed(callId, c.creator, c.stock);
    }

    // ------------------------------------------------------------------
    // Buyers
    // ------------------------------------------------------------------

    /// @notice Buy a stock through a creator's call.
    /// @param callId       The call.
    /// @param usdcIn       USDC to spend, fee included.
    /// @param minStockOut  The least stock the buyer will accept.
    /// @param route        Swap calldata for the router. It must pull USDC
    ///                     from this contract and deliver the stock to the
    ///                     buyer.
    function buy(uint256 callId, uint256 usdcIn, uint256 minStockOut, bytes calldata route)
        external
        nonReentrant
        whenNotPaused
        returns (uint256 stockOut)
    {
        Call storage c = _calls[callId];
        address creator = c.creator;
        address stock = c.stock;
        if (creator == address(0)) revert NoSuchCall();
        if (c.closedAt != 0) revert CallIsClosed();
        if (!_holds(creator, stock)) revert BelowFloor();
        if (usdcIn == 0) revert ZeroAmount();

        uint256 fee = usdcIn * FEE_BPS / BPS;
        uint256 held = usdc.balanceOf(address(this));

        usdc.safeTransferFrom(msg.sender, address(this), usdcIn);
        if (fee != 0) usdc.safeTransfer(creator, fee);

        stockOut = _swap(stock, usdcIn - fee, minStockOut, route, held);

        emit Bought(callId, msg.sender, creator, stock, usdcIn, fee, stockOut);
    }

    /// @notice Buy a listed stock with no creator and no fee.
    function buyDirect(address stock, uint256 usdcIn, uint256 minStockOut, bytes calldata route)
        external
        nonReentrant
        whenNotPaused
        returns (uint256 stockOut)
    {
        if (floor[stock] == 0) revert NotListed();
        if (usdcIn == 0) revert ZeroAmount();

        uint256 held = usdc.balanceOf(address(this));
        usdc.safeTransferFrom(msg.sender, address(this), usdcIn);

        stockOut = _swap(stock, usdcIn, minStockOut, route, held);

        emit Bought(0, msg.sender, address(0), stock, usdcIn, 0, stockOut);
    }

    // ------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------

    function getCall(uint256 callId) external view returns (Call memory) {
        Call memory c = _calls[callId];
        if (c.creator == address(0)) revert NoSuchCall();
        return c;
    }

    /// @notice True while a buy through the call would pass the hold check.
    function isOpen(uint256 callId) external view returns (bool) {
        Call storage c = _calls[callId];
        return c.creator != address(0) && c.closedAt == 0 && _holds(c.creator, c.stock);
    }

    // ------------------------------------------------------------------
    // Owner
    // ------------------------------------------------------------------

    /// @notice List a stock or change its floor. A floor of zero delists it.
    function setStock(address stock, uint256 floor_) external onlyOwner {
        if (stock == address(0)) revert ZeroAddress();
        floor[stock] = floor_;
        emit StockSet(stock, floor_);
    }

    function setRouter(address router_) external onlyOwner {
        if (router_ == address(0)) revert ZeroAddress();
        router = router_;
        emit RouterSet(router_);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ------------------------------------------------------------------
    // Internals
    // ------------------------------------------------------------------

    function _holds(address creator, address stock) private view returns (bool) {
        uint256 min = floor[stock];
        return min != 0 && IERC20(stock).balanceOf(creator) >= min;
    }

    /// @dev Runs the route against the router and checks the buyer's stock
    ///      balance went up by at least `minStockOut`. Any USDC the router
    ///      did not spend goes back to the buyer.
    function _swap(address stock, uint256 amount, uint256 minStockOut, bytes calldata route, uint256 heldBefore)
        private
        returns (uint256 stockOut)
    {
        address router_ = router;
        uint256 before = IERC20(stock).balanceOf(msg.sender);

        usdc.forceApprove(router_, amount);
        (bool ok,) = router_.call(route);
        if (!ok) revert SwapFailed();
        usdc.forceApprove(router_, 0);

        stockOut = IERC20(stock).balanceOf(msg.sender) - before;
        if (stockOut < minStockOut || stockOut == 0) revert TooLittleStock(stockOut, minStockOut);

        uint256 left = usdc.balanceOf(address(this)) - heldBefore;
        if (left != 0) usdc.safeTransfer(msg.sender, left);
    }
}
