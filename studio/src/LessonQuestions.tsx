import { useState } from 'react'
import { learningFor } from './lesson-learning'

export function LessonQuestions({ path, onAnswer }: { path: string; onAnswer?: (question: number, choice: number) => void }) {
  const lesson = learningFor(path)
  const [selected, setSelected] = useState<Record<number, number>>({})
  const [solved, setSolved] = useState<Set<number>>(new Set())
  const [checked, setChecked] = useState<Record<number, number>>({})
  if (!lesson) return null

  return (
    <section className="shell lesson-questions" id="lesson-questions" aria-labelledby="lesson-questions-title">
      <h2 id="lesson-questions-title">Practice questions</h2>
      <p>{solved.size} of {lesson.questions.length} correct</p>
      {lesson.questions.map(question => (
        <form key={question.id} onSubmit={event => {
          event.preventDefault()
          const choice = selected[question.id]
          if (choice === undefined) return
          setChecked(previous => ({ ...previous, [question.id]: choice }))
          if (choice === question.answer) setSolved(previous => new Set(previous).add(question.id))
          onAnswer?.(question.id, choice)
        }}>
          <fieldset>
            <legend><span>{question.difficulty}</span>{question.prompt}</legend>
            {question.choices.map((choice, index) => (
              <label key={choice}><input type="radio" name={`lesson-question-${question.id}`}
                checked={selected[question.id] === index}
                onChange={() => setSelected(previous => ({ ...previous, [question.id]: index }))} />{choice}</label>
            ))}
          </fieldset>
          <button type="submit" className="practice-action" disabled={selected[question.id] === undefined}>Check answer</button>
          {checked[question.id] !== undefined && <p className="question-feedback" role="status">
            {checked[question.id] === question.answer ? 'Correct. ' : 'Try again. '}{question.explanation}
          </p>}
        </form>
      ))}
    </section>
  )
}
