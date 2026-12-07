import content from '../../api/app/lesson_learning.json'

type LessonQuestion = {
  id: number
  difficulty: string
  prompt: string
  choices: string[]
  answer: number
  explanation: string
}

const entries: Record<string, { problem: string; baseline: string; questions: LessonQuestion[] }> = content

export function learningFor(path: string) {
  return entries[path.replace(/^\/lessons\//, '')]
}
