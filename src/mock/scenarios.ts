// MOCK DATA — simulated AI generations and simulated Sprite validation reports.
// Nothing in this file was produced by a real model or a real execution run.
import type { Candidate, Outcome, PastMistake, ScenarioKey, TestCase } from '../lib/types'

export type CandidateTemplate = Omit<Candidate, 'id' | 'sessionId' | 'roundIndex' | 'parentId'> & {
  parentKey?: string
}

export interface ReportTemplate {
  outcome: Outcome
  summary: string
  improvementHint?: string
  tests: TestCase[]
}

const sub = (name: string, input: string, expected: string, kind: TestCase['kind'] = 'edge'): TestCase => ({
  name,
  kind,
  input,
  expected,
  actual: expected,
  status: 'pass',
  ms: Math.round(2 + Math.random() * 9),
})

const SUBSTRING_SUITE = (): TestCase[] => [
  sub('Example 1', 's = "abcabcbb"', '3', 'example'),
  sub('Example 2', 's = "bbbbb"', '1', 'example'),
  sub('Example 3', 's = "pwwkew"', '3', 'example'),
  sub('Empty string', 's = ""', '0'),
  sub('Single space', 's = " "', '1'),
  sub('Character reappears before window', 's = "abba"', '2'),
  sub('Stale index far behind window', 's = "tmmzuxt"', '5'),
  sub('Unicode characters', 's = "héllo wörld"', '7'),
  sub('Stress: 50,000 chars', 's = "abc…z" × 1,923', '26', 'stress'),
  sub('Input is not mutated', 'immutable str', 'unchanged', 'quality'),
]

const patch = (tests: TestCase[], name: string, changes: Partial<TestCase>) =>
  tests.map((t) => (t.name === name ? { ...t, ...changes } : t))

export const SCENARIO_META: Record<ScenarioKey, { title: string; description: string; examples: { input: string; output: string }[]; constraints: string; expected: string }> = {
  substring: {
    title: 'Find the longest substring without repeating characters.',
    description: 'I want a Python function that finds the length of the longest substring without repeating characters.',
    examples: [
      { input: '"abcabcbb"', output: '3' },
      { input: '"bbbbb"', output: '1' },
      { input: '"pwwkew"', output: '3' },
    ],
    constraints: '0 ≤ len(s) ≤ 50,000. s may contain letters, digits, symbols, spaces and unicode.',
    expected: 'Return an int: the length of the longest contiguous substring with all-unique characters.',
  },
  twoSum: {
    title: 'Return indices of the two numbers that add up to target.',
    description: 'Python function two_sum(nums, target) that returns the indices of two distinct elements summing to target.',
    examples: [{ input: '[2,7,11,15], 9', output: '[0,1]' }],
    constraints: 'Exactly one solution exists. An element may not be used twice.',
    expected: 'Return a list of two distinct indices.',
  },
  intervals: {
    title: 'Merge all overlapping intervals.',
    description: 'Given a list of [start, end] intervals, merge all overlapping intervals.',
    examples: [{ input: '[[1,3],[2,6],[8,10]]', output: '[[1,6],[8,10]]' }],
    constraints: 'Input may be unsorted. 0 ≤ n ≤ 10,000.',
    expected: 'Return merged, non-overlapping intervals sorted by start.',
  },
  parens: {
    title: 'Check whether a bracket string is valid.',
    description: 'Return True when every bracket in s is closed by the same type in the correct order.',
    examples: [{ input: '"()[]{}"', output: 'True' }],
    constraints: 's contains only ()[]{} characters.',
    expected: 'Return a bool.',
  },
}

export const SCENARIOS: Record<ScenarioKey, { initial: CandidateTemplate[]; improved?: CandidateTemplate[] }> = {
  substring: {
    initial: [
      {
        mockKey: 'sub-sliding-set',
        title: 'Sliding Window',
        family: 'Two pointers',
        summary: 'Grows a window to the right and shrinks it from the left whenever a duplicate enters.',
        difference: 'Keeps an explicit set of the characters currently in the window, so the invariant is easy to see.',
        code: `def length_of_longest_substring(s: str) -> int:
    seen = set()
    left = 0
    best = 0

    for right, ch in enumerate(s):
        while ch in seen:
            seen.remove(s[left])
            left += 1
        seen.add(ch)
        best = max(best, right - left + 1)

    return best`,
        time: 'O(n)',
        space: 'O(k)',
        structure: 'Set + two pointers',
        readability: 5,
        tags: ['Sliding window', 'Readable', 'Clean code'],
        strengths: ['Window invariant is explicit', 'Each character enters and leaves at most once', 'Easy to explain in a review'],
        tradeoffs: ['Inner while loop can look quadratic at first glance', 'Removes characters one at a time'],
      },
      {
        mockKey: 'sub-hash-jump',
        title: 'Hash Map Jump',
        family: 'Hash map',
        summary: 'Remembers the last index of every character and jumps the left edge straight past a duplicate.',
        difference: 'Never walks the left pointer step by step — it teleports using stored indices.',
        code: `def length_of_longest_substring(s: str) -> int:
    last = {}
    left = best = 0

    for i, ch in enumerate(s):
        if ch in last:
            left = last[ch] + 1
        last[ch] = i
        best = max(best, i - left + 1)

    return best`,
        time: 'O(n)',
        space: 'O(k)',
        structure: 'Dict of last indices',
        readability: 4,
        tags: ['Hash-based', 'Concise', 'Single pass'],
        strengths: ['Very short', 'Single pass with no inner loop', 'Elegant index arithmetic'],
        tradeoffs: ['Relies on stored indices staying meaningful', 'Harder to reason about the window boundary'],
        pattern: 'unguarded-lookup',
      },
      {
        mockKey: 'sub-brute',
        title: 'Brute Force Scan',
        family: 'Exhaustive',
        summary: 'Checks every substring and keeps the longest one whose characters are all unique.',
        difference: 'No clever state at all — correctness comes from trying everything.',
        code: `def length_of_longest_substring(s: str) -> int:
    best = 0
    n = len(s)

    for i in range(n):
        for j in range(i, n):
            window = s[i:j + 1]
            if len(set(window)) == len(window):
                best = max(best, len(window))

    return best`,
        time: 'O(n³)',
        space: 'O(n)',
        structure: 'Nested loops + slicing',
        readability: 5,
        tags: ['Brute force', 'Readable', 'Exhaustive'],
        strengths: ['Obviously correct by construction', 'Great as a reference oracle for tests'],
        tradeoffs: ['Cubic time', 'Allocates a new slice for every pair'],
      },
      {
        mockKey: 'sub-windows-list',
        title: 'Window Snapshots',
        family: 'Functional',
        summary: 'Builds the current duplicate-free suffix as a string and records every snapshot, then takes the max length.',
        difference: 'Treats the problem as a stream of string states instead of index bookkeeping.',
        code: `def length_of_longest_substring(s: str) -> int:
    windows, current = [], ""

    for ch in s:
        if ch in current:
            current = current[current.index(ch) + 1:]
        current += ch
        windows.append(current)

    return max(len(w) for w in windows)`,
        time: 'O(n·k)',
        space: 'O(n·k)',
        structure: 'String slicing + list',
        readability: 4,
        tags: ['Functional', 'Readable', 'String slicing'],
        strengths: ['Reads like a description of the problem', 'No index arithmetic'],
        tradeoffs: ['Stores every snapshot', 'Repeated string copies'],
        pattern: 'empty-input',
      },
    ],
    improved: [
      {
        mockKey: 'sub-hash-guarded',
        parentKey: 'sub-hash-jump',
        title: 'Guarded Hash Map',
        family: 'Hash map',
        summary: 'Same single-pass jump, but only moves the left edge forward when the stored index is inside the window.',
        difference: 'Adds one guard so a stale index can never drag the window backwards.',
        code: `def length_of_longest_substring(s: str) -> int:
    last_seen: dict[str, int] = {}
    left = best = 0

    for i, ch in enumerate(s):
        # Only jump forward: a stale index must never move the window back.
        if last_seen.get(ch, -1) >= left:
            left = last_seen[ch] + 1
        last_seen[ch] = i
        best = max(best, i - left + 1)

    return best`,
        time: 'O(n)',
        space: 'O(k)',
        structure: 'Dict of last indices + guard',
        readability: 4,
        tags: ['Hash-based', 'Defensive', 'Single pass'],
        strengths: ['Keeps the single-pass speed', 'Guard documents the invariant', 'Typed mapping'],
        tradeoffs: ['Still index arithmetic heavy'],
      },
      {
        mockKey: 'sub-ascii-array',
        parentKey: 'sub-hash-jump',
        title: 'ASCII Lookup Table',
        family: 'Array table',
        summary: 'Replaces the dict with a 128-slot array of last positions for cache-friendly lookups.',
        difference: 'Trades generality for a fixed-size table indexed by character code.',
        code: `def length_of_longest_substring(s: str) -> int:
    last = [-1] * 128
    left = best = 0

    for i, ch in enumerate(s):
        code = ord(ch)
        if last[code] >= left:
            left = last[code] + 1
        last[code] = i
        best = max(best, i - left + 1)

    return best`,
        time: 'O(n)',
        space: 'O(1)',
        structure: 'Fixed array[128]',
        readability: 3,
        tags: ['Performance', 'Concise', 'Low-level'],
        strengths: ['Constant memory', 'Fast lookups'],
        tradeoffs: ['Assumes ASCII input', 'Magic number 128'],
        pattern: 'input-domain',
      },
      {
        mockKey: 'sub-deque',
        parentKey: 'sub-sliding-set',
        title: 'Deque Window',
        family: 'Queue',
        summary: 'Models the window as a real queue: pop from the front until the incoming character is unique.',
        difference: 'The window is a concrete object you can print and inspect while debugging.',
        code: `from collections import deque

def length_of_longest_substring(s: str) -> int:
    window: deque[str] = deque()
    members: set[str] = set()
    best = 0

    for ch in s:
        while ch in members:
            members.discard(window.popleft())
        window.append(ch)
        members.add(ch)
        best = max(best, len(window))

    return best`,
        time: 'O(n)',
        space: 'O(k)',
        structure: 'Deque + set',
        readability: 5,
        tags: ['Sliding window', 'Readable', 'Modular'],
        strengths: ['Very debuggable', 'No index arithmetic at all'],
        tradeoffs: ['Two structures to keep in sync', 'Slightly more memory'],
      },
    ],
  },
  twoSum: {
    initial: [
      {
        mockKey: 'ts-precomputed',
        title: 'Precomputed Index Map',
        family: 'Hash map',
        summary: 'Builds a value → index map first, then looks up each complement.',
        difference: 'Two clean passes instead of one interleaved loop.',
        code: `def two_sum(nums, target):
    index = {n: i for i, n in enumerate(nums)}
    for i, n in enumerate(nums):
        j = index.get(target - n)
        if j is not None:
            return [i, j]
    return []`,
        time: 'O(n)',
        space: 'O(n)',
        structure: 'Dict comprehension',
        readability: 5,
        tags: ['Hash-based', 'Concise', 'Readable'],
        strengths: ['Declarative map building'],
        tradeoffs: ['Lookup may return the same element'],
        pattern: 'unguarded-lookup',
      },
      {
        mockKey: 'ts-two-pointer',
        title: 'Sorted Two Pointers',
        family: 'Two pointers',
        summary: 'Sorts (value, index) pairs and walks two pointers inward.',
        difference: 'No hashing; relies on ordering.',
        code: `def two_sum(nums, target):
    pairs = sorted((n, i) for i, n in enumerate(nums))
    lo, hi = 0, len(pairs) - 1
    while lo < hi:
        total = pairs[lo][0] + pairs[hi][0]
        if total == target:
            return sorted([pairs[lo][1], pairs[hi][1]])
        if total < target:
            lo += 1
        else:
            hi -= 1
    return []`,
        time: 'O(n log n)',
        space: 'O(n)',
        structure: 'Sorted pairs',
        readability: 3,
        tags: ['Two pointers', 'Modular'],
        strengths: ['No hash collisions to think about'],
        tradeoffs: ['Sorting cost', 'More code'],
      },
      {
        mockKey: 'ts-guarded',
        title: 'One-pass Seen Map',
        family: 'Hash map',
        summary: 'Checks the complement against previously seen values before inserting the current one.',
        difference: 'Order of check-then-insert guarantees two distinct indices.',
        code: `def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []`,
        time: 'O(n)',
        space: 'O(n)',
        structure: 'Dict, single pass',
        readability: 5,
        tags: ['Hash-based', 'Defensive', 'Single pass'],
        strengths: ['Distinctness by construction'],
        tradeoffs: ['Ordering subtlety is implicit'],
      },
    ],
  },
  intervals: {
    initial: [
      {
        mockKey: 'iv-sort-sweep',
        title: 'Sort & Sweep',
        family: 'Sorting',
        summary: 'Sort by start, then extend or append as you sweep.',
        difference: 'Classic, single pass after sorting.',
        code: `def merge(intervals):
    merged = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged`,
        time: 'O(n log n)',
        space: 'O(n)',
        structure: 'Sorted list',
        readability: 5,
        tags: ['Readable', 'Clean code'],
        strengths: ['Short and standard'],
        tradeoffs: ['Sorting required'],
      },
      {
        mockKey: 'iv-in-place',
        title: 'In-place Merge',
        family: 'Mutation',
        summary: 'Merges neighbours in place, assuming the list is already ordered.',
        difference: 'No extra list — mutates the input.',
        code: `def merge(intervals):
    i = 0
    while i < len(intervals) - 1:
        if intervals[i][1] >= intervals[i + 1][0]:
            intervals[i][1] = max(intervals[i][1], intervals[i + 1][1])
            del intervals[i + 1]
        else:
            i += 1
    return intervals`,
        time: 'O(n²)',
        space: 'O(1)',
        structure: 'In-place list',
        readability: 3,
        tags: ['Concise', 'Low-level'],
        strengths: ['No allocation'],
        tradeoffs: ['Mutates caller data', 'Assumes sorted input'],
        pattern: 'input-domain',
      },
      {
        mockKey: 'iv-events',
        title: 'Event Sweep Line',
        family: 'Sweep line',
        summary: 'Turns intervals into +1/-1 events and closes a block when depth hits zero.',
        difference: 'Generalises to counting overlaps.',
        code: `def merge(intervals):
    events = sorted([(s, -1) for s, _ in intervals] + [(e, 1) for _, e in intervals])
    merged, depth, start = [], 0, None
    for x, kind in events:
        if kind == -1:
            if depth == 0:
                start = x
            depth += 1
        else:
            depth -= 1
            if depth == 0:
                merged.append([start, x])
    return merged`,
        time: 'O(n log n)',
        space: 'O(n)',
        structure: 'Event list',
        readability: 3,
        tags: ['Modular', 'Sweep line'],
        strengths: ['Extensible'],
        tradeoffs: ['Event ordering is subtle'],
      },
    ],
  },
  parens: {
    initial: [
      {
        mockKey: 'pa-stack',
        title: 'Stack Matcher',
        family: 'Stack',
        summary: 'Push openers, pop and compare on closers.',
        difference: 'Tracks order explicitly.',
        code: `def is_valid(s):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return not stack`,
        time: 'O(n)',
        space: 'O(n)',
        structure: 'Stack',
        readability: 5,
        tags: ['Readable', 'Defensive'],
        strengths: ['Order-aware'],
        tradeoffs: ['Extra memory'],
      },
      {
        mockKey: 'pa-counter',
        title: 'Balance Counters',
        family: 'Counting',
        summary: 'Keeps one counter per bracket type and checks none go negative.',
        difference: 'No stack — just three integers.',
        code: `def is_valid(s):
    count = {"(": 0, "[": 0, "{": 0}
    close = {")": "(", "]": "[", "}": "{"}
    for ch in s:
        if ch in count:
            count[ch] += 1
        else:
            count[close[ch]] -= 1
            if count[close[ch]] < 0:
                return False
    return all(v == 0 for v in count.values())`,
        time: 'O(n)',
        space: 'O(1)',
        structure: 'Counters',
        readability: 4,
        tags: ['Concise', 'Performance'],
        strengths: ['Constant memory'],
        tradeoffs: ['Ignores ordering between types'],
      },
    ],
  },
}

const env = 'Sprite sandbox · python 3.12 · 10s timeout · 256 MB (simulated)'

export const MOCK_REPORTS: Record<string, ReportTemplate> = {
  'sub-sliding-set': {
    outcome: 'SURVIVED',
    summary: 'Passed all 10 simulated tests, including empty, unicode and stress inputs.',
    tests: SUBSTRING_SUITE(),
  },
  'sub-hash-jump': {
    outcome: 'BROKE',
    summary: 'Failed 2 of 10 tests: a stale index from earlier in the string moved the window backwards.',
    improvementHint: 'Handle characters that reappear before the current window (e.g. "abba") without moving the left edge backwards.',
    tests: patch(
      patch(SUBSTRING_SUITE(), 'Character reappears before window', { status: 'fail', actual: '3' }),
      'Stale index far behind window',
      { status: 'fail', actual: '6' },
    ),
  },
  'sub-brute': {
    outcome: 'UNCLEAR',
    summary: 'All functional tests passed, but the 50,000-char stress test timed out, so no reliable verdict was reached.',
    improvementHint: 'Keep the brute-force clarity but finish 50,000-character inputs within the time limit.',
    tests: patch(SUBSTRING_SUITE(), 'Stress: 50,000 chars', {
      status: 'timeout',
      actual: undefined,
      error: 'Execution exceeded the 10s sandbox limit (simulated).',
      ms: 10000,
    }),
  },
  'sub-windows-list': {
    outcome: 'BROKE',
    summary: 'Crashed on the empty string: max() was called on an empty sequence.',
    improvementHint: 'Return 0 for empty input instead of calling max() on an empty sequence.',
    tests: patch(SUBSTRING_SUITE(), 'Empty string', {
      status: 'error',
      actual: undefined,
      error: 'ValueError: max() arg is an empty sequence',
    }),
  },
  'sub-hash-guarded': {
    outcome: 'SURVIVED',
    summary: 'Passed all 10 simulated tests, including both stale-index cases that broke its parent.',
    tests: SUBSTRING_SUITE(),
  },
  'sub-ascii-array': {
    outcome: 'BROKE',
    summary: 'Crashed on unicode input: ord("é") is 233, outside the 128-slot table.',
    improvementHint: 'Support characters outside ASCII instead of assuming a 128-slot table.',
    tests: patch(SUBSTRING_SUITE(), 'Unicode characters', {
      status: 'error',
      actual: undefined,
      error: 'IndexError: list index out of range',
    }),
  },
  'sub-deque': {
    outcome: 'SURVIVED',
    summary: 'Passed all 10 simulated tests.',
    tests: SUBSTRING_SUITE(),
  },
  'ts-precomputed': {
    outcome: 'BROKE',
    summary: 'Returned the same index twice when the complement equals the current value.',
    improvementHint: 'Never return the same element twice when the complement equals the current value.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '[2,7,11,15], 9', expected: '[0,1]', actual: '[0,1]', status: 'pass', ms: 2 },
      { name: 'Complement is itself', kind: 'edge', input: '[3,2,4], 6', expected: '[1,2]', actual: '[0,0]', status: 'fail', ms: 2 },
      { name: 'Duplicates', kind: 'edge', input: '[3,3], 6', expected: '[0,1]', actual: '[0,1]', status: 'pass', ms: 2 },
    ],
  },
  'ts-two-pointer': {
    outcome: 'SURVIVED',
    summary: 'Passed all simulated tests.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '[2,7,11,15], 9', expected: '[0,1]', actual: '[0,1]', status: 'pass', ms: 3 },
      { name: 'Complement is itself', kind: 'edge', input: '[3,2,4], 6', expected: '[1,2]', actual: '[1,2]', status: 'pass', ms: 3 },
      { name: 'Duplicates', kind: 'edge', input: '[3,3], 6', expected: '[0,1]', actual: '[0,1]', status: 'pass', ms: 3 },
    ],
  },
  'ts-guarded': {
    outcome: 'SURVIVED',
    summary: 'Passed all simulated tests.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '[2,7,11,15], 9', expected: '[0,1]', actual: '[0,1]', status: 'pass', ms: 2 },
      { name: 'Complement is itself', kind: 'edge', input: '[3,2,4], 6', expected: '[1,2]', actual: '[1,2]', status: 'pass', ms: 2 },
      { name: 'Duplicates', kind: 'edge', input: '[3,3], 6', expected: '[0,1]', actual: '[0,1]', status: 'pass', ms: 2 },
    ],
  },
  'iv-sort-sweep': {
    outcome: 'SURVIVED',
    summary: 'Passed all simulated tests.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '[[1,3],[2,6],[8,10]]', expected: '[[1,6],[8,10]]', actual: '[[1,6],[8,10]]', status: 'pass', ms: 2 },
      { name: 'Unsorted input', kind: 'edge', input: '[[3,4],[1,2]]', expected: '[[1,2],[3,4]]', actual: '[[1,2],[3,4]]', status: 'pass', ms: 2 },
      { name: 'Empty list', kind: 'edge', input: '[]', expected: '[]', actual: '[]', status: 'pass', ms: 1 },
    ],
  },
  'iv-in-place': {
    outcome: 'BROKE',
    summary: 'Did not merge correctly when input was unsorted.',
    improvementHint: 'Sort intervals (or handle unsorted input) before merging neighbours.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '[[1,3],[2,6],[8,10]]', expected: '[[1,6],[8,10]]', actual: '[[1,6],[8,10]]', status: 'pass', ms: 2 },
      { name: 'Unsorted input', kind: 'edge', input: '[[1,4],[0,0],[2,3]]', expected: '[[0,0],[1,4]]', actual: '[[1,4],[0,3]]', status: 'fail', ms: 2 },
      { name: 'Empty list', kind: 'edge', input: '[]', expected: '[]', actual: '[]', status: 'pass', ms: 1 },
    ],
  },
  'iv-events': {
    outcome: 'SURVIVED',
    summary: 'Passed all simulated tests.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '[[1,3],[2,6],[8,10]]', expected: '[[1,6],[8,10]]', actual: '[[1,6],[8,10]]', status: 'pass', ms: 3 },
      { name: 'Touching intervals', kind: 'edge', input: '[[1,4],[4,5]]', expected: '[[1,5]]', actual: '[[1,5]]', status: 'pass', ms: 3 },
    ],
  },
  'pa-stack': {
    outcome: 'SURVIVED',
    summary: 'Passed all simulated tests.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '"()[]{}"', expected: 'True', actual: 'True', status: 'pass', ms: 1 },
      { name: 'Interleaved types', kind: 'edge', input: '"([)]"', expected: 'False', actual: 'False', status: 'pass', ms: 1 },
    ],
  },
  'pa-counter': {
    outcome: 'BROKE',
    summary: 'Accepted interleaved brackets because counters ignore ordering.',
    improvementHint: 'Track bracket order, not just counts per type.',
    tests: [
      { name: 'Example 1', kind: 'example', input: '"()[]{}"', expected: 'True', actual: 'True', status: 'pass', ms: 1 },
      { name: 'Interleaved types', kind: 'edge', input: '"([)]"', expected: 'False', actual: 'True', status: 'fail', ms: 1 },
    ],
  },
}

export const MOCK_ENVIRONMENT = env

export const PAST_MISTAKES: PastMistake[] = [
  {
    pattern: 'unguarded-lookup',
    name: 'Trusting a hash lookup without a validity guard',
    sessionTitle: 'Two Sum',
    candidateTitle: 'Precomputed Index Map',
    whyItBroke: 'You liked it, but the stored index pointed back at the current element, so it returned [0, 0].',
    failingInput: 'nums = [3, 2, 4], target = 6 → expected [1, 2], got [0, 0]',
    reviewHint: 'Before using a stored index, check it is still valid — inside the current window, and not the element you are standing on.',
  },
]
