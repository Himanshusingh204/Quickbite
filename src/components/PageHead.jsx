/** Photo banner at the top of a page. The "camera" drifts slowly and moves with the scroll. */
export function PageHead({ image, title, children }) {
  return (
    <header className="page-head">
      <div className="page-head-media" aria-hidden="true"><img src={image} alt="" fetchPriority="high" /></div>
      <div className="wrap page-head-text">
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}
