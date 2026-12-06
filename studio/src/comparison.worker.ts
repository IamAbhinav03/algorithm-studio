import type { ComparisonInput, ComparisonResult, Strategy } from './comparison-input'
import { calculate } from './knapsack-trace'
import { solveKnapsack } from './knapsack-bnb'
import { quickTrace } from './quickTrace'
import { generateTrace } from './trace'

function compareRun(strategy: Strategy, input: ComparisonInput): Omit<ComparisonResult, 'computeMs'> {
  if ('values' in input) {
    if (strategy === 'Merge Sort') {
      const frames = generateTrace(input.values)
      const last = frames.at(-1)!
      return {
        answer: last.out.map(token => token.value).join(', '), complete: true,
        metrics: [{ name: 'Comparisons', value: last.comparisons }, { name: 'Merge writes', value: last.writes }],
        trace: frames.map(frame => frame.title + ' ' + frame.detail),
      }
    }
    if (strategy === 'Quicksort') {
      const frames = quickTrace(input.values)
      return {
        answer: frames.at(-1)!.values.join(', '), complete: true,
        metrics: [{ name: 'Pivot comparisons', value: frames.filter(frame => frame.message.startsWith('Compare ')).length }],
        trace: frames.map(frame => frame.message + ' [' + frame.values.join(', ') + ']'),
      }
    }
  } else if (strategy === 'Dynamic programming') {
    const result = calculate(input.items, input.capacity)
    return {
      answer: 'Value ' + result.table.at(-1)![input.capacity] + ' · ' + (result.selected.join(', ') || 'empty bag'), complete: true,
      metrics: [{ name: 'Table cells filled', value: result.steps.length }],
      trace: result.steps.map(step => 'Item ' + input.items[step.row - 1].name + ', capacity ' + step.capacity + ': value ' + step.value),
    }
  } else if (strategy === 'Branch and Bound') {
    const result = solveKnapsack(input.items, input.capacity, { mode: 'summary' })
    return {
      answer: 'Value ' + result.bestValue + ' · ' + (result.selected.map(index => input.items[index].name).join(', ') || 'empty bag'),
      complete: result.complete,
      metrics: [{ name: 'Nodes visited', value: result.visited }, { name: 'Branches pruned', value: result.pruned }],
      trace: result.decisions.map(step => (step.path || 'Start') + ': ' + step.reason + ', bound ' + step.bound + ', best ' + step.incumbent),
    }
  }
  throw new Error('Choose two approaches that solve the same problem.')
}

self.addEventListener('message', ({ data }: MessageEvent<{ strategy: Strategy; input: ComparisonInput }>) => {
  try {
    const start = performance.now()
    const result = compareRun(data.strategy, data.input)
    self.postMessage({ result: { ...result, computeMs: performance.now() - start } })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'The calculation stopped.' })
  }
})
