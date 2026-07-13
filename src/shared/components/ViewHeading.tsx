type ViewHeadingProps = {
  eyebrow: string
  title: string
  description: string
}

export function ViewHeading({
  eyebrow,
  title,
  description,
}: ViewHeadingProps) {
  return (
    <section className="welcome-section">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>
    </section>
  )
}
