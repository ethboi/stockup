import { loadFixture, time } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { expect } from "chai";
import hre from "hardhat";
import { encodeFunctionData, getAddress, maxUint256, parseUnits, zeroAddress } from "viem";

const usd = (n: string) => parseUnits(n, 6);
const shares = (n: string) => parseUnits(n, 8);

const FLOOR = shares("0.07"); // about $10 of a $145 stock
const VIDEO = `0x${"ab".repeat(32)}` as const;
const LINE = "Holding through earnings. Data centers are not slowing down.";

async function deploy() {
  const [owner, creator, buyer, other] = await hre.viem.getWalletClients();

  const usdc = await hre.viem.deployContract("MockToken", ["USD Coin", "USDC", 6]);
  const nvda = await hre.viem.deployContract("MockToken", ["NVIDIA", "NVDAc", 8]);
  const unlisted = await hre.viem.deployContract("MockToken", ["Unlisted", "NOPEc", 8]);
  const router = await hre.viem.deployContract("MockRouter");
  const stockUp = await hre.viem.deployContract("StockUp", [usdc.address, router.address, owner.account.address]);

  await stockUp.write.setStock([nvda.address, FLOOR]);
  await nvda.write.mint([creator.account.address, shares("1")]);
  await usdc.write.mint([buyer.account.address, usd("100")]);
  await usdc.write.approve([stockUp.address, usd("100")], { account: buyer.account });

  const route = (amountIn: bigint, amountOut: bigint, to: `0x${string}`) =>
    encodeFunctionData({
      abi: router.abi,
      functionName: "swap",
      args: [usdc.address, nvda.address, amountIn, amountOut, to],
    });

  const asCreator = { account: creator.account };
  const asBuyer = { account: buyer.account };

  return { owner, creator, buyer, other, usdc, nvda, unlisted, router, stockUp, route, asCreator, asBuyer };
}

async function deployWithCall() {
  const f = await deploy();
  await f.stockUp.write.postCall([f.nvda.address, VIDEO, LINE], f.asCreator);
  return f;
}

describe("StockUp", () => {
  describe("postCall", () => {
    it("rejects a stock that is not listed", async () => {
      const { stockUp, unlisted, asCreator } = await loadFixture(deploy);
      await expect(stockUp.write.postCall([unlisted.address, VIDEO, LINE], asCreator)).to.be.rejectedWith("NotListed");
    });

    it("rejects a creator who holds less than the floor", async () => {
      const { stockUp, nvda, buyer, asBuyer } = await loadFixture(deploy);
      await nvda.write.mint([buyer.account.address, FLOOR - 1n]);
      await expect(stockUp.write.postCall([nvda.address, VIDEO, LINE], asBuyer)).to.be.rejectedWith("BelowFloor");
    });

    it("records the call with the block time as its stamp", async () => {
      const { stockUp, nvda, creator, asCreator } = await loadFixture(deploy);
      await stockUp.write.postCall([nvda.address, VIDEO, LINE], asCreator);

      const call = await stockUp.read.getCall([1n]);
      expect(getAddress(call.creator)).to.equal(getAddress(creator.account.address));
      expect(getAddress(call.stock)).to.equal(getAddress(nvda.address));
      expect(call.postedAt).to.equal(BigInt(await time.latest()));
      expect(call.closedAt).to.equal(0n);
      expect(call.video).to.equal(VIDEO);
      expect(call.line).to.equal(LINE);
      expect(call.buyers).to.equal(0);
      expect(call.usdcIn).to.equal(0n);

      expect(await stockUp.read.callCount()).to.equal(1n);
      expect(await stockUp.read.openCall([creator.account.address, nvda.address])).to.equal(1n);
      expect(await stockUp.read.isOpen([1n])).to.equal(true);

      const events = await stockUp.getEvents.CallPosted();
      expect(events).to.have.lengthOf(1);
      expect(events[0].args.callId).to.equal(1n);
      expect(events[0].args.video).to.equal(VIDEO);
      expect(events[0].args.line).to.equal(LINE);
    });

    it("rejects a line longer than 140 bytes", async () => {
      const { stockUp, nvda, asCreator } = await loadFixture(deploy);
      await stockUp.write.postCall([nvda.address, VIDEO, "x".repeat(140)], asCreator);
      const { stockUp: fresh, nvda: nvda2, asCreator: again } = await loadFixture(deploy);
      await expect(fresh.write.postCall([nvda2.address, VIDEO, "x".repeat(141)], again)).to.be.rejectedWith(
        "LineTooLong",
      );
    });

    it("allows one open call per stock", async () => {
      const { stockUp, nvda, asCreator } = await loadFixture(deployWithCall);
      await expect(stockUp.write.postCall([nvda.address, VIDEO, LINE], asCreator)).to.be.rejectedWith("CallAlreadyOpen");
    });
  });

  describe("buy", () => {
    it("pays the creator 1%, delivers the stock to the buyer and keeps nothing", async () => {
      const { stockUp, usdc, nvda, router, creator, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      const out = shares("0.034");

      await stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, buyer.account.address)], asBuyer);

      expect(await usdc.read.balanceOf([creator.account.address])).to.equal(usd("0.05"));
      expect(await usdc.read.balanceOf([buyer.account.address])).to.equal(usd("95"));
      expect(await usdc.read.balanceOf([router.address])).to.equal(usd("4.95"));
      expect(await nvda.read.balanceOf([buyer.account.address])).to.equal(out);

      expect(await usdc.read.balanceOf([stockUp.address])).to.equal(0n);
      expect(await nvda.read.balanceOf([stockUp.address])).to.equal(0n);
      expect(await usdc.read.allowance([stockUp.address, router.address])).to.equal(0n);

      const [bought] = await stockUp.getEvents.Bought();
      expect(bought.args.callId).to.equal(1n);
      expect(getAddress(bought.args.buyer!)).to.equal(getAddress(buyer.account.address));
      expect(getAddress(bought.args.creator!)).to.equal(getAddress(creator.account.address));
      expect(bought.args.usdcIn).to.equal(usd("5"));
      expect(bought.args.fee).to.equal(usd("0.05"));
      expect(bought.args.stockOut).to.equal(out);
    });

    it("fails once the creator has sold, and pays no fee", async () => {
      const { stockUp, usdc, nvda, creator, buyer, other, route, asCreator, asBuyer } =
        await loadFixture(deployWithCall);
      const out = shares("0.034");

      // The creator sells down to just under the floor.
      await nvda.write.transfer([other.account.address, shares("1") - FLOOR + 1n], asCreator);

      expect(await stockUp.read.isOpen([1n])).to.equal(false);
      await expect(
        stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BelowFloor");

      expect(await usdc.read.balanceOf([creator.account.address])).to.equal(0n);
      expect(await usdc.read.balanceOf([buyer.account.address])).to.equal(usd("100"));
    });

    it("works again at exactly the floor", async () => {
      const { stockUp, nvda, buyer, other, route, asCreator, asBuyer } = await loadFixture(deployWithCall);
      const out = shares("0.034");
      await nvda.write.transfer([other.account.address, shares("1") - FLOOR], asCreator);
      await stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, buyer.account.address)], asBuyer);
      expect(await nvda.read.balanceOf([buyer.account.address])).to.equal(out);
    });

    it("fails if the route delivers the stock to someone else", async () => {
      const { stockUp, other, route, asBuyer } = await loadFixture(deployWithCall);
      const out = shares("0.034");
      await expect(
        stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, other.account.address)], asBuyer),
      ).to.be.rejectedWith("TooLittleStock");
    });

    it("fails if the buyer would get less than their minimum", async () => {
      const { stockUp, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      const out = shares("0.034");
      await expect(
        stockUp.write.buy([1n, usd("5"), out + 1n, route(usd("4.95"), out, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("TooLittleStock");
    });

    it("refunds USDC the router did not spend", async () => {
      const { stockUp, usdc, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      const out = shares("0.03");
      await stockUp.write.buy([1n, usd("5"), out, route(usd("4"), out, buyer.account.address)], asBuyer);

      // 5.00 in, 0.05 fee, 4.00 spent, 0.95 back. Recorded spend is 4.05, not 5.00.
      expect(await usdc.read.balanceOf([buyer.account.address])).to.equal(usd("95.95"));
      expect(await usdc.read.balanceOf([stockUp.address])).to.equal(0n);
      expect((await stockUp.read.getCall([1n])).usdcIn).to.equal(usd("4.05"));
      const [bought] = await stockUp.getEvents.Bought();
      expect(bought.args.usdcIn).to.equal(usd("4.05"));
    });

    it("rejects a partial spend whose net USDC after refund falls below one USDC", async () => {
      const { stockUp, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      // 1.00 in, 0.01 fee, 0.50 swapped (0.49 refunded) -> 0.51 spent < 1.00 minBuy.
      await expect(
        stockUp.write.buy([1n, usd("1"), 1n, route(usd("0.50"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BuyTooSmall");
      await expect(
        stockUp.write.buy([1n, usd("10"), 1n, route(usd("0.50"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BuyTooSmall");
    });

    it("fails if the router call fails", async () => {
      const { stockUp, router, asBuyer } = await loadFixture(deployWithCall);
      const bad = encodeFunctionData({ abi: router.abi, functionName: "fail" });
      await expect(stockUp.write.buy([1n, usd("5"), 1n, bad], asBuyer)).to.be.rejectedWith("SwapFailed");
    });

    it("rejects an unknown call and a zero amount", async () => {
      const { stockUp, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      const r = route(usd("4.95"), 1n, buyer.account.address);
      await expect(stockUp.write.buy([2n, usd("5"), 1n, r], asBuyer)).to.be.rejectedWith("NoSuchCall");
      await expect(stockUp.write.buy([1n, 0n, 1n, r], asBuyer)).to.be.rejectedWith("BuyTooSmall");
    });

    it("sets the smallest buy at one USDC, from the token's own decimals", async () => {
      const { stockUp } = await loadFixture(deploy);
      expect(await stockUp.read.minBuy()).to.equal(usd("1"));
    });

    it("rejects a buy under one USDC, so dust buys cannot pad a creator's buyers or earn cards", async () => {
      const { stockUp, buyer, creator, route, asBuyer } = await loadFixture(deployWithCall);
      const dust = usd("1") - 1n;
      await expect(
        stockUp.write.buy([1n, dust, 1n, route(dust - dust / 100n, 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BuyTooSmall");
      await expect(stockUp.write.buy([1n, 99n, 1n, route(99n, 1n, buyer.account.address)], asBuyer)).to.be.rejectedWith(
        "BuyTooSmall",
      );
      expect(await stockUp.read.hasBought([1n, buyer.account.address])).to.equal(false);
      expect(await stockUp.read.buyersOf([creator.account.address])).to.equal(0);
      expect((await stockUp.read.getCall([1n])).buyers).to.equal(0);

      // Exactly one USDC goes through, and the creator gets a cent.
      await stockUp.write.buy([1n, usd("1"), 1n, route(usd("0.99"), 1n, buyer.account.address)], asBuyer);
      expect(await stockUp.read.hasBought([1n, buyer.account.address])).to.equal(true);
      const [bought] = await stockUp.getEvents.Bought();
      expect(bought.args.fee).to.equal(usd("0.01"));
    });

    it("fails for a stock that was delisted after the call", async () => {
      const { stockUp, nvda, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await stockUp.write.setStock([nvda.address, 0n]);
      await expect(
        stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BelowFloor");
    });
  });

  describe("buyer counts", () => {
    it("counts wallets, not buys, and never the creator's own wallet", async () => {
      const { stockUp, usdc, nvda, creator, buyer, other, route, asCreator, asBuyer } =
        await loadFixture(deployWithCall);
      const out = shares("0.034");
      const buyAs = async (who: typeof buyer) => {
        await usdc.write.mint([who.account.address, usd("10")]);
        await usdc.write.approve([stockUp.address, usd("10")], { account: who.account });
        await stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, who.account.address)], {
          account: who.account,
        });
      };

      await buyAs(buyer);
      await buyAs(buyer);
      await buyAs(other);
      await buyAs(creator);

      const call = await stockUp.read.getCall([1n]);
      expect(call.buyers).to.equal(2);
      expect(call.usdcIn).to.equal(usd("15"));
      expect(await stockUp.read.buyersOf([creator.account.address])).to.equal(2);
      expect(await stockUp.read.hasBought([1n, buyer.account.address])).to.equal(true);
      expect(await stockUp.read.hasBought([1n, creator.account.address])).to.equal(false);

      // A second call by the same creator on another stock: the same buyer
      // counts once for the creator, and once for the new call.
      const amzn = await hre.viem.deployContract("MockToken", ["Amazon", "AMZNc", 8]);
      await stockUp.write.setStock([amzn.address, FLOOR]);
      await amzn.write.mint([creator.account.address, shares("1")]);
      await stockUp.write.postCall([amzn.address, VIDEO, LINE], asCreator);
      const r2 = encodeFunctionData({
        abi: (await hre.viem.getContractAt("MockRouter", zeroAddress)).abi,
        functionName: "swap",
        args: [usdc.address, amzn.address, usd("4.95"), out, buyer.account.address],
      });
      await stockUp.write.buy([2n, usd("5"), out, r2], asBuyer);

      expect((await stockUp.read.getCall([2n])).buyers).to.equal(1);
      expect(await stockUp.read.buyersOf([creator.account.address])).to.equal(2);
    });

    it("pages through calls with their open state and the creator's balance", async () => {
      const { stockUp, nvda, creator, other, asCreator } = await loadFixture(deployWithCall);

      let [calls, open, holds] = await stockUp.read.page([1n, 50n]);
      expect(calls).to.have.lengthOf(1);
      expect(calls[0].line).to.equal(LINE);
      expect(open[0]).to.equal(true);
      expect(holds[0]).to.equal(shares("1"));

      await nvda.write.transfer([other.account.address, shares("1")], asCreator);
      [calls, open, holds] = await stockUp.read.page([0n, 50n]);
      expect(open[0]).to.equal(false);
      expect(holds[0]).to.equal(0n);
      expect(getAddress(calls[0].creator)).to.equal(getAddress(creator.account.address));

      [calls] = await stockUp.read.page([2n, 50n]);
      expect(calls).to.have.lengthOf(0);
    });
  });

  describe("close", () => {
    it("cannot close a call while the creator still holds", async () => {
      const { stockUp, asBuyer } = await loadFixture(deployWithCall);
      await expect(stockUp.write.close([1n], asBuyer)).to.be.rejectedWith("CreatorStillHolds");
    });

    it("lets anyone close a call after the creator sells, for good", async () => {
      const { stockUp, nvda, creator, buyer, other, route, asCreator, asBuyer } =
        await loadFixture(deployWithCall);

      await nvda.write.transfer([other.account.address, shares("1")], asCreator);
      await stockUp.write.close([1n], asBuyer);

      const closed = await stockUp.read.getCall([1n]);
      expect(closed.closedAt).to.equal(BigInt(await time.latest()));
      expect(await stockUp.read.openCall([creator.account.address, nvda.address])).to.equal(0n);
      expect((await stockUp.getEvents.CallClosed())[0].args.callId).to.equal(1n);

      // Buying back does not reopen the old call.
      await nvda.write.mint([creator.account.address, shares("1")]);
      expect(await stockUp.read.isOpen([1n])).to.equal(false);
      await expect(
        stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("CallIsClosed");
      await expect(stockUp.write.close([1n], asBuyer)).to.be.rejectedWith("CallIsClosed");

      // The creator posts a new call, with a new stamp.
      await time.increase(3600);
      await stockUp.write.postCall([nvda.address, VIDEO, LINE], asCreator);
      const fresh = await stockUp.read.getCall([2n]);
      expect(fresh.postedAt > closed.postedAt).to.equal(true);
      expect(await stockUp.read.openCall([creator.account.address, nvda.address])).to.equal(2n);
    });

    it("rejects an unknown call", async () => {
      const { stockUp } = await loadFixture(deploy);
      await expect(stockUp.write.close([1n])).to.be.rejectedWith("NoSuchCall");
    });
  });

  describe("buyDirect", () => {
    it("buys with no creator and no fee", async () => {
      const { stockUp, usdc, nvda, router, buyer, route, asBuyer } = await loadFixture(deploy);
      const out = shares("0.034");

      await stockUp.write.buyDirect([nvda.address, usd("5"), out, route(usd("5"), out, buyer.account.address)], asBuyer);

      expect(await usdc.read.balanceOf([router.address])).to.equal(usd("5"));
      expect(await nvda.read.balanceOf([buyer.account.address])).to.equal(out);
      expect(await usdc.read.balanceOf([stockUp.address])).to.equal(0n);

      const [bought] = await stockUp.getEvents.Bought();
      expect(bought.args.callId).to.equal(0n);
      expect(bought.args.creator).to.equal(zeroAddress);
      expect(bought.args.fee).to.equal(0n);
    });

    it("rejects a stock that is not listed", async () => {
      const { stockUp, unlisted, asBuyer } = await loadFixture(deploy);
      await expect(stockUp.write.buyDirect([unlisted.address, usd("5"), 1n, "0x"], asBuyer)).to.be.rejectedWith(
        "NotListed",
      );
    });
  });

  describe("owner", () => {
    it("keeps listing, the router and the pause to the owner", async () => {
      const { stockUp, nvda, other } = await loadFixture(deploy);
      const asOther = { account: other.account };
      await expect(stockUp.write.setStock([nvda.address, 1n], asOther)).to.be.rejectedWith(
        "OwnableUnauthorizedAccount",
      );
      await expect(stockUp.write.setRouter([other.account.address], asOther)).to.be.rejectedWith(
        "OwnableUnauthorizedAccount",
      );
      await expect(stockUp.write.pause(asOther)).to.be.rejectedWith("OwnableUnauthorizedAccount");
    });

    it("stops calls and buys while paused, but not closing", async () => {
      const { stockUp, nvda, buyer, other, route, asCreator, asBuyer } = await loadFixture(deployWithCall);
      await stockUp.write.pause();

      await expect(stockUp.write.postCall([nvda.address, VIDEO, LINE], asBuyer)).to.be.rejectedWith("EnforcedPause");
      await expect(
        stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("EnforcedPause");

      await nvda.write.transfer([other.account.address, shares("1")], asCreator);
      await stockUp.write.close([1n], asBuyer);

      await stockUp.write.unpause();
      expect(await stockUp.read.paused()).to.equal(false);
    });

    it("has a fixed 1% fee", async () => {
      const { stockUp } = await loadFixture(deploy);
      expect(await stockUp.read.FEE_BPS()).to.equal(100n);
    });

    it("emits StockSet and RouterSet, starting with the router at deployment", async () => {
      const { stockUp, nvda, router, owner } = await loadFixture(deploy);

      const [deployed] = await stockUp.getEvents.RouterSet({}, { fromBlock: 0n });
      expect(getAddress(deployed.args.router!)).to.equal(getAddress(router.address));

      await stockUp.write.setStock([nvda.address, 5n]);
      const [set] = await stockUp.getEvents.StockSet();
      expect(getAddress(set.args.stock!)).to.equal(getAddress(nvda.address));
      expect(set.args.floor).to.equal(5n);
      expect(await stockUp.read.floor([nvda.address])).to.equal(5n);

      await stockUp.write.setRouter([owner.account.address]);
      const [moved] = await stockUp.getEvents.RouterSet();
      expect(getAddress(moved.args.router!)).to.equal(getAddress(owner.account.address));
      expect(getAddress(await stockUp.read.router())).to.equal(getAddress(owner.account.address));
    });

    it("rejects the zero address for a stock, the router, or at deployment", async () => {
      const { stockUp, usdc, router, owner } = await loadFixture(deploy);
      await expect(stockUp.write.setStock([zeroAddress, FLOOR])).to.be.rejectedWith("ZeroAddress");
      await expect(stockUp.write.setRouter([zeroAddress])).to.be.rejectedWith("ZeroAddress");
      await expect(
        hre.viem.deployContract("StockUp", [zeroAddress, router.address, owner.account.address]),
      ).to.be.rejectedWith("ZeroAddress");
      await expect(
        hre.viem.deployContract("StockUp", [usdc.address, zeroAddress, owner.account.address]),
      ).to.be.rejectedWith("ZeroAddress");
      await expect(hre.viem.deployContract("StockUp", [usdc.address, router.address, zeroAddress])).to.be.rejectedWith(
        "OwnableInvalidOwner",
      );
    });

    it("hands ownership over in two steps", async () => {
      const { stockUp, nvda, owner, buyer, other } = await loadFixture(deploy);
      await stockUp.write.transferOwnership([other.account.address]);

      // Until the new owner accepts, the old one is still in charge.
      expect(getAddress(await stockUp.read.owner())).to.equal(getAddress(owner.account.address));
      expect(getAddress(await stockUp.read.pendingOwner())).to.equal(getAddress(other.account.address));
      await expect(stockUp.write.acceptOwnership({ account: buyer.account })).to.be.rejectedWith(
        "OwnableUnauthorizedAccount",
      );

      await stockUp.write.acceptOwnership({ account: other.account });
      expect(getAddress(await stockUp.read.owner())).to.equal(getAddress(other.account.address));
      await expect(stockUp.write.setStock([nvda.address, 1n])).to.be.rejectedWith("OwnableUnauthorizedAccount");
      await stockUp.write.setStock([nvda.address, 1n], { account: other.account });
    });

    it("keeps unpause to the owner and rejects pausing twice or unpausing when running", async () => {
      const { stockUp, other } = await loadFixture(deploy);
      await expect(stockUp.write.unpause()).to.be.rejectedWith("ExpectedPause");
      await stockUp.write.pause();
      await expect(stockUp.write.pause()).to.be.rejectedWith("EnforcedPause");
      await expect(stockUp.write.unpause({ account: other.account })).to.be.rejectedWith(
        "OwnableUnauthorizedAccount",
      );
      await stockUp.write.unpause();
    });

    it("sends buys to the new router after setRouter", async () => {
      const { stockUp, usdc, nvda, router, buyer, asBuyer } = await loadFixture(deployWithCall);
      const router2 = await hre.viem.deployContract("MockRouter");
      await stockUp.write.setRouter([router2.address]);

      const out = shares("0.034");
      const r = encodeFunctionData({
        abi: router2.abi,
        functionName: "swap",
        args: [usdc.address, nvda.address, usd("4.95"), out, buyer.account.address],
      });
      await stockUp.write.buy([1n, usd("5"), out, r], asBuyer);

      expect(await usdc.read.balanceOf([router2.address])).to.equal(usd("4.95"));
      expect(await usdc.read.balanceOf([router.address])).to.equal(0n);
      expect(await usdc.read.allowance([stockUp.address, router2.address])).to.equal(0n);
    });
  });

  describe("postCall, more", () => {
    it("counts the line in bytes, not characters", async () => {
      const { stockUp, nvda, asCreator } = await loadFixture(deploy);
      // "é" is two bytes in UTF-8: 71 of them is 71 characters but 142 bytes.
      await expect(stockUp.write.postCall([nvda.address, VIDEO, "é".repeat(71)], asCreator)).to.be.rejectedWith(
        "LineTooLong",
      );
      await stockUp.write.postCall([nvda.address, VIDEO, "é".repeat(70)], asCreator);
      expect((await stockUp.read.getCall([1n])).line).to.equal("é".repeat(70));
    });

    it("accepts an empty line and no video", async () => {
      const { stockUp, nvda, asCreator } = await loadFixture(deploy);
      const zero = `0x${"00".repeat(32)}` as const;
      await stockUp.write.postCall([nvda.address, zero, ""], asCreator);
      const call = await stockUp.read.getCall([1n]);
      expect(call.video).to.equal(zero);
      expect(call.line).to.equal("");
    });

    it("emits CallPosted with the creator and the stock", async () => {
      const { stockUp, nvda, creator, asCreator } = await loadFixture(deploy);
      await stockUp.write.postCall([nvda.address, VIDEO, LINE], asCreator);
      const [posted] = await stockUp.getEvents.CallPosted();
      expect(posted.args.callId).to.equal(1n);
      expect(getAddress(posted.args.creator!)).to.equal(getAddress(creator.account.address));
      expect(getAddress(posted.args.stock!)).to.equal(getAddress(nvda.address));
      expect(posted.args.video).to.equal(VIDEO);
      expect(posted.args.line).to.equal(LINE);
    });

    it("rejects getCall for id 0 and for an id past the last call", async () => {
      const { stockUp } = await loadFixture(deployWithCall);
      await expect(stockUp.read.getCall([0n])).to.be.rejectedWith("NoSuchCall");
      await expect(stockUp.read.getCall([2n])).to.be.rejectedWith("NoSuchCall");
      expect(await stockUp.read.isOpen([0n])).to.equal(false);
      expect(await stockUp.read.isOpen([2n])).to.equal(false);
    });
  });

  describe("fee rounding", () => {
    it("rounds the fee down and sends every other unit to the swap, for the smallest, odd and large amounts", async () => {
      const { stockUp, usdc, router, creator, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await usdc.write.mint([buyer.account.address, usd("3000000000")]);
      await usdc.write.approve([stockUp.address, maxUint256], asBuyer);

      const one = usd("1");
      const amounts = [one, one + 1n, one + 99n, one + 100n, one + 101n, one + 199n, 12_345_678n, usd("5") + 1n, usd("1000000000") + 99n];
      for (const usdcIn of amounts) {
        const fee = (usdcIn * 100n) / 10_000n;
        const buyerBefore = await usdc.read.balanceOf([buyer.account.address]);
        const creatorBefore = await usdc.read.balanceOf([creator.account.address]);
        const routerBefore = await usdc.read.balanceOf([router.address]);

        await stockUp.write.buy([1n, usdcIn, 1n, route(usdcIn - fee, 1n, buyer.account.address)], asBuyer);

        const toCreator = (await usdc.read.balanceOf([creator.account.address])) - creatorBefore;
        const toRouter = (await usdc.read.balanceOf([router.address])) - routerBefore;
        const fromBuyer = buyerBefore - (await usdc.read.balanceOf([buyer.account.address]));
        expect(toCreator, `fee on ${usdcIn}`).to.equal(fee);
        expect(toCreator, `fee on ${usdcIn}`).to.satisfy((f: bigint) => f >= usd("0.01"));
        expect(toRouter, `swap on ${usdcIn}`).to.equal(usdcIn - fee);
        expect(fromBuyer, `paid on ${usdcIn}`).to.equal(usdcIn);
        expect(await usdc.read.balanceOf([stockUp.address])).to.equal(0n);

        const [bought] = await stockUp.getEvents.Bought();
        expect(bought.args.usdcIn).to.equal(usdcIn);
        expect(bought.args.fee).to.equal(fee);
      }
    });

    it("adds up fee, swap and refund to exactly what the buyer put in", async () => {
      const { stockUp, usdc, router, creator, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await usdc.write.mint([buyer.account.address, usd("1000")]);
      await usdc.write.approve([stockUp.address, maxUint256], asBuyer);

      for (const usdcIn of [usd("4"), usd("4") + 99n, usd("4") + 101n, 12_345_678n, usd("777.77")]) {
        const fee = usdcIn / 100n;
        const spent = (usdcIn - fee) / 3n; // the router spends a third of what it may (still >= 1 USDC)
        const buyerBefore = await usdc.read.balanceOf([buyer.account.address]);
        const creatorBefore = await usdc.read.balanceOf([creator.account.address]);
        const routerBefore = await usdc.read.balanceOf([router.address]);

        await stockUp.write.buy([1n, usdcIn, 1n, route(spent, 1n, buyer.account.address)], asBuyer);

        const toCreator = (await usdc.read.balanceOf([creator.account.address])) - creatorBefore;
        const toRouter = (await usdc.read.balanceOf([router.address])) - routerBefore;
        const fromBuyer = buyerBefore - (await usdc.read.balanceOf([buyer.account.address]));
        const refund = usdcIn - fromBuyer;
        expect(toCreator).to.equal(fee);
        expect(toRouter).to.equal(spent);
        expect(toCreator + toRouter + refund).to.equal(usdcIn);
        expect(await usdc.read.balanceOf([stockUp.address])).to.equal(0n);
      }
    });

    it("lets the router pull no more than the amount after the fee", async () => {
      const { stockUp, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await expect(
        stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95") + 1n, 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("SwapFailed");
    });

    it("leaves USDC already sitting in the contract alone, and does not hand it to the buyer", async () => {
      const { stockUp, usdc, buyer, other, route, asBuyer } = await loadFixture(deployWithCall);
      await usdc.write.mint([other.account.address, usd("10")]);
      await usdc.write.transfer([stockUp.address, usd("10")], { account: other.account });

      // The router cannot reach the stray USDC through the approval.
      await expect(
        stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95") + 1n, 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("SwapFailed");

      // A partial spend refunds only the buyer's own unspent USDC.
      await stockUp.write.buy([1n, usd("5"), 1n, route(usd("4"), 1n, buyer.account.address)], asBuyer);
      expect(await usdc.read.balanceOf([buyer.account.address])).to.equal(usd("95.95"));
      expect(await usdc.read.balanceOf([stockUp.address])).to.equal(usd("10"));
    });

    it("gives a creator buying through their own call the fee back, without counting them", async () => {
      const { stockUp, usdc, nvda, creator, route, asCreator } = await loadFixture(deployWithCall);
      await usdc.write.mint([creator.account.address, usd("10")]);
      await usdc.write.approve([stockUp.address, usd("10")], asCreator);
      const out = shares("0.034");

      await stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, creator.account.address)], asCreator);

      // 10 in, 5 spent, 0.05 of it came straight back as the fee.
      expect(await usdc.read.balanceOf([creator.account.address])).to.equal(usd("5.05"));
      expect(await nvda.read.balanceOf([creator.account.address])).to.equal(shares("1") + out);
      const call = await stockUp.read.getCall([1n]);
      expect(call.buyers).to.equal(0);
      expect(call.usdcIn).to.equal(0n);
    });
  });

  describe("re-entry", () => {
    // MockRouter cannot call back, so these point the router at StockUp
    // itself: the route then runs as a call from StockUp into StockUp while
    // the outer buy is still under way.
    it("stops a route that calls back into buy", async () => {
      const { stockUp, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      const inner = encodeFunctionData({
        abi: stockUp.abi,
        functionName: "buy",
        args: [1n, usd("1"), 1n, route(usd("0.99"), 1n, buyer.account.address)],
      });
      await stockUp.write.setRouter([stockUp.address]);
      await expect(stockUp.write.buy([1n, usd("5"), 1n, inner], asBuyer)).to.be.rejectedWith("SwapFailed");
    });

    it("stops a route that calls back into buyDirect", async () => {
      const { stockUp, nvda, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      const inner = encodeFunctionData({
        abi: stockUp.abi,
        functionName: "buyDirect",
        args: [nvda.address, usd("1"), 1n, route(usd("1"), 1n, buyer.account.address)],
      });
      await stockUp.write.setRouter([stockUp.address]);
      await expect(stockUp.write.buyDirect([nvda.address, usd("5"), 1n, inner], asBuyer)).to.be.rejectedWith(
        "SwapFailed",
      );
      await expect(stockUp.write.buy([1n, usd("5"), 1n, inner], asBuyer)).to.be.rejectedWith("SwapFailed");
    });

    it("lets a route call close, which is unguarded, but the buy still fails with no stock and nothing sticks", async () => {
      const { stockUp, usdc, nvda, buyer, other, asCreator, asBuyer } = await loadFixture(deployWithCall);
      await nvda.write.transfer([other.account.address, shares("1")], asCreator);
      const inner = encodeFunctionData({ abi: stockUp.abi, functionName: "close", args: [1n] });
      await stockUp.write.setRouter([stockUp.address]);

      // The inner close goes through (no SwapFailed), then the missing stock
      // reverts the whole buy, close included.
      await expect(stockUp.write.buyDirect([nvda.address, usd("5"), 1n, inner], asBuyer)).to.be.rejectedWith(
        "TooLittleStock",
      );
      expect((await stockUp.read.getCall([1n])).closedAt).to.equal(0n);
      expect(await usdc.read.balanceOf([buyer.account.address])).to.equal(usd("100"));
    });
  });

  describe("floor changes", () => {
    it("raising the floor above the creator's holding stops buys and lets anyone close the call for good", async () => {
      const { stockUp, nvda, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await stockUp.write.setStock([nvda.address, shares("2")]);

      expect(await stockUp.read.isOpen([1n])).to.equal(false);
      await expect(
        stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BelowFloor");
      await stockUp.write.close([1n], asBuyer);

      // Putting the floor back does not reopen a closed call.
      await stockUp.write.setStock([nvda.address, FLOOR]);
      expect(await stockUp.read.isOpen([1n])).to.equal(false);
      await expect(
        stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("CallIsClosed");
    });

    it("lets buys through again if the floor comes back down before anyone closes the call", async () => {
      const { stockUp, nvda, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await stockUp.write.setStock([nvda.address, shares("2")]);
      expect(await stockUp.read.isOpen([1n])).to.equal(false);

      await stockUp.write.setStock([nvda.address, FLOOR]);
      expect(await stockUp.read.isOpen([1n])).to.equal(true);
      await stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer);
    });

    it("lowering the floor lets a creator who dipped under the old one take buys again", async () => {
      const { stockUp, nvda, buyer, other, route, asCreator, asBuyer } = await loadFixture(deployWithCall);
      await nvda.write.transfer([other.account.address, shares("1") - FLOOR + 1n], asCreator);
      expect(await stockUp.read.isOpen([1n])).to.equal(false);

      await stockUp.write.setStock([nvda.address, FLOOR - 1n]);
      expect(await stockUp.read.isOpen([1n])).to.equal(true);
      await expect(stockUp.write.close([1n], asBuyer)).to.be.rejectedWith("CreatorStillHolds");
      await stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer);
    });

    it("applies a new floor to new calls", async () => {
      const { stockUp, nvda, buyer, asBuyer } = await loadFixture(deploy);
      await nvda.write.mint([buyer.account.address, FLOOR]);
      await stockUp.write.setStock([nvda.address, FLOOR + 1n]);
      await expect(stockUp.write.postCall([nvda.address, VIDEO, LINE], asBuyer)).to.be.rejectedWith("BelowFloor");
      await stockUp.write.setStock([nvda.address, FLOOR]);
      await stockUp.write.postCall([nvda.address, VIDEO, LINE], asBuyer);
    });

    it("delisting stops buys but lets nobody close the calls, and relisting brings them back", async () => {
      const { stockUp, nvda, buyer, other, asBuyer } = await loadFixture(deployWithCall);
      await nvda.write.mint([buyer.account.address, shares("1")]);
      await stockUp.write.postCall([nvda.address, VIDEO, LINE], asBuyer);

      await stockUp.write.setStock([nvda.address, 0n]);
      expect(await stockUp.read.isOpen([1n])).to.equal(false);
      await expect(stockUp.write.close([1n], { account: other.account })).to.be.rejectedWith("NotListed");
      await expect(stockUp.write.close([2n], { account: other.account })).to.be.rejectedWith("NotListed");

      await stockUp.write.setStock([nvda.address, FLOOR]);
      expect(await stockUp.read.isOpen([1n])).to.equal(true);
      expect(await stockUp.read.isOpen([2n])).to.equal(true);
    });

    it("records a buy larger than 128 bits by reverting, never by wrapping", async () => {
      const { stockUp, usdc, buyer, asBuyer } = await loadFixture(deployWithCall);
      const huge = 2n ** 128n + 500n;
      await usdc.write.mint([buyer.account.address, huge]);
      await usdc.write.approve([stockUp.address, huge], asBuyer);
      await expect(stockUp.write.buy([1n, huge, 0n, "0x"], asBuyer)).to.be.rejectedWith("SafeCastOverflowedUintDowncast");
    });
  });

  describe("close, more", () => {
    it("emits CallClosed with the creator and the stock", async () => {
      const { stockUp, nvda, creator, other, asCreator } = await loadFixture(deployWithCall);
      await nvda.write.transfer([other.account.address, shares("1")], asCreator);
      await stockUp.write.close([1n], { account: other.account });
      const [closed] = await stockUp.getEvents.CallClosed();
      expect(closed.args.callId).to.equal(1n);
      expect(getAddress(closed.args.creator!)).to.equal(getAddress(creator.account.address));
      expect(getAddress(closed.args.stock!)).to.equal(getAddress(nvda.address));
    });

    it("lets the creator close their own call after selling", async () => {
      const { stockUp, nvda, other, asCreator } = await loadFixture(deployWithCall);
      await nvda.write.transfer([other.account.address, shares("1")], asCreator);
      await stockUp.write.close([1n], asCreator);
      expect(await stockUp.read.isOpen([1n])).to.equal(false);
    });

    it("takes buys on a new call after the old one closed, while the old one stays shut", async () => {
      const { stockUp, nvda, creator, buyer, other, route, asCreator, asBuyer } = await loadFixture(deployWithCall);
      const out = shares("0.034");
      await stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, buyer.account.address)], asBuyer);

      await nvda.write.transfer([other.account.address, shares("1")], asCreator);
      await stockUp.write.close([1n], asBuyer);
      await nvda.write.mint([creator.account.address, FLOOR]);

      const newVideo = `0x${"cd".repeat(32)}` as const;
      await stockUp.write.postCall([nvda.address, newVideo, "Back in."], asCreator);
      const [posted] = await stockUp.getEvents.CallPosted();
      expect(posted.args.callId).to.equal(2n);

      await stockUp.write.buy([2n, usd("5"), out, route(usd("4.95"), out, buyer.account.address)], asBuyer);
      const fresh = await stockUp.read.getCall([2n]);
      expect(fresh.video).to.equal(newVideo);
      expect(fresh.buyers).to.equal(1);
      expect(fresh.usdcIn).to.equal(usd("5"));
      // The same buyer already counted for this creator through the old call.
      expect(await stockUp.read.buyersOf([creator.account.address])).to.equal(1);
      expect((await stockUp.read.getCall([1n])).usdcIn).to.equal(usd("5"));
      await expect(
        stockUp.write.buy([1n, usd("5"), out, route(usd("4.95"), out, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("CallIsClosed");
    });
  });

  describe("buyDirect, more", () => {
    it("refunds USDC the router did not spend", async () => {
      const { stockUp, usdc, nvda, buyer, route, asBuyer } = await loadFixture(deploy);
      const out = shares("0.03");
      await stockUp.write.buyDirect([nvda.address, usd("5"), out, route(usd("4"), out, buyer.account.address)], asBuyer);
      expect(await usdc.read.balanceOf([buyer.account.address])).to.equal(usd("96"));
      expect(await usdc.read.balanceOf([stockUp.address])).to.equal(0n);
      const [bought] = await stockUp.getEvents.Bought();
      expect(bought.args.usdcIn).to.equal(usd("4"));
      await expect(
        stockUp.write.buyDirect([nvda.address, usd("5"), out, route(usd("0.50"), out, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BuyTooSmall");
    });

    it("fails below the buyer's minimum, to the wrong recipient, or for zero", async () => {
      const { stockUp, nvda, buyer, other, route, asBuyer } = await loadFixture(deploy);
      const out = shares("0.034");
      await expect(
        stockUp.write.buyDirect([nvda.address, usd("5"), out + 1n, route(usd("5"), out, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("TooLittleStock");
      await expect(
        stockUp.write.buyDirect([nvda.address, usd("5"), 1n, route(usd("5"), out, other.account.address)], asBuyer),
      ).to.be.rejectedWith("TooLittleStock");
      await expect(
        stockUp.write.buyDirect([nvda.address, 0n, 1n, route(0n, out, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BuyTooSmall");
      await expect(
        stockUp.write.buyDirect([nvda.address, usd("1") - 1n, 1n, route(usd("1") - 1n, out, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("BuyTooSmall");
    });

    it("fails with a minimum of zero if no stock arrives", async () => {
      const { stockUp, nvda, buyer, route, asBuyer } = await loadFixture(deploy);
      await expect(
        stockUp.write.buyDirect([nvda.address, usd("5"), 0n, route(usd("5"), 0n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("TooLittleStock");
    });

    it("fails if the router call fails, or while paused", async () => {
      const { stockUp, nvda, router, buyer, route, asBuyer } = await loadFixture(deploy);
      const bad = encodeFunctionData({ abi: router.abi, functionName: "fail" });
      await expect(stockUp.write.buyDirect([nvda.address, usd("5"), 1n, bad], asBuyer)).to.be.rejectedWith(
        "SwapFailed",
      );
      await stockUp.write.pause();
      await expect(
        stockUp.write.buyDirect([nvda.address, usd("5"), 1n, route(usd("5"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("EnforcedPause");
    });

    it("emits Bought with the stock, the buyer and the amounts", async () => {
      const { stockUp, nvda, buyer, route, asBuyer } = await loadFixture(deploy);
      const out = shares("0.034");
      await stockUp.write.buyDirect([nvda.address, usd("5"), out, route(usd("5"), out, buyer.account.address)], asBuyer);
      const [bought] = await stockUp.getEvents.Bought();
      expect(getAddress(bought.args.stock!)).to.equal(getAddress(nvda.address));
      expect(getAddress(bought.args.buyer!)).to.equal(getAddress(buyer.account.address));
      expect(bought.args.usdcIn).to.equal(usd("5"));
      expect(bought.args.stockOut).to.equal(out);
    });

    it("leaves calls and buyer counts untouched", async () => {
      const { stockUp, nvda, creator, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await stockUp.write.buyDirect([nvda.address, usd("5"), 1n, route(usd("5"), 1n, buyer.account.address)], asBuyer);
      const call = await stockUp.read.getCall([1n]);
      expect(call.buyers).to.equal(0);
      expect(call.usdcIn).to.equal(0n);
      expect(await stockUp.read.buyersOf([creator.account.address])).to.equal(0);
    });
  });

  describe("buy, more", () => {
    it("emits Bought with the stock", async () => {
      const { stockUp, nvda, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await stockUp.write.buy([1n, usd("5"), 1n, route(usd("4.95"), 1n, buyer.account.address)], asBuyer);
      const [bought] = await stockUp.getEvents.Bought();
      expect(getAddress(bought.args.stock!)).to.equal(getAddress(nvda.address));
    });

    it("fails with a minimum of zero if no stock arrives", async () => {
      const { stockUp, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await expect(
        stockUp.write.buy([1n, usd("5"), 0n, route(usd("4.95"), 0n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("TooLittleStock");
    });

    it("fails if the buyer has not approved enough USDC, and pays no fee", async () => {
      const { stockUp, usdc, creator, buyer, route, asBuyer } = await loadFixture(deployWithCall);
      await expect(
        stockUp.write.buy([1n, usd("101"), 1n, route(usd("99.99"), 1n, buyer.account.address)], asBuyer),
      ).to.be.rejectedWith("ERC20InsufficientAllowance");
      expect(await usdc.read.balanceOf([creator.account.address])).to.equal(0n);
    });
  });

  describe("page, more", () => {
    async function deployWithThreeCalls() {
      const f = await deployWithCall();
      for (const who of [f.buyer, f.other]) {
        await f.nvda.write.mint([who.account.address, FLOOR]);
        await f.stockUp.write.postCall([f.nvda.address, VIDEO, `call by ${who.account.address}`], {
          account: who.account,
        });
      }
      return f;
    }

    it("returns nothing for a count of zero", async () => {
      const { stockUp } = await loadFixture(deployWithThreeCalls);
      const [calls, open, holds] = await stockUp.read.page([1n, 0n]);
      expect(calls).to.have.lengthOf(0);
      expect(open).to.have.lengthOf(0);
      expect(holds).to.have.lengthOf(0);
    });

    it("returns nothing from beyond the end, even from the largest id", async () => {
      const { stockUp } = await loadFixture(deployWithThreeCalls);
      expect((await stockUp.read.page([4n, 10n]))[0]).to.have.lengthOf(0);
      expect((await stockUp.read.page([maxUint256, maxUint256]))[0]).to.have.lengthOf(0);
    });

    it("returns nothing when there are no calls yet", async () => {
      const { stockUp } = await loadFixture(deploy);
      expect((await stockUp.read.page([0n, 10n]))[0]).to.have.lengthOf(0);
      expect((await stockUp.read.page([1n, maxUint256]))[0]).to.have.lengthOf(0);
    });

    it("cuts a count that runs past the end, and starts mid-way", async () => {
      const { stockUp, buyer, other } = await loadFixture(deployWithThreeCalls);
      let [calls] = await stockUp.read.page([1n, maxUint256]);
      expect(calls).to.have.lengthOf(3);

      [calls] = await stockUp.read.page([2n, 1n]);
      expect(calls).to.have.lengthOf(1);
      expect(getAddress(calls[0].creator)).to.equal(getAddress(buyer.account.address));

      [calls] = await stockUp.read.page([3n, 5n]);
      expect(calls).to.have.lengthOf(1);
      expect(getAddress(calls[0].creator)).to.equal(getAddress(other.account.address));
    });

    it("shows a closed call as not open, even after its creator buys back", async () => {
      const { stockUp, nvda, buyer, other } = await loadFixture(deployWithThreeCalls);
      await nvda.write.transfer([other.account.address, FLOOR], { account: buyer.account });
      await stockUp.write.close([2n]);
      await nvda.write.transfer([buyer.account.address, FLOOR], { account: other.account });

      const [calls, open, holds] = await stockUp.read.page([1n, 3n]);
      expect(open).to.deep.equal([true, false, true]);
      expect(holds[1]).to.equal(FLOOR);
      expect(calls[1].closedAt > 0n).to.equal(true);
    });
  });
});

describe("GuestDesk", () => {
  it("gives a guest test dollars and the gas sent with the call", async () => {
    const [sponsor, , , guest] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();
    const usdc = await hre.viem.deployContract("MockToken", ["USD Coin", "USDC", 6]);
    const desk = await hre.viem.deployContract("GuestDesk", [usdc.address]);

    const before = await publicClient.getBalance({ address: guest.account.address });
    await desk.write.welcome([guest.account.address, usd("100")], { account: sponsor.account, value: 1234n });

    expect(await usdc.read.balanceOf([guest.account.address])).to.equal(usd("100"));
    expect((await publicClient.getBalance({ address: guest.account.address })) - before).to.equal(1234n);
  });

  it("can give dollars alone, or gas alone", async () => {
    const [sponsor, , , guest] = await hre.viem.getWalletClients();
    const publicClient = await hre.viem.getPublicClient();
    const usdc = await hre.viem.deployContract("MockToken", ["USD Coin", "USDC", 6]);
    const desk = await hre.viem.deployContract("GuestDesk", [usdc.address]);

    await desk.write.welcome([guest.account.address, usd("20")], { account: sponsor.account });
    expect(await usdc.read.balanceOf([guest.account.address])).to.equal(usd("20"));

    const before = await publicClient.getBalance({ address: guest.account.address });
    await desk.write.welcome([guest.account.address, 0n], { account: sponsor.account, value: 99n });
    expect(await usdc.read.balanceOf([guest.account.address])).to.equal(usd("20"));
    expect((await publicClient.getBalance({ address: guest.account.address })) - before).to.equal(99n);
  });

  async function deployDesk() {
    const [sponsor, , stranger, guest] = await hre.viem.getWalletClients();
    const usdc = await hre.viem.deployContract("MockToken", ["USD Coin", "USDC", 6]);
    const desk = await hre.viem.deployContract("GuestDesk", [usdc.address]);
    const router = await hre.viem.deployContract("MockRouter");
    return { sponsor, stranger, guest, usdc, desk, router };
  }

  it("lets any wallet call it, not only the sponsor", async () => {
    const { stranger, guest, usdc, desk } = await loadFixture(deployDesk);
    await desk.write.welcome([guest.account.address, usd("5")], { account: stranger.account });
    expect(await usdc.read.balanceOf([guest.account.address])).to.equal(usd("5"));
  });

  it("has no cap on the amount and adds up repeat calls for the same guest", async () => {
    const { sponsor, guest, usdc, desk } = await loadFixture(deployDesk);
    const publicClient = await hre.viem.getPublicClient();
    const before = await publicClient.getBalance({ address: guest.account.address });

    await desk.write.welcome([guest.account.address, usd("1000000000")], { account: sponsor.account, value: 5n });
    await desk.write.welcome([guest.account.address, usd("1")], { account: sponsor.account, value: 7n });

    expect(await usdc.read.balanceOf([guest.account.address])).to.equal(usd("1000000001"));
    expect((await publicClient.getBalance({ address: guest.account.address })) - before).to.equal(12n);
  });

  it("does nothing when given no dollars and no gas", async () => {
    const { sponsor, guest, usdc, desk } = await loadFixture(deployDesk);
    await desk.write.welcome([guest.account.address, 0n], { account: sponsor.account });
    expect(await usdc.read.balanceOf([guest.account.address])).to.equal(0n);
  });

  it("keeps no ETH and no dollars itself", async () => {
    const { sponsor, guest, usdc, desk } = await loadFixture(deployDesk);
    const publicClient = await hre.viem.getPublicClient();
    await desk.write.welcome([guest.account.address, usd("100")], { account: sponsor.account, value: 1234n });
    expect(await publicClient.getBalance({ address: desk.address })).to.equal(0n);
    expect(await usdc.read.balanceOf([desk.address])).to.equal(0n);
  });

  it("fails as a whole, dollars included, when the guest cannot take ETH", async () => {
    const { sponsor, usdc, desk, router } = await loadFixture(deployDesk);
    // MockRouter has no receive function, so sending it ETH fails.
    await expect(
      desk.write.welcome([router.address, usd("100")], { account: sponsor.account, value: 1n }),
    ).to.be.rejectedWith("gas not delivered");
    expect(await usdc.read.balanceOf([router.address])).to.equal(0n);

    // With no ETH sent, the same address gets its dollars.
    await desk.write.welcome([router.address, usd("100")], { account: sponsor.account });
    expect(await usdc.read.balanceOf([router.address])).to.equal(usd("100"));
  });

  it("rejects dollars for the zero address", async () => {
    const { sponsor, desk } = await loadFixture(deployDesk);
    await expect(desk.write.welcome([zeroAddress, usd("1")], { account: sponsor.account })).to.be.rejectedWith(
      "ERC20InvalidReceiver",
    );
  });
});
