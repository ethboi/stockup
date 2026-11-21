// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @dev Test token with a free mint and a chosen number of decimals.
contract MockToken is ERC20 {
    uint8 private immutable _dec;

    constructor(string memory name_, string memory symbol_, uint8 dec_) ERC20(name_, symbol_) {
        _dec = dec_;
    }

    function decimals() public view override returns (uint8) {
        return _dec;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @dev Stand-in for a swap router. Pulls `amountIn` of `tokenIn` from the
///      caller and mints `amountOut` of `tokenOut` to `to`. A test can pass
///      an `amountIn` below the approval to leave USDC unspent.
contract MockRouter {
    function swap(address tokenIn, address tokenOut, uint256 amountIn, uint256 amountOut, address to) external {
        IERC20(tokenIn).transferFrom(msg.sender, address(this), amountIn);
        MockToken(tokenOut).mint(to, amountOut);
    }

    function fail() external pure {
        revert("router says no");
    }
}

/// @dev Hands a new wallet what it needs to try the app on a public test
///      network: stand-in dollars, and a little ETH for gas sent along with
///      the call. One transaction per guest, so the sender's nonce moves once.
contract GuestDesk {
    MockToken public immutable usdc;

    constructor(MockToken usdc_) {
        usdc = usdc_;
    }

    function welcome(address payable guest, uint256 dollars) external payable {
        if (dollars > 0) usdc.mint(guest, dollars);
        if (msg.value > 0) {
            (bool ok, ) = guest.call{value: msg.value}("");
            require(ok, "gas not delivered");
        }
    }
}
