// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {P2PLending} from "../src/P2PLending.sol";
import {TestToken} from "../src/TestToken.sol";

/// @notice Deploys the lending contract and three faucet tokens, then prints the values for the .env files.
contract Deploy is Script {
    function run() external {
        uint256 startBlock = block.number;

        vm.startBroadcast();
        P2PLending lending = new P2PLending();
        TestToken usdc = new TestToken("Test USDC", "tUSDC", 6);
        TestToken weth = new TestToken("Test WETH", "tWETH", 18);
        TestToken wbtc = new TestToken("Test WBTC", "tWBTC", 8);
        vm.stopBroadcast();

        console.log(string.concat("CONTRACT_ADDRESS=", vm.toString(address(lending))));
        console.log(string.concat("START_BLOCK=", vm.toString(startBlock)));
        console.log(
            string.concat(
                "TOKENS=",
                vm.toString(address(usdc)),
                ":usd-coin,",
                vm.toString(address(weth)),
                ":ethereum,",
                vm.toString(address(wbtc)),
                ":bitcoin"
            )
        );
    }
}
