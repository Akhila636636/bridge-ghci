/** Shown on every screen that is a design and not a working feature. */
export function Mockup({ children }: { children: string }) {
  return (
    <p className="mockup" role="note">
      <b>Mockup</b> {children}
    </p>
  );
}
