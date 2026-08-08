/**
 * Moedas de D&D 5e (Livro do Jogador, capítulo 5): cobre, prata, electrum,
 * ouro e platina, com taxas de conversão fixas entre elas. Gastar/receber
 * dinheiro é tratado como um banco - converte automaticamente entre
 * denominações em vez de exigir a moeda exata disponível.
 */

export const COIN_VALUES_IN_COPPER = {
  copperCoins: 1,
  silverCoins: 10,
  electrumCoins: 50,
  goldCoins: 100,
  platinumCoins: 1000,
} as const;

export type CoinKey = keyof typeof COIN_VALUES_IN_COPPER;

export type CoinPurse = Record<CoinKey, number>;

export const COIN_LABELS: Record<CoinKey, string> = {
  copperCoins: "PC",
  silverCoins: "PP",
  electrumCoins: "PE",
  goldCoins: "PO",
  platinumCoins: "PL",
};

export function totalCopperValue(coins: CoinPurse): number {
  return (Object.keys(COIN_VALUES_IN_COPPER) as CoinKey[]).reduce(
    (sum, key) => sum + coins[key] * COIN_VALUES_IN_COPPER[key],
    0
  );
}

/** Redistribui um valor total (em peças de cobre) pelas 5 moedas, maior denominação primeiro. */
export function distributeCopperValue(totalCopper: number): CoinPurse {
  let remaining = Math.max(0, Math.round(totalCopper));
  const platinumCoins = Math.floor(remaining / 1000);
  remaining -= platinumCoins * 1000;
  const goldCoins = Math.floor(remaining / 100);
  remaining -= goldCoins * 100;
  const electrumCoins = Math.floor(remaining / 50);
  remaining -= electrumCoins * 50;
  const silverCoins = Math.floor(remaining / 10);
  remaining -= silverCoins * 10;
  const copperCoins = remaining;
  return { copperCoins, silverCoins, electrumCoins, goldCoins, platinumCoins };
}

/**
 * Gasta `amount` unidades de `currency` - converte automaticamente entre
 * denominações (como um banco), desde que o valor total disponível cubra o
 * custo. Retorna erro se não houver dinheiro suficiente no total.
 */
export function spendCurrency(
  coins: CoinPurse,
  currency: CoinKey,
  amount: number
): { ok: true; coins: CoinPurse } | { ok: false; error: string } {
  const cost = amount * COIN_VALUES_IN_COPPER[currency];
  const total = totalCopperValue(coins);
  if (cost > total) {
    return { ok: false, error: "Dinheiro insuficiente para essa despesa" };
  }
  return { ok: true, coins: distributeCopperValue(total - cost) };
}

export function receiveCurrency(coins: CoinPurse, currency: CoinKey, amount: number): CoinPurse {
  const gain = amount * COIN_VALUES_IN_COPPER[currency];
  return distributeCopperValue(totalCopperValue(coins) + gain);
}
