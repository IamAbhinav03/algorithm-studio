export type Item = { name: string; weight: number; value: number }
export type Pick = { item: Item; index: number; fraction: number; remaining: number; total: number }
export function calculate(items: Item[], capacity: number) {
  if (!Number.isInteger(capacity) || capacity < 0 || capacity > 10000 || items.length < 1 || items.length > 8 || items.some(x => !x.name.trim() || x.name.length > 40 || !Number.isInteger(x.weight) || x.weight < 1 || x.weight > 10000 || !Number.isInteger(x.value) || x.value < 0 || x.value > 10000)) throw new Error('Use 1–8 named items, weights 1–10,000, values 0–10,000 and capacity 0–10,000. Use whole numbers.')
  const sorted = items.map((item,index)=>({item,index})).sort((a,b)=>b.item.value*a.item.weight-a.item.value*b.item.weight || a.index-b.index)
  let remaining=capacity, total=0
  const picks: Pick[]=[]
  for (const {item,index} of sorted) {
    const weightTaken = Math.min(item.weight, remaining)
    const fraction = weightTaken / item.weight
    remaining -= weightTaken
    total += weightTaken * item.value / item.weight
    picks.push({item,index,fraction,remaining,total})
  }
  return {picks,total}
}
