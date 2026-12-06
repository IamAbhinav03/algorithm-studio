export const paradigms = ['Divide and conquer', 'Greedy algorithms', 'Dynamic programming', 'Branch and bound'] as const

export type Paradigm = typeof paradigms[number]
export type CatalogueLesson = {
  title: string
  paradigm: Paradigm
  structure: string
  description: string
  href?: string
}

export const lessons: CatalogueLesson[] = [
  { title: 'Merge sort', paradigm: 'Divide and conquer', structure: 'Arrays', description: 'Follow a value through the split and merge. See what happens when two values tie.', href: '/lessons/merge-sort' },
  { title: 'Quicksort', paradigm: 'Divide and conquer', structure: 'Arrays', description: 'Use the last value as the pivot and step through the comparisons and swaps.', href: '/lessons/quicksort' },
  { title: 'Activity selection', paradigm: 'Greedy algorithms', structure: 'Intervals', description: 'Build a schedule by choosing the earliest finish. See why each activity is kept or skipped.', href: '/lessons/activity-selection' },
  { title: 'Fractional knapsack', paradigm: 'Greedy algorithms', structure: 'Arrays', description: 'Choose what to pack when you can take part of an item.', href: '/lessons/fractional-knapsack' },
  { title: '0/1 knapsack', paradigm: 'Dynamic programming', structure: 'Tables', description: 'Fill a table one cell at a time, then trace back to see which items fit in the best packing.', href: '/lessons/knapsack-dp' },
  { title: 'Matrix-chain ordering', paradigm: 'Dynamic programming', structure: 'Tables', description: 'Find a cheaper order for multiplying the same matrices.', href: '/lessons/matrix-chain' },
  { title: '0/1 knapsack', paradigm: 'Branch and bound', structure: 'Search trees', description: 'Skip a packing choice when its best possible result cannot win.', href: '/lessons/knapsack-bnb' },
  { title: 'Travelling salesperson', paradigm: 'Branch and bound', structure: 'Graphs and search trees', description: 'Follow a partial route and see when it can be ruled out.', href: '/lessons/travelling-salesperson' },
]
