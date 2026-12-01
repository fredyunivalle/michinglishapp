import { describe, expect, test } from 'vitest';
import {
  applyCorrection,
  cleanWord,
  errorTokenIndexes,
  fillTheBlank,
  findBlanks,
  findSpans,
  isSameSentence,
  splitAtBlank,
  tokenize,
} from '../../games/sentenceTools.js';
import {
  findCrossDuplicates,
  validateErrorHunterInfo,
  validateFillBlankInfo,
  validateSentenceBuilderInfo,
} from '../../validation/contentRules.js';
import { CONTENT_TYPES, countItems, detectContentType, getContentType } from '../../config/contentTypes.js';
import { buildInfoTemplate } from '../../helpers/contributionTemplate.js';

const user = {
  username: 'Ana',
  profileImage: 'https://github.com/ana.png',
  socialNetwork: 'instagram',
  socialLink: '@ana',
};

describe('sentenceTools', () => {
  test('tokenize keeps punctuation attached to words', () => {
    expect(tokenize('  She  goes home. ')).toEqual(['She', 'goes', 'home.']);
  });

  test('cleanWord removes punctuation and case but keeps apostrophes', () => {
    expect(cleanWord('"Don\'t,')).toBe("don't");
  });

  test('findSpans finds single and multi-word mistakes', () => {
    expect(findSpans("She don't like coffee.", "don't")).toEqual([1]);
    expect(findSpans('He is more taller than me.', 'more taller')).toEqual([2]);
    expect(findSpans('The cat and the dog.', 'the')).toEqual([0, 3]);
    expect(findSpans('He goes.', 'went')).toEqual([]);
  });

  test('errorTokenIndexes marks every word of the mistake', () => {
    expect([...errorTokenIndexes('If I will see him, I will tell him.', 'will see')]).toEqual([2, 3]);
  });

  test('applyCorrection keeps the punctuation around the mistake', () => {
    expect(applyCorrection('Yesterday we goed.', 'goed', 'went')).toBe('Yesterday we went.');
    expect(applyCorrection('He is more taller than me.', 'more taller', 'taller')).toBe('He is taller than me.');
    expect(applyCorrection('No mistake here.', 'xyz', 'abc')).toBe('No mistake here.');
  });

  test('isSameSentence compares the picked words with the sentence', () => {
    expect(isSameSentence(['I', 'like', 'cats.'], 'I like cats.')).toBe(true);
    expect(isSameSentence(['like', 'I', 'cats.'], 'I like cats.')).toBe(false);
  });
});

describe('fill in the blank helpers', () => {
  test('findBlanks lists every run of underscores', () => {
    expect(findBlanks('She ___ home and ___ out.')).toEqual(['___', '___']);
    expect(findBlanks('No blank here.')).toEqual([]);
    expect(findBlanks(null)).toEqual([]);
  });

  test('splitAtBlank needs exactly one blank of at least three underscores', () => {
    expect(splitAtBlank('She ___ home.')).toEqual(['She ', ' home.']);
    expect(splitAtBlank('___ you like tea?')).toEqual(['', ' you like tea?']);
    expect(splitAtBlank('She __ home.')).toBeNull();
    expect(splitAtBlank('She ___ home ___.')).toBeNull();
    expect(splitAtBlank('She goes home.')).toBeNull();
  });

  test('fillTheBlank puts the answer in the gap', () => {
    expect(fillTheBlank('She _____ to school.', ' goes ')).toBe('She goes to school.');
    expect(fillTheBlank('No blank.', 'x')).toBe('No blank.');
  });
});

describe('validateSentenceBuilderInfo', () => {
  const sentences = [
    { sentence: 'She goes to school by bus.' },
    { sentence: 'We are learning English together.', hint: 'Present continuous' },
    { sentence: 'Do you like my new cat?' },
  ];

  test('valid file passes strict rules', () => {
    expect(validateSentenceBuilderInfo({ user, sentences }, { strict: true })).toEqual([]);
  });

  test('sentence length must be between 4 and 15 words', () => {
    const errors = validateSentenceBuilderInfo({ user, sentences: [{ sentence: 'Go home.' }] });
    expect(errors).toEqual([expect.stringContaining('between 4 and 15 words (found 2)')]);
  });

  test('strict mode checks capital letter, final punctuation and count', () => {
    const errors = validateSentenceBuilderInfo({ user, sentences: [{ sentence: 'she goes to school' }] }, { strict: true });
    expect(errors).toEqual([
      expect.stringContaining('capital letter'),
      expect.stringContaining('end the sentence'),
      expect.stringContaining('at least 3 sentences'),
    ]);
  });

  test('detects repeated sentences and empty hints', () => {
    const errors = validateSentenceBuilderInfo({
      user,
      sentences: [{ sentence: 'I like green apples.' }, { sentence: 'i like green  apples.', hint: '' }],
    });
    expect(errors).toEqual([
      expect.stringContaining('hint must be a non-empty string'),
      expect.stringContaining('duplicate sentence'),
    ]);
  });
});

describe('validateErrorHunterInfo', () => {
  const item = (sentence, wrong, correct = 'fixed') => ({
    sentence,
    wrong,
    correct,
    explanation: 'Because grammar.',
  });
  const errors = [
    item("She don't like coffee.", "don't", "doesn't"),
    item('Yesterday we goed home.', 'goed', 'went'),
    item('There are much cats here.', 'much', 'many'),
  ];

  test('valid file passes strict rules', () => {
    expect(validateErrorHunterInfo({ user, errors }, { strict: true })).toEqual([]);
  });

  test('the mistake must appear in the sentence', () => {
    expect(validateErrorHunterInfo({ user, errors: [item('She goes to work.', 'go')] })).toEqual([
      expect.stringContaining('"go" must appear in the sentence'),
    ]);
  });

  test('the mistake must be unique', () => {
    expect(validateErrorHunterInfo({ user, errors: [item('The cat saw the dog.', 'the')] })).toEqual([
      expect.stringContaining('appears 2 times'),
    ]);
  });

  test('correct must differ from wrong and every field is required', () => {
    const result = validateErrorHunterInfo({
      user,
      errors: [{ sentence: 'He go to work.', wrong: 'go', correct: 'Go', explanation: '' }],
    });
    expect(result).toEqual([
      expect.stringContaining('explanation must be a non-empty string'),
      expect.stringContaining('"correct" must be different'),
    ]);
  });
});

describe('validateFillBlankInfo', () => {
  const blank = (sentence, answer = 'goes', options = ['go', 'goes', 'going', 'gone']) => ({
    sentence,
    options,
    answer,
    explanation: 'Third person singular.',
  });
  const blanks = [
    blank('She ___ to school every day.'),
    blank('He ___ to work by bus.'),
    blank('My cat ___ outside at night.'),
  ];

  test('valid file passes strict rules', () => {
    expect(validateFillBlankInfo({ user, blanks }, { strict: true })).toEqual([]);
  });

  test.each([
    ['She goes to school.', '(found 0)'],
    ['She ___ to school ___ day.', '(found 2)'],
  ])('"%s" needs exactly one blank', (sentence, found) => {
    expect(validateFillBlankInfo({ user, blanks: [blank(sentence)] })).toEqual([
      expect.stringContaining(`exactly one blank "___" ${found}`),
    ]);
  });

  test('the blank needs at least three underscores', () => {
    expect(validateFillBlankInfo({ user, blanks: [blank('She __ to school.')] })).toEqual([
      expect.stringContaining('at least three underscores'),
    ]);
  });

  test('exactly 4 different options and the answer is one of them', () => {
    expect(validateFillBlankInfo({ user, blanks: [blank('She ___ home.', 'goes', ['go', 'goes', 'going'])] })).toEqual([
      expect.stringContaining('exactly 4 options (found 3)'),
    ]);
    expect(validateFillBlankInfo({ user, blanks: [blank('She ___ home.', 'goes', ['go', 'goes', 'Go', 'gone'])] })).toEqual([
      expect.stringContaining('options must not repeat'),
    ]);
    expect(validateFillBlankInfo({ user, blanks: [blank('She ___ home.', 'Goes')] })).toEqual([
      expect.stringContaining('"answer" must be exactly one of the options'),
    ]);
  });

  test('the explanation is required and short', () => {
    expect(validateFillBlankInfo({ user, blanks: [{ ...blank('She ___ home.'), explanation: '' }] })).toEqual([
      expect.stringContaining('explanation must be a non-empty string'),
    ]);
    expect(validateFillBlankInfo({ user, blanks: [{ ...blank('She ___ home.'), explanation: 'x'.repeat(161) }] })).toEqual([
      expect.stringContaining('keep the explanation short'),
    ]);
  });

  test('a word repeated around the blank is reported', () => {
    expect(validateFillBlankInfo({ user, blanks: [blank('It must ___ rained.', 'must have', ['must have', 'can', 'may', 'will'])] })).toEqual([
      expect.stringContaining('"It must must have rained."'),
    ]);
  });

  test('strict mode: duplicates, unknown keys, shape and minimum count', () => {
    const errors = validateFillBlankInfo(
      { user, blanks: [{ ...blank('she ___ home'), hint: 'x' }, blank('She  ___ home')] },
      { strict: true },
    );
    expect(errors).toEqual([
      expect.stringContaining('capital letter'),
      expect.stringContaining('end the sentence'),
      expect.stringContaining('blanks[0]: unexpected key "hint"'),
      expect.stringContaining('end the sentence'),
      expect.stringContaining('duplicate sentence'),
      expect.stringContaining('at least 3 sentences (found 2)'),
    ]);
  });
});

describe('content types', () => {
  test('cross duplicates work for game items', () => {
    const errors = findCrossDuplicates(
      [
        { studentCode: 'A', info: { sentences: [{ sentence: 'I like cats a lot.' }] } },
        { studentCode: 'B', info: { sentences: [{ sentence: 'I like  cats a lot.' }] } },
      ],
      CONTENT_TYPES['sentence-builder'],
    );
    expect(errors).toEqual([expect.stringContaining('from B already exists in A')]);
  });

  test.each([
    [{ words: [] }, 'vocabulary'],
    [{ sentences: [] }, 'sentence-builder'],
    [{ errors: [] }, 'error-hunter'],
    [{ blanks: [] }, 'fill-blank'],
    [{ topics: [] }, 'quiz'],
  ])('detectContentType(%j) = %s', (info, type) => {
    expect(detectContentType(info)).toBe(type);
  });

  test('countItems uses the right list for each type', () => {
    expect(countItems('error-hunter', { errors: [1, 2] })).toBe(2);
    expect(countItems('fill-blank', { blanks: [1, 2, 3] })).toBe(3);
    expect(countItems('quiz', { topics: [{ questions: [1, 2, 3] }] })).toBe(3);
    expect(getContentType(undefined)).toBe(CONTENT_TYPES.quiz);
  });

  test('an unknown content type is an error, not a silent quiz', () => {
    expect(() => getContentType('sentence_builder')).toThrow('Unknown content type "sentence_builder"');
  });

  test.each([
    ['sentencebuilder', 'sentences'],
    ['errorhunter', 'errors'],
    ['fillblank', 'blanks'],
  ])('template for %s has the right structure and is valid except placeholders', (topic, key) => {
    const info = buildInfoTemplate({
      kind: 'quiz',
      topic,
      username: 'Ana',
      studentCode: '2212345-3743',
      profileImage: 'https://github.com/ana.png',
      socialNetwork: 'instagram',
      socialLink: 'ana',
    });
    expect(Object.keys(info)).toEqual(['user', key]);
    const type = detectContentType(info);
    expect(getContentType(type).validate(info)).toEqual([]);
    expect(getContentType(type).validate(info, { strict: true })).toContainEqual(
      expect.stringContaining('replace the template text'),
    );
  });
});
