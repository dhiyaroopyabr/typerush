// Shared passage bank grouped by language and length tier.
// The server selects the passage so every participant receives identical text.
// Whitespace in code passages matters.
export const PASSAGES = {
  english: [
    "Great things are done by a series of small things brought together. Consistency turns effort into progress, and curiosity turns progress into discovery.",
    "Technology is most powerful when it helps people solve meaningful problems. Build carefully, test your assumptions, and improve through feedback.",
    "Calm focus beats frantic speed in nearly every competitive arena. Keep your rhythm steady, trust your muscle memory, and let accuracy carry your pace.",
    "A good race is built from clear goals, steady practice, and the patience to improve one small habit at a time.",
    "When a team shares the same rules and starting line, every result becomes easier to trust.",
    "Listen for a rhythm in each sentence, keep your shoulders relaxed, and let every accurate word carry you forward."
  ],
  javascript: [
`const scores = [72, 91, 84, 66];
const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
console.log(average.toFixed(2));`,
`function isPalindrome(value) {
  const text = value.toLowerCase().replaceAll(" ", "");
  return text === [...text].reverse().join("");
}`,
`export function groupBy(items, getKey) {
  return items.reduce((acc, item) => {
    const key = getKey(item);
    (acc[key] ??= []).push(item);
    return acc;
  }, {});
}`,
`function countBy(items, key) {
  return items.reduce((counts, item) => {
    const value = item[key];
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});
}`,
`async function loadProfile(id) {
  const response = await fetch(\`/api/players/\${id}\`);
  if (!response.ok) throw new Error("Profile request failed");
  return response.json();
}`
  ],
  python: [
`def fibonacci(count):
    a, b = 0, 1
    result = []
    for _ in range(count):
        result.append(a)
        a, b = b, a + b
    return result`,
`numbers = [4, 7, 2, 9, 5]
even_numbers = [number for number in numbers if number % 2 == 0]
print(even_numbers)`,
`def word_counts(text):
    counts = {}
    for word in text.lower().split():
        counts[word] = counts.get(word, 0) + 1
    return counts`,
`def average(values):
    return sum(values) / len(values) if values else 0`,
`def rotate_left(items, steps):
    if not items:
        return []
    offset = steps % len(items)
    return items[offset:] + items[:offset]`
  ],
  cpp: [
`#include <iostream>
using namespace std;

int main() {
    int number;
    cin >> number;
    cout << number * number << endl;
    return 0;
}`,
`#include <vector>
#include <algorithm>
int maxValue(const std::vector<int>& nums) {
    return *std::max_element(nums.begin(), nums.end());
}`,
`int countPositive(const std::vector<int>& values) {
    int count = 0;
    for (int value : values) {
        if (value > 0) ++count;
    }
    return count;
}`,
`std::string greet(const std::string& name) {
    return "Hello, " + name + "!";
}`
  ]
};

export const SPRINT_PASSAGES = {
  english: [
    "Small steady steps build lasting momentum every single day.",
    "Fast hands matter most when your mind stays calm and sharp.",
    "Precision first, speed second, and victory follows naturally.",
    "Stay relaxed, keep your focus, and make each keystroke count.",
    "Find your pace, trust your practice, and keep moving forward."
  ],
  javascript: [
    `const double = (list) => list.map((n) => n * 2);`,
    `const unique = (arr) => [...new Set(arr)];`,
    `const sum = (values) => values.reduce((total, value) => total + value, 0);`,
    `const first = (items) => items[0] ?? null;`
  ],
  python: [
    `squares = [n * n for n in range(10)]`,
    `def clamp(x, lo, hi): return max(lo, min(x, hi))`,
    `names = sorted(set(name.title() for name in raw_names))`,
    `total = sum(scores) / len(scores) if scores else 0`
  ],
  cpp: [
    `int add(int a, int b) { return a + b; }`,
    `bool isEven(int n) { return n % 2 == 0; }`,
    `int square(int value) { return value * value; }`,
    `bool inRange(int n, int low, int high) { return low <= n && n <= high; }`
  ]
};

export const ENDURANCE_PASSAGES = {
  english: [
    "Competitive typing rewards more than raw finger speed. Top racers scan slightly ahead of their cursor, recognize common words as single shapes, and recover smoothly from mistakes without breaking rhythm. Across longer passages, relaxed posture and consistent pacing outperform short bursts of tension that inevitably cause fatigue and cascading errors.",
    "Building reliable real-time software demands clear boundaries between state, networking, and presentation. When the server owns the source of truth, every participant experiences the same countdown, the same passage, and fair results even when connections wobble. Thoughtful incremental engineering keeps systems understandable long after the first demo ships.",
    "A long race rewards the player who can preserve a calm rhythm from the first line to the last. Small corrections are easier when attention stays on the next word instead of the mistakes already made. Relaxed hands, steady breathing, and deliberate practice help turn a difficult passage into a sequence of manageable steps.",
    "Good software grows through careful observation and patient refinement. A useful test describes the behavior people depend on, while a clear interface makes the next action easy to find. Teams that share small improvements often build systems that remain reliable as requirements change."
  ],
  javascript: [
`function mergeSorted(left, right) {
  const result = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) result.push(left[i++]);
    else result.push(right[j++]);
  }
  return result.concat(left.slice(i), right.slice(j));
}`,
`async function fetchWithRetry(url, attempts = 3) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
    } catch (error) {
      if (i === attempts - 1) throw error;
    }
  }
  throw new Error("Request failed");
}`,
`function partition(items, predicate) {
  return items.reduce(([yes, no], item) => {
    (predicate(item) ? yes : no).push(item);
    return [yes, no];
  }, [[], []]);
}`
  ],
  python: [
`def binary_search(items, target):
    low, high = 0, len(items) - 1
    while low <= high:
        mid = (low + high) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1`,
`def merge_counts(first, second):
    result = first.copy()
    for key, value in second.items():
        result[key] = result.get(key, 0) + value
    return result`
  ],
  cpp: [
`#include <iostream>
#include <vector>
using namespace std;

int sumVector(const vector<int>& values) {
    int total = 0;
    for (int value : values) {
        total += value;
    }
    return total;
}

int main() {
    vector<int> nums = {3, 6, 9, 12};
    cout << sumVector(nums) << endl;
    return 0;
}`,
`#include <algorithm>
#include <vector>

int secondLargest(std::vector<int> values) {
    if (values.size() < 2) return -1;
    std::sort(values.begin(), values.end());
    return values[values.size() - 2];
}`
  ]
};

export const GAME_MODES = Object.keys(PASSAGES);
export const RACE_TYPES = ["classic", "sprint", "endurance", "accuracy", "time_trial"];
export const ACCURACY_MIN_THRESHOLD = 95;
export const TIME_TRIAL_DURATIONS = [30, 60, 90, 120];

export function chooseRandomMode() {
  return GAME_MODES[Math.floor(Math.random() * GAME_MODES.length)];
}

function poolFor(mode = "english", raceType = "classic") {
  if (raceType === "sprint") return SPRINT_PASSAGES[mode] || SPRINT_PASSAGES.english;
  if (raceType === "endurance") return ENDURANCE_PASSAGES[mode] || ENDURANCE_PASSAGES.english;
  if (raceType === "time_trial") return ENDURANCE_PASSAGES[mode] || ENDURANCE_PASSAGES.english;
  return PASSAGES[mode] || PASSAGES.english;
}

export function listPassages(mode = "english", raceType = "classic") {
  const options = poolFor(mode, raceType);
  return options.map((text, index) => ({
    index,
    preview: text.replace(/\s+/g, " ").slice(0, 68) + (text.length > 68 ? "…" : ""),
    length: text.length
  }));
}

export function choosePassage(mode = "english", raceType = "classic", passageIndex = null) {
  const options = poolFor(mode, raceType);
  if (Number.isInteger(passageIndex) && passageIndex >= 0 && passageIndex < options.length) {
    return options[passageIndex];
  }
  return options[Math.floor(Math.random() * options.length)];
}
