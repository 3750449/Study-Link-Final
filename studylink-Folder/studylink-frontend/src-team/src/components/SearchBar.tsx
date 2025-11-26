import "./SearchBar.css";

type Props = {
  value: string;
  onChange: (v: string) => void;
  courses: string[];
  active: string;
  onPick: (c: string) => void;
};

export default function SearchBar({ value, onChange, courses, active, onPick }: Props) {
  return (
    <div className="searchbar">
      <input
        className="form-control"
        placeholder="Search notes…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ maxWidth: 300 }}
      />
      <div className="d-flex align-items-center gap-2">
        <label className="text-muted">Filter:</label>
        <select className="form-select" value={active} onChange={(e) => onPick(e.target.value)}>
          {courses.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
