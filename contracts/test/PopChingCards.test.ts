import { loadFixture } from "@nomicfoundation/hardhat-toolbox-viem/network-helpers";
import { expect } from "chai";
import hre from "hardhat";
import { encodeFunctionData, getAddress, parseUnits, zeroAddress } from "viem";

const usd = (n: string) => parseUnits(n, 6);
const shares = (n: string) => parseUnits(n, 8);

const FLOOR = shares("0.07");
const VIDEO = `0x${"ab".repeat(32)}` as const;
const BASE = "https://app.popching.com/api/cards/";

async function deploy() {
  const [owner, creator, buyer, other, second] = await hre.viem.getWalletClients();

  const usdc = await hre.viem.deployContract("MockToken", ["USD Coin", "USDC", 6]);
  const nvda = await hre.viem.deployContract("MockToken", ["NVIDIA", "NVDAc", 8]);
  const router = await hre.viem.deployContract("MockRouter");
  const stockUp = await hre.viem.deployContract("StockUp", [usdc.address, router.address, owner.account.address]);
  const cards = await hre.viem.deployContract("PopChingCards", [stockUp.address, BASE, owner.account.address]);

  await stockUp.write.setStock([nvda.address, FLOOR]);
  await nvda.write.mint([creator.account.address, shares("1")]);
  await stockUp.write.postCall([nvda.address, VIDEO, "Holding through earnings."], { account: creator.account });

  // A $5 buy through call 1, as `who`.
  const buy = async (who: typeof buyer) => {
    await usdc.write.mint([who.account.address, usd("5")]);
    await usdc.write.approve([stockUp.address, usd("5")], { account: who.account });
    const out = shares("0.034");
    const route = encodeFunctionData({
      abi: router.abi,
      functionName: "swap",
      args: [usdc.address, nvda.address, usd("4.95"), out, who.account.address],
    });
    await stockUp.write.buy([1n, usd("5"), out, route], { account: who.account });
  };

  return { owner, creator, buyer, other, second, stockUp, cards, nvda, buy };
}

describe("PopChingCards", () => {
  it("lets a wallet that bought through a call collect its card, once", async () => {
    const { cards, buyer, creator, buy } = await loadFixture(deploy);
    expect(await cards.read.canCollect([1n, buyer.account.address])).to.equal(false);
    await buy(buyer);
    expect(await cards.read.canCollect([1n, buyer.account.address])).to.equal(true);

    await cards.write.collect([1n], { account: buyer.account });

    expect(await cards.read.balanceOf([buyer.account.address, 1n])).to.equal(1n);
    expect(await cards.read.collected([1n])).to.equal(1);
    expect(await cards.read.editionOf([1n, buyer.account.address])).to.equal(1);
    expect(await cards.read.canCollect([1n, buyer.account.address])).to.equal(false);

    const [event] = await cards.getEvents.Collected();
    expect(event.args.callId).to.equal(1n);
    expect(getAddress(event.args.collector!)).to.equal(getAddress(buyer.account.address));
    expect(getAddress(event.args.creator!)).to.equal(getAddress(creator.account.address));
    expect(event.args.edition).to.equal(1);

    await expect(cards.write.collect([1n], { account: buyer.account })).to.be.rejectedWith("AlreadyCollected");
  });

  it("numbers editions in the order wallets collect", async () => {
    const { cards, buyer, second, buy } = await loadFixture(deploy);
    await buy(buyer);
    await buy(second);
    await cards.write.collect([1n], { account: second.account });
    await cards.write.collect([1n], { account: buyer.account });
    expect(await cards.read.editionOf([1n, second.account.address])).to.equal(1);
    expect(await cards.read.editionOf([1n, buyer.account.address])).to.equal(2);
    expect(await cards.read.collected([1n])).to.equal(2);
  });

  it("lets the creator collect their own card without buying", async () => {
    const { cards, creator } = await loadFixture(deploy);
    expect(await cards.read.canCollect([1n, creator.account.address])).to.equal(true);
    await cards.write.collect([1n], { account: creator.account });
    expect(await cards.read.balanceOf([creator.account.address, 1n])).to.equal(1n);
  });

  it("turns away a wallet that never bought through the call", async () => {
    const { cards, other } = await loadFixture(deploy);
    await expect(cards.write.collect([1n], { account: other.account })).to.be.rejectedWith("NotABuyer");
  });

  it("turns away a call that does not exist", async () => {
    const { cards, buyer } = await loadFixture(deploy);
    await expect(cards.write.collect([9n], { account: buyer.account })).to.be.rejectedWith("NoSuchCall");
    expect(await cards.read.canCollect([9n, buyer.account.address])).to.equal(false);
  });

  it("still lets a buyer collect after the creator sells and the call closes", async () => {
    const { cards, stockUp, nvda, creator, buyer, other, buy } = await loadFixture(deploy);
    await buy(buyer);
    await nvda.write.transfer([other.account.address, shares("1")], { account: creator.account });
    await stockUp.write.close([1n], { account: other.account });
    await cards.write.collect([1n], { account: buyer.account });
    expect(await cards.read.balanceOf([buyer.account.address, 1n])).to.equal(1n);
  });

  it("keeps the edition with the collector when the card is passed on", async () => {
    const { cards, buyer, other, buy } = await loadFixture(deploy);
    await buy(buyer);
    await cards.write.collect([1n], { account: buyer.account });
    await cards.write.safeTransferFrom([buyer.account.address, other.account.address, 1n, 1n, "0x"], {
      account: buyer.account,
    });
    expect(await cards.read.balanceOf([other.account.address, 1n])).to.equal(1n);
    expect(await cards.read.editionOf([1n, buyer.account.address])).to.equal(1);
    // The new holder never bought through the call, so cannot collect one of their own.
    await expect(cards.write.collect([1n], { account: other.account })).to.be.rejectedWith("NotABuyer");
    // And the buyer who passed theirs on cannot collect a second.
    await expect(cards.write.collect([1n], { account: buyer.account })).to.be.rejectedWith("AlreadyCollected");
  });

  it("points each card at its metadata, and only the owner can move that", async () => {
    const { cards, other } = await loadFixture(deploy);
    expect(await cards.read.uri([12n])).to.equal(`${BASE}12`);
    expect(await cards.read.name()).to.equal("PopChing Cards");
    expect(await cards.read.symbol()).to.equal("POPCARD");
    await expect(cards.write.setBaseURI(["https://elsewhere/"], { account: other.account })).to.be.rejectedWith(
      "OwnableUnauthorizedAccount",
    );
    await cards.write.setBaseURI(["https://elsewhere/"]);
    expect(await cards.read.uri([1n])).to.equal("https://elsewhere/1");
  });

  it("rejects the zero address for StockUp at deployment", async () => {
    const [owner] = await hre.viem.getWalletClients();
    await expect(
      hre.viem.deployContract("PopChingCards", [zeroAddress, BASE, owner.account.address]),
    ).to.be.rejectedWith("ZeroAddress");
  });
});
