/** Ondas neon do fundo (decorativas, animação só em CSS). */
export function Waves() {
  const paths = Array.from({ length: 9 }, (_, i) => {
    const y = 60 + i * 9
    const a = 12 + (i % 3) * 8
    return `M -50 ${y} C 200 ${y - a}, 400 ${y + a}, 700 ${y} S 1200 ${y - a}, 1500 ${y + a / 2}`
  })
  return (
    <div className="waves">
      <svg viewBox="0 0 1440 160" preserveAspectRatio="none">
        {paths.map((d, i) => <path key={i} d={d} />)}
      </svg>
    </div>
  )
}
