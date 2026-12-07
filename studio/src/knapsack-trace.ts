export type Item = { name: string; weight: number; value: number }
export type Step = { row: number; capacity: number; exclude: number; include: number | null; value: number; take: boolean }
export function validKnapsackNumber(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max
}

export function validKnapsackInput(items: Item[], capacity: number) {
  return validKnapsackNumber(capacity, 0, 12) && items.length <= 12 &&
    items.every(item => validKnapsackNumber(item.weight, 1, 12) && validKnapsackNumber(item.value, 0, 99))
}

export function calculate(items: Item[], capacity: number) {
  if (!validKnapsackInput(items, capacity)) {
    throw new Error('Use up to 12 items and whole numbers for capacity (0–12), weight (1–12), and value (0–99).')
  }
  const table = Array.from({length:items.length+1},()=>Array<number>(capacity+1).fill(0))
  const steps: Step[] = []
  for (let row=1; row<=items.length; row++) {
    const item=items[row-1]
    for (let c=0;c<=capacity;c++) {
      const exclude=table[row-1][c]
      const include=item.weight<=c ? item.value+table[row-1][c-item.weight] : null
      const take=include!==null && include>exclude
      const value=take ? include! : exclude
      table[row][c]=value
      steps.push({row,capacity:c,exclude,include,value,take})
    }
  }
  const backtrack: {row:number; capacity:number; take:boolean; nextCapacity:number; selected:string[]}[] = []
  let c=capacity
  const selected: string[]=[]
  for(let row=items.length;row>0;row--) {
    const start=c
    const take=table[row][c]!==table[row-1][c]
    if(take) { selected.push(items[row-1].name); c-=items[row-1].weight }
    backtrack.push({row,capacity:start,take,nextCapacity:c,selected:[...selected].reverse()})
  }
  return {table,steps,backtrack,selected:selected.reverse()}
}
