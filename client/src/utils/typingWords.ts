export function getTypingWords(text: string) {
  return text.match(/\S+/g) || [];
}

export function getCommittedWordCount(text: string) {
  const wordCount = getTypingWords(text).length;
  return /\s$/.test(text) ? wordCount : Math.max(0, wordCount - 1);
}

export function hasCompletedPassage(typedText: string, passage: string) {
  const targetWords = getTypingWords(passage);
  const typedWords = getTypingWords(typedText);
  if (targetWords.length === 0 || typedWords.length < targetWords.length) return false;
  if (/\s$/.test(typedText)) return true;
  return typedWords[targetWords.length - 1].length >= targetWords[targetWords.length - 1].length;
}
