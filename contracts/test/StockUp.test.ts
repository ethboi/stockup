import { loadFixture, time } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { expect } from "chai";
import hre from "hardhat";
import { encodeFunctionData, getAddress, parseUnits, zeroAddress } from "viem";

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

      // 5.00 in, 0.05 fee, 4.00 spent, 0.95 back.
      expect(await usdc.read.balanceOf([buyer.account.address])).to.equal(usd("95.95"));
      expect(await usdc.read.balanceOf([stockUp.address])).to.equal(0n);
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
      await expect(stockUp.write.buy([1n, 0n, 1n, r], asBuyer)).to.be.rejectedWith("ZeroAmount");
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
      expect(call.usdcIn).to.equal(usd("20"));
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
});
