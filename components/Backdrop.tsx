/** Soft ambient background shared by every screen. */
export default function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <span className="orb orb-1" />
      <span className="orb orb-2" />
      <span className="orb orb-3" />
      <span className="grid-sheen" />
    </div>
  );
}
