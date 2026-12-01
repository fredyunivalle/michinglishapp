import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { fillTheBlank, splitAtBlank } from '../../games/sentenceTools';
import { shuffleArray } from '../../helpers/shuffleArray';

/**
 * One Fill in the Blank exercise: choose the word that completes the sentence.
 * item: { sentence, options, answer, explanation }
 */
const FillBlankItem = ({ item, onDone }) => {
  const [options] = useState(() => shuffleArray(item.options));
  const [selected, setSelected] = useState(null);

  const answered = selected !== null;
  const isCorrect = answered && selected === item.answer;
  const [before, after] = splitAtBlank(item.sentence) || [item.sentence, ''];

  const variantFor = (option) => {
    if (!answered) return 'outline-primary';
    if (option === item.answer) return isCorrect ? 'success' : 'warning';
    if (option === selected) return 'danger';
    return 'outline-secondary';
  };

  return (
    <div>
      <h2 className="h5 mb-3">Fill in the blank ✏️</h2>

      <p className="fs-5 mb-4" data-testid="blank-sentence">
        {before}
        <span
          className={`px-2 border-bottom border-2 fw-semibold ${answered ? (isCorrect ? 'text-success' : 'text-danger') : ''}`}
          aria-label={answered ? selected : 'blank'}
        >
          {answered ? selected : '      '}
        </span>
        {after}
      </p>

      <div className="d-grid gap-2 mb-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }} role="group" aria-label="Answer options">
        {options.map((option) => (
          <Button
            key={option}
            variant={variantFor(option)}
            onClick={() => !answered && setSelected(option)}
            disabled={answered}
          >
            {option}
          </Button>
        ))}
      </div>

      {answered && (
        <div role="status">
          <p className={`fw-semibold ${isCorrect ? 'text-success' : 'text-danger'}`}>
            {isCorrect ? '✅ Correct!' : `❌ The answer was “${item.answer}”.`}
          </p>
          <p className="mb-1">
            <strong>Sentence:</strong> {fillTheBlank(item.sentence, item.answer)}
          </p>
          <p className="small text-muted">💡 {item.explanation}</p>
          <Button onClick={() => onDone(isCorrect)}>Next</Button>
        </div>
      )}
    </div>
  );
};

export default FillBlankItem;
