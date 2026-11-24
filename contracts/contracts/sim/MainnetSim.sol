// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {StockUp} from "../StockUp.sol";

/// @dev A buyer that is a different address from the creator.
contract SimBuyer {
    function buy(IERC20 usdc, StockUp stockUp, uint256 callId, uint256 usdcIn, bytes calldata route)
        external
        returns (uint256)
    {
        usdc.approve(address(stockUp), usdcIn);
        return stockUp.buy(callId, usdcIn, 1, route);
    }

    function tryBuy(IERC20 usdc, StockUp stockUp, uint256 callId, uint256 usdcIn, bytes calldata route)
        external
        returns (bool ok, bytes memory err)
    {
        usdc.approve(address(stockUp), usdcIn);
        try stockUp.buy(callId, usdcIn, 1, route) returns (uint256) {
            ok = true;
        } catch (bytes memory reason) {
            err = reason;
        }
    }
}

/// @notice Never deployed. `scripts/simulate-mainnet.ts` injects this code at
///         a made-up address with an eth_call state override and runs the
///         whole creator-and-buyer story against live Base state, with a real
///         stock token and a real swap route. Nothing is sent to the chain.
contract MainnetSim {
    struct Result {
        address stockUp;
        address buyer;
        uint256 creatorStock; // stock the creator bought on the open market
        uint256 feePaid; // USDC the creator received from the buy
        uint256 buyerStock; // stock delivered to the buyer
        uint256 buyerUsdcSpent;
        uint256 contractUsdc; // must be 0
        uint256 contractStock; // must be 0
        bool buyAfterSaleWentThrough; // must be false
        bytes buyAfterSaleError;
        bool closed; // must be true
        bool sellWithSuffixOk; // whether KyberSwap accepts trailing ERC-8021 bytes on sells
    }

    struct Params {
        IERC20 usdc;
        IERC20 stock;
        address router;
        uint256 creatorSpend;
        bytes creatorRoute;
        uint256 buySpend;
        bytes buyRoute;
        bytes sellRouteWithSuffix;
    }

    function run(Params calldata p) external returns (Result memory r) {
        // 1. This contract plays the creator. It becomes a holder by buying
        //    on the open market, straight through the router.
        p.usdc.approve(p.router, p.creatorSpend);
        (bool ok,) = p.router.call(p.creatorRoute);
        require(ok, "creator swap failed");
        r.creatorStock = p.stock.balanceOf(address(this));
        require(r.creatorStock != 0, "creator got no stock");

        // 2. Deploy Stock Up, list the stock, post a call.
        StockUp stockUp = new StockUp(p.usdc, p.router, address(this));
        stockUp.setStock(address(p.stock), r.creatorStock / 2);
        uint256 callId = stockUp.postCall(address(p.stock), keccak256("a video"), "simulated call");
        r.stockUp = address(stockUp);

        // 3. A separate buyer buys through the call.
        SimBuyer buyer = new SimBuyer();
        r.buyer = address(buyer);
        p.usdc.transfer(address(buyer), p.buySpend * 2);

        r.feePaid = p.usdc.balanceOf(address(this));
        buyer.buy(p.usdc, stockUp, callId, p.buySpend, p.buyRoute);
        r.feePaid = p.usdc.balanceOf(address(this)) - r.feePaid;

        r.buyerStock = p.stock.balanceOf(address(buyer));
        r.buyerUsdcSpent = p.buySpend * 2 - p.usdc.balanceOf(address(buyer));
        r.contractUsdc = p.usdc.balanceOf(address(stockUp));
        r.contractStock = p.stock.balanceOf(address(stockUp));

        // 4. The creator sells everything. If a sell route with an ERC-8021
        //    suffix was given, check whether the router accepts it first.
        if (p.sellRouteWithSuffix.length != 0) {
            p.stock.approve(p.router, r.creatorStock);
            uint256 usdcBefore = p.usdc.balanceOf(address(this));
            (bool sellOk,) = p.router.call(p.sellRouteWithSuffix);
            r.sellWithSuffixOk = sellOk && p.usdc.balanceOf(address(this)) > usdcBefore;
        }
        uint256 remaining = p.stock.balanceOf(address(this));
        if (remaining != 0) p.stock.transfer(address(0xdEaD), remaining);
        (r.buyAfterSaleWentThrough, r.buyAfterSaleError) =
            buyer.tryBuy(p.usdc, stockUp, callId, p.buySpend, p.buyRoute);

        // 5. Anyone can now close the call.
        stockUp.close(callId);
        r.closed = stockUp.getCall(callId).closedAt != 0;
    }
}
