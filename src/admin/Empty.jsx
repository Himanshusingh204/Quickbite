/** What a screen shows when it has nothing yet, with the next thing to do. */
export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className="empty-state">
      {Icon && <Icon aria-hidden="true" />}
      <b>{title}</b>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
