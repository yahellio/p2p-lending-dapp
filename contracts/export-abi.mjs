import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = import.meta.dirname;

const readAbi = (contract) =>
  JSON.parse(readFileSync(join(root, 'out', `${contract}.sol`, `${contract}.json`), 'utf8')).abi;

const exportConst = (name, abi) => `export const ${name} = ${JSON.stringify(abi, null, 2)} as const;\n`;

const targets = [
  { file: '../backend/src/chain/p2p-lending.abi.ts', contracts: [['p2pLendingAbi', 'P2PLending']] },
  {
    file: '../frontend/src/chain/abi.ts',
    contracts: [
      ['p2pLendingAbi', 'P2PLending'],
      ['testTokenAbi', 'TestToken'],
    ],
  },
];

for (const { file, contracts } of targets) {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contracts.map(([name, contract]) => exportConst(name, readAbi(contract))).join('\n'));
  console.log(`written ${file}`);
}
