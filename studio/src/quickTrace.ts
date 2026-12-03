export type Step = { values: number[]; low: number; high: number; pivot: number | null; scan: number | null; boundary: number; message: string }

export function quickTrace(input: number[]): Step[] {
  if (!input.length || input.length > 12 || input.some(x => !Number.isInteger(x) || Math.abs(x) > 999)) throw new Error('Enter 1–12 whole numbers between −999 and 999.')
  const values = [...input]
  const steps: Step[] = []
  const save = (low: number, high: number, pivot: number | null, scan: number | null, boundary: number, message: string) => steps.push({ values: [...values], low, high, pivot, scan, boundary, message })
  function sort(low: number, high: number) {
    if (low >= high) return
    const pivotValue = values[high]
    let boundary = low
    save(low, high, high, null, boundary, 'The last number, ' + pivotValue + ', is the pivot.')
    for (let scan = low; scan < high; scan++) {
      const current = values[scan]
      save(low, high, high, scan, boundary, 'Compare ' + current + ' with pivot ' + pivotValue + '.')
      if (current <= pivotValue) {
        ;[values[boundary], values[scan]] = [values[scan], values[boundary]]
        boundary++
        save(low, high, high, scan, boundary, current + ' is at most ' + pivotValue + ', so it joins the left partition.')
      } else save(low, high, high, scan, boundary, current + ' is greater than ' + pivotValue + ', so it stays to the right.')
    }
    ;[values[boundary], values[high]] = [values[high], values[boundary]]
    save(low, high, boundary, null, boundary, 'Place ' + pivotValue + ' at position ' + (boundary + 1) + '. Its position is final.')
    sort(low, boundary - 1)
    sort(boundary + 1, high)
  }
  sort(0, values.length - 1)
  save(0, values.length - 1, null, null, 0, 'The whole list is sorted.')
  return steps
}
