// src/components/SearchBar.tsx
type Props = {
  value: string;
  onChange: (s: string) => void;
  courses: string[];
  active: string | "ALL";
  onPick: (c: string | "ALL") => void;
};

export default function SearchBar({ value, onChange, courses, active, onPick }: Props) {
  return (
    <div className="searchbar">
      <input
        placeholder="Search title/course/content…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ marginRight: 8 }}
      />
      <select value={active} onChange={(e) => onPick(e.target.value as any)}>
        {courses.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
    </div>
  );
}
