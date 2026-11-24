// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";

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

    /// @notice The smallest buy: one whole USDC. Smaller buys would count a
    ///         wallet as a buyer (and let it collect a card) for almost
    ///         nothing, which would let anyone pad a creator's record.
    uint256 public immutable minBuy;

    /// @notice The swap router that buy routes are executed against.
    address public router;

    /// @notice Longest line a creator can attach to a call, in bytes.
    uint256 public constant MAX_LINE_BYTES = 140;

    struct Call {
        address creator;
        uint64 postedAt; // the stamp: block time of postCall
        uint32 buyers; // wallets that bought through the call, creator excluded
        address stock;
        uint64 closedAt; // 0 while open
        uint128 usdcIn; // all USDC spent through the call
        bytes32 video; // SHA-256 of the creator's video file, or zero for none
        string line; // the creator's own words, kept on Base with the call
    }

    /// @notice Minimum raw units of a stock a creator must hold. Zero means
    ///         the stock is not listed.
    mapping(address stock => uint256) public floor;

    /// @notice Calls by id. Ids start at 1; id 0 means "no call".
    mapping(uint256 callId => Call) private _calls;
    uint256 public callCount;

    /// @notice A creator's open call for a stock, or 0. One per stock.
    mapping(address creator => mapping(address stock => uint256)) public openCall;

    /// @notice Whether a wallet has bought through a call.
    mapping(uint256 callId => mapping(address buyer => bool)) public hasBought;

    /// @notice Whether a wallet has bought through any of a creator's calls,
    ///         and how many wallets have. A creator's own wallet never counts.
    mapping(address creator => mapping(address buyer => bool)) public boughtThrough;
    mapping(address creator => uint32) public buyersOf;

    event CallPosted(uint256 indexed callId, address indexed creator, address indexed stock, bytes32 video, string line);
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
    error BuyTooSmall(uint256 minBuy);
    error ZeroAddress();
    error LineTooLong();
    error SwapFailed();
    error TooLittleStock(uint256 stockOut, uint256 minStockOut);

    constructor(IERC20 usdc_, address router_, address owner_) Ownable(owner_) {
        if (address(usdc_) == address(0) || router_ == address(0)) revert ZeroAddress();
        usdc = usdc_;
        minBuy = 10 ** IERC20Metadata(address(usdc_)).decimals();
        router = router_;
        emit RouterSet(router_);
    }

    // ------------------------------------------------------------------
    // Creators
    // ------------------------------------------------------------------

    /// @notice Post a call for a stock you hold. The block time is the stamp.
    /// @param stock The stock token.
    /// @param video SHA-256 of the creator's video file, or zero for a call
    ///              with no video. The file is kept off chain under this
    ///              hash, so it cannot be swapped for another later.
    /// @param line  The creator's own line. It cannot be edited or removed.
    function postCall(address stock, bytes32 video, string calldata line)
        external
        whenNotPaused
        returns (uint256 callId)
    {
        if (bytes(line).length > MAX_LINE_BYTES) revert LineTooLong();
        uint256 min = floor[stock];
        if (min == 0) revert NotListed();
        if (IERC20(stock).balanceOf(msg.sender) < min) revert BelowFloor();

        uint256 existing = openCall[msg.sender][stock];
        if (existing != 0) revert CallAlreadyOpen(existing);

        callId = ++callCount;
        Call storage c = _calls[callId];
        c.creator = msg.sender;
        c.postedAt = uint64(block.timestamp);
        c.stock = stock;
        c.video = video;
        c.line = line;
        openCall[msg.sender][stock] = callId;

        emit CallPosted(callId, msg.sender, stock, video, line);
    }

    /// @notice Close a call whose creator no longer holds the floor. Anyone
    ///         can call this. A closed call never reopens: the creator has to
    ///         buy again and post a new call, with a new stamp.
    ///         Calls on a stock that is not listed cannot be closed: while
    ///         it is off the list nothing can be bought through them anyway,
    ///         and a short delisting must not let anyone end every call on it.
    function close(uint256 callId) external {
        Call storage c = _calls[callId];
        if (c.creator == address(0)) revert NoSuchCall();
        if (c.closedAt != 0) revert CallIsClosed();
        if (floor[c.stock] == 0) revert NotListed();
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
    /// @param usdcIn       USDC to spend, fee included. At least minBuy.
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
        if (usdcIn < minBuy) revert BuyTooSmall(minBuy);
        SafeCast.toUint128(usdcIn);

        uint256 fee = usdcIn * FEE_BPS / BPS;
        uint256 spent;
        {
            uint256 held = usdc.balanceOf(address(this));
            usdc.safeTransferFrom(msg.sender, address(this), usdcIn);
            usdc.safeTransfer(creator, fee); // never zero: a buy is at least minBuy
            (stockOut, spent) = _swap(stock, usdcIn - fee, minStockOut, route, held);
        }
        uint256 actualIn = fee + spent;
        if (actualIn < minBuy) revert BuyTooSmall(minBuy);

        if (msg.sender != creator) {
            if (!hasBought[callId][msg.sender]) {
                hasBought[callId][msg.sender] = true;
                c.buyers += 1;
            }
            if (!boughtThrough[creator][msg.sender]) {
                boughtThrough[creator][msg.sender] = true;
                buyersOf[creator] += 1;
            }
            c.usdcIn += uint128(actualIn);
        }

        emit Bought(callId, msg.sender, creator, stock, actualIn, fee, stockOut);
    }

    /// @notice Buy a listed stock with no creator and no fee.
    function buyDirect(address stock, uint256 usdcIn, uint256 minStockOut, bytes calldata route)
        external
        nonReentrant
        whenNotPaused
        returns (uint256 stockOut)
    {
        if (floor[stock] == 0) revert NotListed();
        if (usdcIn < minBuy) revert BuyTooSmall(minBuy);

        uint256 held = usdc.balanceOf(address(this));
        usdc.safeTransferFrom(msg.sender, address(this), usdcIn);

        uint256 actualIn;
        (stockOut, actualIn) = _swap(stock, usdcIn, minStockOut, route, held);
        if (actualIn < minBuy) revert BuyTooSmall(minBuy);

        emit Bought(0, msg.sender, address(0), stock, actualIn, 0, stockOut);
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
    function isOpen(uint256 callId) public view returns (bool) {
        Call storage c = _calls[callId];
        return c.creator != address(0) && c.closedAt == 0 && _holds(c.creator, c.stock);
    }

    /// @notice Up to `count` calls starting at id `from`, with whether each
    ///         is open and how much of the stock its creator holds right now.
    function page(uint256 from, uint256 count)
        external
        view
        returns (Call[] memory calls, bool[] memory open, uint256[] memory creatorHolds)
    {
        if (from == 0) from = 1;
        uint256 last = callCount;
        if (from > last) count = 0;
        else if (count > last - from + 1) count = last - from + 1;

        calls = new Call[](count);
        open = new bool[](count);
        creatorHolds = new uint256[](count);
        for (uint256 i; i < count; ++i) {
            Call storage c = _calls[from + i];
            uint256 bal = IERC20(c.stock).balanceOf(c.creator);
            uint256 min = floor[c.stock];
            calls[i] = c;
            open[i] = c.closedAt == 0 && min != 0 && bal >= min;
            creatorHolds[i] = bal;
        }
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
        returns (uint256 stockOut, uint256 spent)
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
        spent = left >= amount ? 0 : amount - left;
    }
}
