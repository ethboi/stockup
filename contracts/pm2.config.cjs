// What pm2 runs for PopChing's public test build:
//
//   pm2 start pm2.config.cjs        (from contracts/)
//
// popching-faucet keeps the deployer, and once the contracts are up the
// guest sponsor, in test ETH from Coinbase's developer faucet. Its key is in
// contracts/.env, which git ignores.
module.exports = {
  apps: [
    {
      name: "popching-faucet",
      script: "scripts/faucet-keeper.mjs",
      cwd: __dirname,
      autorestart: true,
      restart_delay: 60_000,
      max_memory_restart: "200M",
      time: false,
    },
  ],
};
