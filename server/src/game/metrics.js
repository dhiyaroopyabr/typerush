// Server-authoritative typing metrics calculation.
export const RANKED_ACCURACY_THRESHOLD = 85;

const getWords = (text) => text.match(/\S+/g) || [];

export function getCommittedWordCount(typedText) {
  const wordCount = getWords(typedText).length;
  return /\s$/.test(typedText) ? wordCount : Math.max(0, wordCount - 1);
}

export function hasCompletedPassage(typedText, passage) {
  const targetWords = getWords(passage);
  const typedWords = getWords(typedText);
  if (targetWords.length === 0 || typedWords.length < targetWords.length) return false;
  if (/\s$/.test(typedText)) return true;
  return typedWords[targetWords.length - 1].length >= targetWords[targetWords.length - 1].length;
}

export function isCorrectKeystroke(typedText, character, passage) {
  const targetWords = getWords(passage);
  const typedWords = getWords(typedText);
  const trailingWhitespace = /\s$/.test(typedText);
  const wordIndex = trailingWhitespace
    ? typedWords.length
    : Math.max(0, typedWords.length - 1);
  const currentWord = trailingWhitespace ? "" : typedWords.at(-1) || "";

  if (/\s/.test(character)) {
    return !trailingWhitespace && currentWord.length > 0 && wordIndex < targetWords.length - 1;
  }
  return character === targetWords[wordIndex]?.[currentWord.length];
}

export function calculateMetrics(
  typedText,
  passage,
  elapsedMs,
  totalKeystrokes = 0,
  correctKeystrokes = 0
) {
  const targetWords = getWords(passage);
  const typedWords = getWords(typedText);
  const committedWordCount = Math.min(getCommittedWordCount(typedText), targetWords.length);
  let correctWordChars = 0;
  let progressedChars = 0;

  for (let index = 0; index < committedWordCount; index += 1) {
    const targetWord = targetWords[index];
    if (typedWords[index] === targetWord) {
      correctWordChars += targetWord.length + (index < targetWords.length - 1 ? 1 : 0);
    }
    progressedChars += targetWord.length + (index < targetWords.length - 1 ? 1 : 0);
  }

  const isComplete = hasCompletedPassage(typedText, passage);
  if (!isComplete && !/\s$/.test(typedText) && committedWordCount < targetWords.length) {
    const activeWord = typedWords[committedWordCount] || "";
    progressedChars += Math.min(activeWord.length, targetWords[committedWordCount].length);
  } else if (isComplete) {
    const lastIndex = targetWords.length - 1;
    if (
      committedWordCount < targetWords.length &&
      typedWords[lastIndex] === targetWords[lastIndex]
    ) {
      correctWordChars += targetWords[lastIndex].length;
    }
    progressedChars = targetWords.reduce((total, word, index) =>
      total + word.length + (index < targetWords.length - 1 ? 1 : 0), 0);
  }

  const totalWordChars = targetWords.reduce(
    (total, word, index) => total + word.length + (index < targetWords.length - 1 ? 1 : 0),
    0
  );
  const elapsedMinutes = Math.max(0, elapsedMs) / 60000;
  const rawWpm = elapsedMinutes > 0 ? (totalKeystrokes / 5) / elapsedMinutes : 0;
  const netWpmExact = elapsedMinutes > 0
    ? (correctWordChars / 5) / elapsedMinutes
    : 0;
  const accuracyExact = totalKeystrokes === 0
    ? 100
    : (correctKeystrokes / totalKeystrokes) * 100;

  return {
    correctWordChars,
    totalKeystrokes,
    correctKeystrokes,
    accuracy: Number(accuracyExact.toFixed(1)),
    accuracyExact,
    wpm: Number(netWpmExact.toFixed(1)),
    netWpmExact,
    rawWpm: Number(rawWpm.toFixed(1)),
    progress: totalWordChars === 0
      ? 0
      : Math.min(100, Number(((progressedChars / totalWordChars) * 100).toFixed(1)))
  };
}
