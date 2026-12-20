// DAY 5 + DAY 12: Shared passage bank. The server selects the passage so every
// participant receives exactly the same text. Whitespace in code passages matters.
export const PASSAGES = {
  english: [
    "Great things are done by a series of small things brought together. Consistency turns effort into progress, and curiosity turns progress into discovery.",
    "Technology is most powerful when it helps people solve meaningful problems. Build carefully, test your assumptions, and improve through feedback."
  ],
  javascript: [
`const scores = [72, 91, 84, 66];
const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
console.log(average.toFixed(2));`,
`function isPalindrome(value) {
  const text = value.toLowerCase().replaceAll(" ", "");
  return text === [...text].reverse().join("");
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
print(even_numbers)`
  ],
  cpp: [
`#include <iostream>
using namespace std;

int main() {
    int number;
    cin >> number;
    cout << number * number << endl;
    return 0;
}`
  ]
};

export function choosePassage(mode = "english") {
  const options = PASSAGES[mode] || PASSAGES.english;
  return options[Math.floor(Math.random() * options.length)];
}
