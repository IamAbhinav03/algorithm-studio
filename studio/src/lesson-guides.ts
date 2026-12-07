export type LessonGuide = {
  title: string
  idea: string
  example: string
  steps: [string, string][]
  pseudocode: string
  time: [string, string]
  space: [string, string]
  tryNext: string
  caveat: string
  correctness: string
  timeProof: string
  spaceProof: string
}

export const lessonGuides: Record<string, LessonGuide> = {
  '/lessons/merge-sort': {
    title: 'Merge sort',
    idea: 'Split the array until every piece has one value. Then merge the sorted pieces. At any point in a merge, the next output value must be at the front of one of the two pieces.',
    example: '[4, 2ₐ, 7, 2ᵦ] → [2ₐ, 2ᵦ, 4, 7]',
    steps: [
      ['Split the array', 'The left half is [4, 2ₐ] and the right half is [7, 2ᵦ]. Split each again into single values. A one-value array is already sorted.'],
      ['Merge the small halves', 'Compare 4 with 2ₐ and write 2ₐ first. Do the same with 7 and 2ᵦ. The two sorted halves are now [2ₐ, 4] and [2ᵦ, 7].'],
      ['Resolve the tie', 'The two front values are both 2. Take 2ₐ from the left because it appeared earlier in the original array. This is what makes the merge stable.'],
      ['Drain the last half', 'Next take 2ᵦ ahead of 4, then 4 ahead of 7. The left half is empty, so copy 7 straight to the end.'],
    ],
    pseudocode: 'sort(array):\n  if size ≤ 1: return array\n  left = sort(first half)\n  right = sort(second half)\n  while both halves have values:\n    append the smaller front value (left wins ties)\n  append what remains in either half\n  return the merged list',
    time: ['Θ(n log n)', 'Halving produces about log₂ n levels. Each merge level touches n values in total. This implementation still splits and merges an already sorted array.'],
    space: ['Θ(n) auxiliary', 'Merging needs temporary space for values, and the recursive calls use Θ(log n) stack frames. The temporary arrays dominate.'],
    tryNext: 'Run [3, 1, 3, 1]. Follow the original-position labels to check that the two 1s and the two 3s keep their order.',
    correctness: "A single value is already sorted. After both halves are sorted, the smallest unused value must be at the front of one half. Taking the smaller front preserves sorted order at every step. Taking from the left on a tie preserves original order because everything in the left half began earlier.",
    timeProof: "For a range of size n, splitting gives two subproblems of roughly n/2. A merge reads or writes each value a constant number of times. The recurrence is T(n) = 2T(n/2) + Θ(n) for powers of two. At each of log₂ n merge levels, the disjoint ranges contain n values in total. Thus the work is Θ(n log n). Uneven halves change the depth by at most one.",
    spaceProof: "The largest merge uses Θ(n) temporary slots. Recursive calls complete before their parent merges. Even if smaller buffers are allocated along the active recursion path, their sizes add up to at most n + n/2 + n/4 + … < 2n. The Θ(log n) call stack fits inside the Θ(n) bound.",
    caveat: 'Merge sort is stable when equal values from the left half are taken first. It needs extra temporary space, which can be a trade-off when memory is tight.',
  },
  '/lessons/quicksort': {
    title: 'Quicksort',
    idea: 'Partition a range around a pivot, then sort the ranges on each side. This lesson uses the last value as the pivot. The boundary marks where the next value at most the pivot should go.',
    example: '[4, 7, 2, 5] → [4, 2, 5, 7] → [2, 4, 5, 7]',
    steps: [
      ['Choose the pivot', 'Use 5. Begin with the boundary at the first position. Scan the other values from left to right.'],
      ['Grow the left partition', '4 is at most 5, so advance the boundary. 7 stays where it is. When you reach 2, swap it with 7 and advance the boundary again.'],
      ['Place the pivot', 'Swap 5 with 7 at the boundary. The pivot now sits between values at most 5 and values greater than 5. It is in its final position.'],
      ['Sort the remaining ranges', 'Repeat on [4, 2], using 2 as the pivot. The one-value range [7] needs no work. This partition can swap equal values past one another.'],
    ],
    pseudocode: 'quicksort(array, low, high):\n  if low ≥ high: return\n  p = partition(array, low, high)\n  quicksort(array, low, p − 1)\n  quicksort(array, p + 1, high)\n\npartition(array, low, high):\n  pivot = array[high]\n  boundary = low\n  for scan from low to high − 1:\n    if array[scan] ≤ pivot:\n      swap array[boundary] with array[scan]\n      boundary += 1\n  swap array[boundary] with array[high]\n  return boundary',
    time: ['Θ(n log n) balanced · Θ(n²) worst', 'Each partition scans its range once. Balanced splits give log₂ n levels. A last-element pivot on sorted or all-equal input can leave a range only one item smaller, so the scans add up to n + (n − 1) + … + 1.'],
    space: ['Θ(log n) balanced · Θ(n) worst', 'Partitioning uses constant extra space. Recursive stack depth follows the split shape.'],
    tryNext: 'Run [1, 2, 3, 4, 5]. Look at the active range after each pivot to see the worst-case pattern.',
    correctness: "During a partition, the values before the boundary are at most the pivot. The scanned values after it are greater than the pivot. When the scan ends, placing the pivot at the boundary puts it between those groups. Sorting each smaller group completes the result.",
    timeProof: "A partition of k values makes k − 1 comparisons. When splits are balanced, there are Θ(log n) levels, with Θ(n) work per level until the bottom. For a sorted list with the last value as pivot, each split leaves n − 1 values on one side. Adding (n − 1) + (n − 2) + … + 1 gives Θ(n²).",
    spaceProof: "Partitioning is in place and uses a few indexes and a swap. Recursion holds one fixed-size call frame for each unfinished partition. Balanced splits reach Θ(log n) frames. If each call removes just its pivot, there can be Θ(n) frames alive at once.",
    caveat: 'A last-element pivot is simple, but sorted and duplicate-heavy inputs can produce highly unbalanced partitions. This version is not stable.',
  },
  '/lessons/activity-selection': {
    title: 'Activity selection',
    idea: 'Fit as many bookings as possible into one room. Choose the eligible activity that finishes earliest. Two bookings can touch at their endpoints.',
    example: '(1,4), (3,5), (4,7), (5,9) → keep (1,4) and (4,7)',
    steps: [
      ['Order by finishing time', 'The finish times are 4, 5, 7 and 9. Start with the room free and consider bookings in that order.'],
      ['Keep the first booking', 'Take (1,4). Every later candidate must now start at 4 or later. The dashed line in the visualizer marks the time the room becomes free.'],
      ['Reject conflicts', '(3,5) starts before 4, so skip it. (4,7) starts exactly at 4, so keep it and move the cutoff to 7.'],
      ['Check the last booking', '(5,9) starts before 7, so skip it. The greedy rule works because replacing the first booking of an optimal schedule with an earlier-finishing booking leaves the rest feasible.'],
    ],
    pseudocode: 'sort bookings by finish time\nroomFree = −∞\nfor booking in finish order:\n  if booking.start ≥ roomFree:\n    keep booking\n    roomFree = booking.finish',
    time: ['O(n log n)', 'Sorting n bookings is the expensive part. Once they are sorted, one pass takes Θ(n) time.'],
    space: ['Θ(n) with the chosen bookings', 'The scan itself holds one cutoff time. The output can contain n bookings, and this visualizer sorts a copy to keep the original input available.'],
    tryNext: 'Enter 0-2, 2-4, 4-6. Predict whether the cutoff rejects any bookings.',
    correctness: "Take a largest possible schedule and look at its first booking. Replace that booking with the eligible booking that ends earliest. Every later booking still fits because the replacement ends no later. The same argument applies to the remaining bookings after each choice.",
    timeProof: "Sort the n bookings by their finishing times in O(n log n) worst-case time with a comparison sort. The loop checks every booking once and does one cutoff comparison per booking. Its Θ(n) cost adds to the sort. If the input is already supplied in finish order, the scan alone takes Θ(n).",
    spaceProof: "The scan only needs the time when the room becomes free, so its auxiliary space is Θ(1). The workbench sorts a separate list of n bookings and can retain n selections. With those arrays counted, space is Θ(n).",
    caveat: 'This rule maximizes the number of non-overlapping activities when every activity has equal value. It does not solve weighted scheduling.',
  },
  '/lessons/fractional-knapsack': {
    title: 'Fractional knapsack',
    idea: 'Pack as much value as you can into a weight limit. Each item can be split, so compare what one unit of weight is worth before deciding which item to take.',
    example: 'Capacity 50 · A (10,60), B (20,100), C (30,120)',
    steps: [
      ['Compute value per unit', 'A gives 60 ÷ 10 = 6, B gives 100 ÷ 20 = 5, and C gives 120 ÷ 30 = 4. Consider A, then B, then C.'],
      ['Take A and B whole', 'A uses 10 weight and adds 60 value. B uses 20 more and adds 100. You have 20 capacity left and a running value of 160.'],
      ['Take part of C', 'C weighs 30, so take 20 of its 30 units. Two thirds of its value is 80. The bag is full at value 240.'],
      ['Why sorting by ratio works', 'If a packing uses a lower-value unit while a higher-value unit remains available, swapping equal weights improves its value. Taking the best units first leaves no such swap.'],
    ],
    pseudocode: 'sort items by value ÷ weight, highest first\nfor item in sorted order:\n  taken = min(item.weight, remaining)\n  value += taken × item.value ÷ item.weight\n  remaining -= taken',
    time: ['O(n log n)', 'Sorting requires O(n log n) time in the worst case. Packing visits each item at most once.'],
    space: ['Θ(n) with the sorted list and output', 'The packing loop maintains a remaining capacity and total. This implementation also keeps a sorted copy and each recorded pick.'],
    tryNext: 'Set the capacity to 15. A should still go in whole. How much of B can you take, and what will the new total be?',
    correctness: "If a packing uses a lower-value kilogram while a higher-value kilogram is available, exchange equal weights. The packing still fits and its value increases. Repeating these exchanges gives the packing that fills from the highest value per kilogram downward.",
    timeProof: "Computing or comparing an item’s value per kilogram takes constant time in the usual arithmetic model. Sorting n items costs O(n log n), and the fill loop examines at most n items. Together the worst-case upper bound is O(n log n).",
    spaceProof: "The loop only needs the remaining capacity and a running total. The implementation makes a separate sorted copy of n entries and can report one pick per item. These arrays use Θ(n) slots.",
    caveat: 'The ratio rule is optimal when items can be divided. For indivisible items, use a different method such as 0/1 knapsack dynamic programming.',
  },
  '/lessons/knapsack-dp': {
    title: '0/1 knapsack with dynamic programming',
    idea: 'Every item is either taken whole or left out. Let D[i,c] be the best value using the first i items with capacity c. Each cell looks back to the previous row, which prevents taking an item twice.',
    example: 'Capacity 5 · A (2,3), B (3,4), C (4,5) → A + B, value 7',
    steps: [
      ['Fill the base row', 'With no items, the best value is 0 at every capacity. A weighs 2, so its row is zero at capacities 0 and 1 and 3 from capacity 2 onward.'],
      ['Consider B at capacity 5', 'Leaving B out gives D[1,5] = 3. Taking it earns 4 and leaves capacity 2, where A contributes 3. Write 7 in D[2,5].'],
      ['Consider C at capacity 5', 'Skipping C keeps 7. Taking C leaves capacity 1, where the earlier items give 0, for a total of 5. Keep 7.'],
      ['Read the packing back', 'Walk upward from D[3,5]. Skip C, take B and move to capacity 2, then take A. If two options tie, the visualizer keeps the earlier packing.'],
    ],
    pseudocode: 'D[0,c] = 0\nfor each item i and capacity c:\n  skip = D[i − 1,c]\n  if weight[i] ≤ c:\n    take = value[i] + D[i − 1,c − weight[i]]\n    D[i,c] = max(skip, take)\n  else: D[i,c] = skip',
    time: ['Θ((n + 1)(W + 1))', 'The table visits n rows of W + 1 capacities. This is pseudo-polynomial because W is the numeric capacity, which may be much larger than the number of bits used to write it.'],
    space: ['Θ((n + 1)(W + 1)) for the table', 'The full table lets you trace the selected items. If you only need the value, a one-row version can use O(W + 1) space with capacities visited in descending order.'],
    tryNext: 'Increase capacity to 6. Watch the final cell and check why A + C now beats A + B.',
    correctness: "An optimal packing for the first i items either skips item i or takes it. If it skips, the answer is the best packing from the previous row at the same capacity. If it takes the item, the rest must be the best packing from the previous row at the reduced capacity. Choosing the larger feasible value covers both possibilities.",
    timeProof: "Let W be the integer capacity. Initializing the table makes (n + 1)(W + 1) cells. Each of the n item rows checks W + 1 capacities, and each check uses at most two earlier values in constant time. The table and the O(n) backtrack therefore take Θ((n + 1)(W + 1)) time. This is pseudo-polynomial because W is a value, not the number of bits used to write it.",
    spaceProof: "The full table stores one value per cell, so it uses Θ((n + 1)(W + 1)) space. The list of chosen items adds at most O(n). If only the value is needed, one row of W + 1 values suffices. Update capacities from largest to smallest so each lookup still uses the previous row.",
    caveat: 'The table size depends on the numeric capacity, so this is pseudo-polynomial. Large capacities can make the table expensive even with few items.',
  },
  '/lessons/matrix-chain': {
    title: 'Matrix-chain ordering',
    idea: 'Matrix multiplication is associative, so grouping changes the work and keeps the product the same. Multiplying a p × q matrix by a q × r matrix costs pqr scalar multiplications.',
    example: 'Dimensions [10, 30, 5, 60] → ((A₁A₂)A₃), cost 4,500',
    steps: [
      ['Start with one matrix', 'A₁ is 10 × 30, A₂ is 30 × 5, and A₃ is 5 × 60. A single matrix costs zero scalar multiplications. Fill the diagonal first.'],
      ['Fill the shorter intervals', 'A₁A₂ costs 10 × 30 × 5 = 1,500 and produces a 10 × 5 matrix. A₂A₃ costs 30 × 5 × 60 = 9,000 and produces a 30 × 60 matrix.'],
      ['Try both splits of the full chain', 'Split after A₁ for 0 + 9,000 + 10 × 30 × 60 = 27,000. Split after A₂ for 1,500 + 0 + 10 × 5 × 60 = 4,500.'],
      ['Read the grouping back', 'Store the index of the cheaper split. Following that index for each subinterval gives ((A₁A₂)A₃). This algorithm computes the grouping only.'],
    ],
    pseudocode: 'cost[i,i] = 0\nfor length from 2 to n:\n  for interval [i,j] of this length:\n    try each split k between i and j − 1\n    candidate = cost[i,k] + cost[k+1,j] + p[i−1]×p[k]×p[j]\n    keep the minimum and its split',
    time: ['Θ(n³)', 'There are Θ(n²) intervals in a chain of n matrices. Long intervals have Θ(n) candidate splits, and each candidate uses two already-computed cells.'],
    space: ['Θ(n²) auxiliary', 'The cost and split tables each have quadratic size. Reading the final grouping can add at most O(n) recursive stack frames.'],
    tryNext: 'Use [2, 2, 2, 2]. Both groupings cost 16. Watch the table keep the first split on the tie.',
    correctness: "The final multiplication splits the chain after some matrix k. For any fixed split, making either side cheaper leaves its dimensions unchanged and can only reduce the total cost. So use the cheapest cost already computed for each side and choose the cheapest split.",
    timeProof: "For a block of length ℓ there are n − ℓ + 1 starting positions and ℓ − 1 splits per block. Each split uses two table lookups and constant arithmetic. Summed over lengths 2 through n, this gives n(n − 1)(n + 1)/6 split checks, which is Θ(n³).",
    spaceProof: "The table of costs and the table of best split positions each have n² entries. Walking the chosen splits needs at most O(n) recursive frames. The algorithm therefore uses Θ(n²) auxiliary space. The visualizer separately records a step for every split it tries.",
    caveat: 'The method chooses the cheapest parenthesization for a chain of compatible matrices. It does not multiply the matrices themselves.',
  },
  '/lessons/knapsack-bnb': {
    title: '0/1 knapsack with branch and bound',
    idea: 'Each branch represents a set of whole-item choices. Estimate the highest value a branch could possibly reach by temporarily allowing fractional items. A branch can be skipped once its upper bound cannot beat a real packing already found.',
    example: 'Capacity 5 · A (2,3), B (3,4), C (4,5) → optimum 7',
    steps: [
      ['Estimate the root', 'Value per weight orders A, B, C. The fractional packing can fill the bag with A and B for 7, so the root’s upper bound is 7.'],
      ['Follow the promising branch', 'Including A leaves capacity 3. Including B fills it exactly and sets the best feasible value to 7. The best-first queue chooses the waiting node with the largest bound.'],
      ['Prune branches that cannot improve 7', 'Excluding A allows B plus half of C, worth 6.5. The visualizer safely rounds the upper bound up to 7. That branch still cannot beat the packing we have.'],
      ['Know when the answer is proved', 'When no waiting branch can improve the current answer, 7 is optimal. A node-budget stop may show a feasible packing before that proof is complete.'],
    ],
    pseudocode: 'put the root in a max-heap by upper bound\nwhile the heap has nodes:\n  remove the node with highest bound\n  if bound ≤ best valid value: skip it\n  branch on including or excluding the next item\n  discard overweight children\n  update best valid packing and queue promising children',
    time: ['O(n · 2ⁿ) worst case', 'There can be O(2ⁿ) include/exclude nodes. Computing one fractional bound scans up to n remaining items. Heap operations also take at most O(n) per node in this worst case.'],
    space: ['O(n · 2ⁿ) worst case here', 'Best-first search can retain exponentially many nodes. This implementation stores a path and picked indices with each waiting node, up to O(n) per node. The workbench caps its frontier and retained history.'],
    tryNext: 'Set the node budget to 1. Check the best value, then compare the proof status with a full run.',
    correctness: "Allowing fractions can only improve the best value reachable from a partial packing. The fractional answer is therefore an upper bound. If that bound is at most the value of a real packing already found, no whole-item choice below that branch can improve the answer.",
    timeProof: "An include-or-skip tree with n decisions has at most 2ⁿ⁺¹ − 1 nodes. Sorting items by their value-to-weight ratio costs O(n log n). At each node, computing the fractional bound scans up to n items. A heap holding at most O(2ⁿ) nodes also takes at most O(log₂ 2ⁿ) = O(n) per insertion or removal. Multiplying the per-node and node-count bounds gives O(n · 2ⁿ).",
    spaceProof: "The best-first heap can retain exponentially many waiting nodes. This implementation stores the decision path and selected indices per node, costing O(n) per entry. The resulting worst-case upper bound is O(n · 2ⁿ) without the workbench’s frontier and replay caps.",
    caveat: 'The fractional relaxation gives a safe upper bound for nonnegative values and positive weights. A stopped search has not proved optimality unless no improving bound remains.',
  },
  '/lessons/travelling-salesperson': {
    title: 'Travelling salesperson with branch and bound',
    idea: 'Start at A, visit every other city once, then return to A. Explore partial routes depth-first. A lower bound tells you the cheapest total a partial route could possibly reach.',
    example: 'AB 10 · AC 15 · AD 20 · BC 35 · BD 25 · CD 30',
    steps: [
      ['Find a lower bound', 'The cheapest distinct-city edge costs 10. At A, four legs remain including the trip home, so the final tour must cost at least 40.'],
      ['Complete a tour', 'A → B → C → D → A costs 10 + 35 + 30 + 20 = 95. This gives the search its first real tour to beat.'],
      ['Improve the best tour', 'A → B → D → C → A costs 10 + 25 + 30 + 15 = 80. A partial path A → C → B → D costs 75 before it returns home. Even a 10-cost return would give 85, so this branch can be pruned.'],
      ['Interpret a stopped run', 'For a path that has visited k of n cities at cost g, the bound is g + (n − k + 1) × cheapest edge. The estimate assumes a complete, symmetric, nonnegative graph. At the budget limit, a tour found so far is provisional.'],
    ],
    pseudocode: 'visit(path, cost):\n  lower = cost + remaining legs × cheapest edge\n  if lower ≥ best tour cost: skip this branch\n  if every city is visited:\n    consider cost + return edge to A\n  else:\n    visit each unvisited city in order',
    time: ['O(n² · (n − 1)!) worst-case upper bound', 'With A fixed, (n − 1)! orders remain. This implementation scans city candidates and copies paths, so a conservative time bound is O(n² · (n − 1)!). Pruning may greatly reduce the work on one input.'],
    space: ['O(n²) working space here', 'Depth-first search uses O(n) recursive levels. This implementation copies a growing route at each level. The cost matrix is also size n², and retained replay records have a separate limit.'],
    tryNext: 'Switch to Summary, then lower the node budget. Compare the best route and proof status with the detailed run.',
    correctness: "A partial route has already paid some cost. If it has visited k of n cities, it still needs n − k legs to visit the rest and one leg home. Every remaining leg costs at least the cheapest edge anywhere in the graph. If even that optimistic estimate cannot beat the best complete route, the branch can be skipped.",
    timeProof: "Scanning the matrix for the cheapest edge takes Θ(n²). Without relying on pruning, the possible partial routes number at most 1 + (n − 1) + (n − 1)(n − 2) + … + (n − 1)!, which is O((n − 1)!). This implementation scans up to n city candidates at each node and checks membership in a path of up to n cities. That gives a conservative O(n² · (n − 1)!) time bound.",
    spaceProof: "Depth-first search finishes one branch before starting the next. It keeps at most n active paths. Here each recursive call copies its growing path, so the active paths can hold 1 + 2 + … + n = Θ(n²) entries. The input matrix is also quadratic. Replay records have a separate cap.",
    caveat: 'This lower bound assumes a complete, symmetric graph with finite nonnegative edge costs. A budget-limited search may return a route without proving it is cheapest.',
  },
}
