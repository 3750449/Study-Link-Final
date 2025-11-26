// src/pages/AboutUs.tsx
import "./AboutUs.css";

export default function AboutUs() {
  return (
    <section className="about container" style={{ color: "#fff" }}>
      <h2 className="mb-3">About StudyLink</h2>
      <p className="lead">
        StudyLink is a lightweight notes app for classes—search, filter, and edit notes fast.
      </p>

      <div className="row g-4 mt-2">
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <h5 className="card-title">Our Mission</h5>
              <p className="card-text">
                
Problem: Students struggle to collaborate outside of class. Notes are scattered across chats, and finding reliable study partners is difficult.Why important: Better collaboration improves grades, reduces stress, and builds peer support.
              </p>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <h5 className="card-title">What You Can Do</h5>
              <ul className="m-0">
                <li>Create notes by course</li>
                <li>Search titles and content</li>
                <li>Quick-edit or delete notes</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <hr className="my-4" />
      <p className="text-muted m-0">
        This page is static—no API calls required.
      </p>
    </section>
  );
}
