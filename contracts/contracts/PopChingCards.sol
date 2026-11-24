// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {StockUp} from "./StockUp.sol";

/// @title PopChing Cards
/// @notice A collectible card for each call on StockUp: the clip, the stock
///         and the creator. Anyone who bought through a call, and the
///         creator who posted it, can collect its card once, for nothing but
///         gas. A trader's calls make a set to collect.
///
///         Token id = call id. Each card also has an edition: the first wallet
///         to collect a call's card holds edition 1, the next edition 2.
///
///         It only reads StockUp, never writes to it, and holds no funds.
contract PopChingCards is ERC1155, Ownable2Step {
    StockUp public immutable stockUp;

    /// @notice How many wallets have collected each call's card.
    mapping(uint256 callId => uint32) public collected;

    /// @notice The edition a wallet collected, or 0 if it has not. Stays with
    ///         the wallet that collected, even if the card is passed on.
    mapping(uint256 callId => mapping(address collector => uint32)) public editionOf;

    string private _base;

    event Collected(uint256 indexed callId, address indexed collector, address indexed creator, uint32 edition);
    event BaseURISet(string base);

    error NotABuyer();
    error AlreadyCollected();
    error ZeroAddress();

    constructor(StockUp stockUp_, string memory base_, address owner_) ERC1155("") Ownable(owner_) {
        if (address(stockUp_) == address(0)) revert ZeroAddress();
        stockUp = stockUp_;
        _base = base_;
        emit BaseURISet(base_);
    }

    /// @notice Name and symbol, for wallets and marketplaces that look for them.
    function name() external pure returns (string memory) {
        return "PopChing Cards";
    }

    function symbol() external pure returns (string memory) {
        return "POPCARD";
    }

    /// @notice Collects the card for `callId`. Reverts with NoSuchCall (from
    ///         StockUp) for a call that does not exist.
    function collect(uint256 callId) external returns (uint32 edition) {
        address creator = stockUp.getCall(callId).creator;
        if (msg.sender != creator && !stockUp.hasBought(callId, msg.sender)) revert NotABuyer();
        if (editionOf[callId][msg.sender] != 0) revert AlreadyCollected();

        edition = ++collected[callId];
        editionOf[callId][msg.sender] = edition;
        _mint(msg.sender, callId, 1, "");
        emit Collected(callId, msg.sender, creator, edition);
    }

    /// @notice True if `who` may collect the card for `callId` now.
    function canCollect(uint256 callId, address who) external view returns (bool) {
        if (editionOf[callId][who] != 0) return false;
        try stockUp.getCall(callId) returns (StockUp.Call memory c) {
            return who == c.creator || stockUp.hasBought(callId, who);
        } catch {
            return false;
        }
    }

    /// @notice The card's metadata: the base followed by the call id in
    ///         decimal, e.g. https://app.popching.com/api/cards/12
    function uri(uint256 callId) public view override returns (string memory) {
        return string.concat(_base, Strings.toString(callId));
    }

    function setBaseURI(string calldata base_) external onlyOwner {
        _base = base_;
        emit BaseURISet(base_);
    }
}
