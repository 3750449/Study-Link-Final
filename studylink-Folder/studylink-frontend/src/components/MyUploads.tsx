// FILE: src/components/MyUploads.tsx
type Props = {
  onViewFile: (fileId: number) => void;
  onClassClick: (classId: number | string) => void;
};

type Upload = { id: number; name: string; classId: string };

const demo: Upload[] = [
  { id: 101, name: "Syllabus.pdf", classId: "CSE370" },
  { id: 102, name: "Lecture_01.pdf", classId: "CSE370" },
  { id: 201, name: "HW1.docx", classId: "MATH200" },
];

export default function MyUploads({ onViewFile, onClassClick }: Props) {
  const classes = Array.from(new Set(demo.map(d => d.classId)));

  async function handleDelete(fileId: number): Promise<void> {
    // no-op placeholder; wire to API later
    console.log("delete", fileId);
  }

  return (
    <div className="mt-3">
      <div className="mb-2">
        {classes.map(c => (
          <button
            key={c}
            className="btn btn-outline-secondary btn-sm me-2"
            onClick={() => onClassClick(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <ul className="list-group">
        {demo.map(file => (
          <li key={file.id} className="list-group-item d-flex justify-content-between">
            <span>{file.name} <small className="text-muted">[{file.classId}]</small></span>
            <div className="d-flex gap-2">
              <button className="btn btn-link p-0" onClick={() => onViewFile(file.id)}>View</button>
              {/* wrapper returns void to satisfy Tile-like props */}
              <button className="btn btn-link p-0 text-danger" onClick={() => { void handleDelete(file.id); }}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
