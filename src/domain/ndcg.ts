export function dcgAtK(relevances: readonly number[], k?: number): number {
  if (relevances.some((value) => value < 0)) throw new Error("NDCG relevances must be non-negative");
  const limit = k ?? relevances.length;
  if (limit < 0) throw new Error("k must be non-negative");
  return relevances
    .slice(0, limit)
    .reduce((total, value, index) => total + value / Math.log2(index + 2), 0);
}

export function ndcgAtK(
  relevances: readonly number[],
  k?: number,
  ideal?: readonly number[],
): number {
  const idealValues = ideal == null ? [...relevances].sort((a, b) => b - a) : [...ideal];
  const dcg = dcgAtK(relevances, k);
  const idcg = dcgAtK([...idealValues].sort((a, b) => b - a), k);
  return idcg > 0 ? dcg / idcg : 0;
}

export function averageRanks(values: readonly number[]): number[] {
  const order = values.map((_, index) => index).sort((a, b) => values[a] - values[b]);
  const ranks = new Array<number>(values.length).fill(0);
  let index = 0;
  while (index < order.length) {
    let end = index;
    while (end + 1 < order.length && values[order[end + 1]] === values[order[index]]) {
      end += 1;
    }
    const average = (index + end + 2) / 2;
    for (let position = index; position <= end; position += 1) {
      ranks[order[position]] = average;
    }
    index = end + 1;
  }
  return ranks;
}

function pearson(x: readonly number[], y: readonly number[]): number {
  if (x.length !== y.length || x.length < 2) return 0;
  const meanX = x.reduce((a, b) => a + b, 0) / x.length;
  const meanY = y.reduce((a, b) => a + b, 0) / y.length;
  let numerator = 0;
  let denomX = 0;
  let denomY = 0;
  for (let index = 0; index < x.length; index += 1) {
    const dx = x[index] - meanX;
    const dy = y[index] - meanY;
    numerator += dx * dy;
    denomX += dx * dx;
    denomY += dy * dy;
  }
  if (denomX === 0 || denomY === 0) return 0;
  return numerator / Math.sqrt(denomX * denomY);
}

export function spearmanRankCorrelation(x: readonly number[], y: readonly number[]): number {
  if (x.length !== y.length) throw new Error("x and y must have equal length");
  if (x.length === 0) throw new Error("x and y must not be empty");
  return pearson(averageRanks(x), averageRanks(y));
}

export function r2Score(yTrue: readonly number[], yPred: readonly number[]): number {
  if (yTrue.length !== yPred.length) throw new Error("y_true and y_pred must have equal length");
  if (yTrue.length === 0) throw new Error("y_true and y_pred must not be empty");
  const mean = yTrue.reduce((a, b) => a + b, 0) / yTrue.length;
  let ssRes = 0;
  let ssTot = 0;
  for (let index = 0; index < yTrue.length; index += 1) {
    ssRes += (yTrue[index] - yPred[index]) ** 2;
    ssTot += (yTrue[index] - mean) ** 2;
  }
  if (ssTot === 0) return ssRes === 0 ? 1 : 0;
  return 1 - ssRes / ssTot;
}
