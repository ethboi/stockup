# PopChing Stocks Maxxing application draft

Prepared on 24 November 2026. This application has **not been submitted**.

Official application: https://docs.google.com/forms/d/e/1FAIpQLSeS8uKavZzuH9-vB6bq3oaOsnxTDsrcLtekLBipzW-9x2A3HQ/viewform

The linked form is titled “Stocks Maxxing | Application Form” and requires Google sign-in. Its first section accepts a product URL, so the live testnet app can be used here. This application should not be represented as completion of the final competition submission: the official rules also require a public video-demo post on X tagging @buildonbase and its inclusion in the submission process.

## Application answers

| Field | Proposed answer |
| --- | --- |
| Project name | PopChing |
| Full name | Enter the entrant's full name |
| Email address | Enter the entrant's contact email |
| X Handle | Enter the entrant's X handle |
| Current stage | Prototype — publicly accessible on Base Sepolia |
| Does your project have a token? | No native project token. The prototype includes ERC-1155 collectible cards. |
| Entry type | Build New |
| Intended Base track | Programmable Stock Markets |
| Launch partners | None, unless the entrant chooses a partner |
| Product or demo URL | https://app.popching.com |
| Partner data sharing consent | No by default; entrant may choose otherwise |

### Describe your project in one or two sentences

PopChing is a short-video app for tokenized stocks where viewers buy through creators' clips and each purchase checks that the creator's wallet still holds the stock. The public Base Sepolia prototype delivers stand-in stock tokens directly to the buyer, pays a fixed 1% referral fee to the creator, and lets visitors try the flow with a guest wallet and test funds.

### What support is most valuable for you

Feedback on the holding-checked referral mechanism, introductions to tokenized-stock infrastructure teams and early creators, and guidance on geographic eligibility and a responsible transition from the testnet prototype to Base mainnet.

### Why should we select you to be a part of Stocks Maxxing

PopChing makes a creator's current stock holding an enforceable condition of the buy link. StockUp checks the creator's balance on every purchase, records the clip's caption, video hash and timestamp onchain, and pays the creator's fixed 1% fee in the same transaction.

We have built a publicly accessible Base Sepolia prototype with a short-video feed, guest-wallet onboarding, buying and selling, creator posting, following, creator records and collectible cards. The repository's first commit is dated 20 November 2026, during Stocks Maxxing. The project has automated contract and web tests, and the test build gives judges a way to try the core experience without real funds.

The test build uses stand-in stock tokens and test dollars with live market prices. Its invented example creators and AI-made clips are labeled. The next focus is testing with real creators and users, improving reliability and abuse controls, and preparing a responsible mainnet launch.

## Entry handling

The entrant must personally review and accept the form's conditions and eligibility statements. Do not preselect these on the entrant's behalf.

Section 5 of the [official rules](https://www.base.org/stocksmaxxing/rules) says submissions made through automated means are void. This draft supplies the wording; the entrant should enter and submit it personally.

The [campaign page](https://www.base.org/stocksmaxxing) currently gives a deadline of 12 December 2026 at 23:59 UTC. The linked application still contains an older 5 December deadline in its conditions. Both are in the future as of this draft; recheck the current instructions before final entry.

## Final demo material

No public video-demo post was identified in the repository during preparation. Add its actual URL when available; the live app URL is not a substitute for the video-post requirement.

Suggested demo sequence:

1. Show the testnet and example-content labels and explain the holding check.
2. Open a creator's clip, connect as a guest, and buy $5 with test dollars.
3. Show the receipt, stock delivery and creator fee.
4. Use a wallet with enough stock to post a clip and show its onchain record.
5. Sell below the holding floor and show that purchases through the clip are refused while the balance remains below the floor.

Do not claim that a sale automatically closes a call permanently: permanent closure requires a separate close transaction. Do not claim that the prototype is deployed on mainnet or that example/test activity is organic traction.

Suggested X post, to use with the actual recorded demo:

> Built PopChing for Stocks Maxxing: stock clips with buy links that check the creator still holds the stock. Try the Base Sepolia demo with a guest wallet—test funds only. @buildonbase https://app.popching.com

Attach the recorded demonstration or include its public link before publishing.
