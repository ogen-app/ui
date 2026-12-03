/**
 * What is wrong with one post of a thread, under it on the card (CON-557):
 * "Too long · 304 / 280", a post over its media cap, a stray-looking short
 * one. Worded by the panel off the same plan as the editor's seams and the
 * Checks row, so the three never disagree.
 *
 * An annotation rather than network chrome — X and Threads simply refuse the
 * post, so there is nothing authentic to reproduce, and "which post is wrong"
 * is unanswerable from the notes alone once a thread runs past a few posts.
 */
export function PostProblems({
  problems,
  color,
}: {
  problems: string[]
  /** The network's own danger colour, from `previewTheme`. */
  color: string
}) {
  if (problems.length === 0) return null
  return (
    <ul className="pt-1 font-semibold" style={{ color, fontSize: 12 }}>
      {problems.map((problem) => (
        <li key={problem}>{problem}</li>
      ))}
    </ul>
  )
}
