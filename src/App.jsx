import { useState, useEffect } from "react";

// Initial sample data conforming to {id, class_name, total_class, class_present, class_absent, required_attendance}

function App() {
  // Persistence state
  const [classes, setClasses] = useState(() => {
    let saved = localStorage.getItem("attendance_classes") ?? "[]";
    console.log(saved);

    return JSON.parse(saved);
  });

  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("darkMode");
    if (saved !== null) {
      return JSON.parse(saved);
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [filterMode, setFilterMode] = useState("all");

  // Modal form
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [newClassName, setNewClassName] = useState("");
  const [newTotalClass, setNewTotalClass] = useState("");
  const [newRequiredAttendance, setNewRequiredAttendance] = useState("75");
  const [formError, setFormError] = useState("");

  // Sync theme
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("darkMode", JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem("attendance_classes", JSON.stringify(classes));
  }, [classes]);

  // Handle Add Class
  const handleAddClass = (e) => {
    e.preventDefault();
    if (!newClassName.trim()) {
      setFormError("Class name is required.");
      return;
    }

    const totalVal = parseInt(newTotalClass);
    if (isNaN(totalVal) || totalVal <= 0) {
      setFormError("Total classes must be a number greater than 0.");
      return;
    }

    const reqVal = parseInt(newRequiredAttendance);
    if (isNaN(reqVal) || reqVal < 0 || reqVal > 100) {
      setFormError(
        "Required attendance must be a percentage between 0 and 100.",
      );
      return;
    }

    const newClass = {
      id: crypto.randomUUID(),
      class_name: newClassName.trim(),
      total_class: totalVal,
      class_present: 0,
      class_absent: 0,
      required_attendance: reqVal,
    };

    setClasses([newClass, ...classes]);

    // Reset Form
    setNewClassName("");
    setNewTotalClass("");
    setNewRequiredAttendance("75");
    setFormError("");
    setIsModalOpen(false);
  };

  // Quick Adjustment handler with remaining check constraints
  const adjustCount = (id, field, delta) => {
    setClasses((prevClasses) =>
      prevClasses.map((cls) => {
        if (cls.id === id) {
          const currentVal = cls[field] || 0;

          // If incrementing, make sure we have remaining slots
          if (delta > 0) {
            const currentRemaining =
              cls.total_class - cls.class_present - cls.class_absent;
            if (currentRemaining <= 0) return cls;
          }

          const newVal = Math.max(0, currentVal + delta);
          return { ...cls, [field]: newVal };
        }
        return cls;
      }),
    );
  };

  // Quick Adjustment for Remaining students (modifies total_class)
  const adjustRemaining = (id, delta) => {
    setClasses((prevClasses) =>
      prevClasses.map((cls) => {
        if (cls.id === id) {
          const currentRemaining =
            cls.total_class - cls.class_present - cls.class_absent;
          if (delta < 0 && currentRemaining <= 0) return cls;

          const newTotal = Math.max(
            cls.class_present + cls.class_absent,
            cls.total_class + delta,
          );
          return { ...cls, total_class: newTotal };
        }
        return cls;
      }),
    );
  };

  // Delete Class
  const handleDeleteClass = (id, name) => {
    if (window.confirm(`Are you sure you want to delete "${name}"?`)) {
      setClasses((prevClasses) => prevClasses.filter((cls) => cls.id !== id));
    }
  };

  // Export classes to dat.json
  const handleExport = () => {
    try {
      const dataStr = JSON.stringify(classes, null, 2);
      const blob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "dat.json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      alert("Failed to export data: " + error.message);
    }
  };

  // Import classes from JSON
  const handleImport = (e) => {
    if(!confirm('This will change all your data\nThis Action cannot be undone'))return;
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        
        if (Array.isArray(data)) {
          const isValid = data.every((cls) => {
            return (
              typeof cls === "object" &&
              cls !== null &&
              typeof cls.class_name === "string" &&
              typeof cls.total_class === "number" &&
              cls.total_class >= 0 &&
              typeof cls.class_present === "number" &&
              cls.class_present >= 0 &&
              typeof cls.class_absent === "number" &&
              cls.class_absent >= 0
            );
          });

          if (isValid) {
            const sanitized = data.map((cls) => ({
              id: cls.id || crypto.randomUUID(),
              class_name: cls.class_name,
              total_class: cls.total_class,
              class_present: cls.class_present,
              class_absent: cls.class_absent,
              required_attendance: typeof cls.required_attendance === "number" && cls.required_attendance >= 0 && cls.required_attendance <= 100 
                ? cls.required_attendance 
                : 75,
            }));

            setClasses(sanitized);
            alert("Data imported successfully!");
          } else {
            alert("Invalid file format. The file does not match the required schema.");
          }
        } else {
          alert("Invalid file format. The root element must be a JSON array.");
        }
      } catch (err) {
        alert("Error parsing JSON file. Please make sure it's a valid JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = ""; // Reset file input
  };

  // Filter & Sort Logic
  const processedClasses = classes
    .filter((cls) => {
      const nameMatch = cls.class_name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const classRemaining =
        cls.total_class - cls.class_present - cls.class_absent;

      if (filterMode === "pending") return nameMatch && classRemaining > 0;
      if (filterMode === "completed") return nameMatch && classRemaining === 0;
      return nameMatch;
    })
    .sort((a, b) => {
      if (sortBy === "name") return a.class_name.localeCompare(b.class_name);
      if (sortBy === "present") return b.class_present - a.class_present;
      if (sortBy === "absent") return b.class_absent - a.class_absent;

      if (sortBy === "remaining") {
        const remA = a.total_class - a.class_present - a.class_absent;
        const remB = b.total_class - b.class_present - b.class_absent;
        return remB - remA;
      }
      return 0;
    });

  return (
    <div className="min-h-screen">
      {/* HEADER SECTION */}
      <header className="app-header">
        <div className="max-w-7xl px-4 py-4 header-container">
          <div className="logo-section">
            <div className="logo-wrapper">
              <span className="logo-icon">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                  />
                </svg>
              </span>
              <div>
                <h1 className="logo-title">Attendance Recorder</h1>
              </div>
            </div>

            <div className="header-controls">
              <button
                onClick={handleExport}
                className="header-action-btn"
                title="Export Data as dat.json"
              >
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
                <span>Export</span>
              </button>

              <button
                onClick={() => document.getElementById("import-file-input").click()}
                className="header-action-btn"
                title="Import Data from JSON"
              >
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
                <span>Import</span>
              </button>
              <input
                type="file"
                id="import-file-input"
                accept=".json"
                onChange={handleImport}
                style={{ display: "none" }}
              />

              {/* Dark Mode Toggle */}
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="theme-toggle-btn"
                aria-label="Toggle Theme"
                style={{ marginLeft: "0.5rem" }}
              >
                {darkMode ? (
                  <svg
                    className="sun-icon"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.364l-.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z"
                    />
                  </svg>
                ) : (
                  <svg
                    className="moon-icon"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl px-4 py-8 pb-32">
        {/* SEARCH, FILTER & SORT BAR */}
        <section className="controls-bar">
          {/* Search bar */}
          <div className="search-wrapper">
            <span className="search-icon">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </span>
            <input
              type="text"
              placeholder="Search classes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>

          <div className="filters-wrapper">
            {/* Filter Tabs */}
            <div className="filter-tabs">
              <button
                onClick={() => setFilterMode("all")}
                className={`filter-tab ${filterMode === "all" ? "active" : ""}`}
              >
                All
              </button>
              <button
                onClick={() => setFilterMode("pending")}
                className={`filter-tab ${filterMode === "pending" ? "active" : ""}`}
              >
                Pending Mark
              </button>
              <button
                onClick={() => setFilterMode("completed")}
                className={`filter-tab ${filterMode === "completed" ? "active" : ""}`}
              >
                Completed
              </button>
            </div>

            {/* Sort Dropdown */}
            <div className="sort-wrapper">
              <span className="sort-label">Sort by</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="sort-select"
              >
                <option value="name">Class Name</option>
                <option value="present">Most Present</option>
                <option value="absent">Most Absent</option>
                <option value="remaining">Most Remaining</option>
              </select>
            </div>
          </div>
        </section>

        {/* CLASSES LISTING */}
        {processedClasses.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </span>
            <h3 className="empty-state-title">No classes found</h3>
            <p className="empty-state-desc">
              We couldn't find any classes matching your criteria. Create a new
              class to get started recording attendance!
            </p>
          </div>
        ) : (
          <div className="classes-grid">
            {processedClasses.map((cls) => {
              const classMarked = cls.class_present + cls.class_absent;
              const classRemaining =
                cls.total_class - cls.class_present - cls.class_absent;
              const rate =
                classMarked > 0
                  ? ((cls.class_present / classMarked) * 100).toFixed(0)
                  : "0";
              const percentMarked =
                cls.total_class > 0 ? (classMarked / cls.total_class) * 100 : 0;
              const reqAttendance = cls.required_attendance || 75;

              return (
                <div key={cls.id} className="class-card">
                  {/* Top line of card */}
                  <div>
                    <div className="card-top">
                      <div>
                        <h2 className="class-name">{cls.class_name}</h2>
                        <span className="class-total">
                          Classes: {cls.total_class} classes (Required:{" "}
                          {reqAttendance}%)
                        </span>
                      </div>

                      <button
                        onClick={() =>
                          handleDeleteClass(cls.id, cls.class_name)
                        }
                        className="delete-card-btn"
                        title="Delete Class"
                      >
                        <svg
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    </div>

                    <div className="card-progress-section">
                      <span className="rate-text block">
                        {cls.class_present} of required{" "}
                        {Math.ceil(
                          (cls.total_class * cls.required_attendance) / 100,
                        )}{" "}
                        marked present.
                      </span>

                      {parseInt(cls.class_present) <
                      Math.ceil(
                        (cls.total_class * cls.required_attendance) / 100,
                      ) ? (
                        <span
                          className={`rate-text block ${
                            parseInt(cls.class_present) + classRemaining >=
                            Math.ceil(
                              (cls.total_class * cls.required_attendance) / 100,
                            )
                              ?Math.ceil((cls.total_class * cls.required_attendance) / 100) - cls.class_present < cls.required_attendance/100 * classRemaining
                                ? "good"
                                : "medium"
                              : "bad"
                          }`}
                        >
                          {parseInt(cls.class_present) + classRemaining >=
                          Math.ceil(
                            (cls.total_class * cls.required_attendance) / 100,
                          )
                            ? `Attend ${Math.ceil((cls.total_class * cls.required_attendance) / 100) - cls.class_present} of ${classRemaining} classes.`
                            : `Completing ${cls.required_attendance} is not possible`}
                        </span>
                      ) : (
                        <span className="rate-text block good">
                          Completed {cls.required_attendance}% Attendance
                        </span>
                      )}
                    </div>

                    {/* Marked Progress bar */}
                    <div className="card-progress-section">
                      <div className="card-progress-labels">
                        <span className="marked-text">
                          {classMarked} of {cls.total_class} Marked (
                          {percentMarked.toFixed(0)}%)
                        </span>
                        <span
                          className={`rate-text ${
                            parseInt(rate) >= reqAttendance
                              ? "good"
                              : parseInt(rate) >= reqAttendance - 10
                                ? "medium"
                                : "bad"
                          }`}
                        >
                          {rate}% Present
                        </span>
                      </div>
                      <div className="card-progress-bar">
                        <div
                          className="card-progress-fill"
                          style={{ width: `${percentMarked}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Attendance Controls - Three Data Fields (Present, Absent, Remaining) */}
                  <div className="card-controls">
                    {/* Present field */}
                    <div className="control-row">
                      <span className="control-label">
                        <span className="indicator-dot present" />
                        Present: <strong>{cls.class_present}</strong>
                      </span>
                      <div className="buttons-group">
                        <button
                          type="button"
                          onClick={() =>
                            adjustCount(cls.id, "class_present", -1)
                          }
                          className="adjust-btn"
                          aria-label="Decrease Present"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            adjustCount(cls.id, "class_present", 1)
                          }
                          className="adjust-btn"
                          disabled={classRemaining <= 0}
                          style={{
                            opacity: classRemaining <= 0 ? 0.4 : 1,
                            cursor:
                              classRemaining <= 0 ? "not-allowed" : "pointer",
                          }}
                          aria-label="Increase Present"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Absent field */}
                    <div className="control-row">
                      <span className="control-label">
                        <span className="indicator-dot absent" />
                        Absent: <strong>{cls.class_absent}</strong>
                      </span>
                      <div className="buttons-group">
                        <button
                          type="button"
                          onClick={() =>
                            adjustCount(cls.id, "class_absent", -1)
                          }
                          className="adjust-btn"
                          aria-label="Decrease Absent"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustCount(cls.id, "class_absent", 1)}
                          className="adjust-btn"
                          disabled={classRemaining <= 0}
                          style={{
                            opacity: classRemaining <= 0 ? 0.4 : 1,
                            cursor:
                              classRemaining <= 0 ? "not-allowed" : "pointer",
                          }}
                          aria-label="Increase Absent"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Remaining field */}
                    <div className="control-row">
                      <span className="control-label">
                        <span className="indicator-dot remaining" />
                        Remaining: <strong>{classRemaining}</strong>
                      </span>
                      <div className="buttons-group">
                        <button
                          type="button"
                          onClick={() => adjustRemaining(cls.id, -1)}
                          className="adjust-btn"
                          disabled={classRemaining <= 0}
                          style={{
                            opacity: classRemaining <= 0 ? 0.4 : 1,
                            cursor:
                              classRemaining <= 0 ? "not-allowed" : "pointer",
                          }}
                          aria-label="Decrease Remaining"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustRemaining(cls.id, 1)}
                          className="adjust-btn"
                          aria-label="Increase Remaining"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* FLOATING ACTION BUTTON (BOTTOM-RIGHT) */}
      <div className="floating-container">
        <button
          onClick={() => setIsModalOpen(true)}
          className="fab-btn"
          aria-label="Add New Class"
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              d="M12 4v16m8-8H4"
            />
          </svg>
          <span>Add Class</span>
        </button>
      </div>

      {/* ADD CLASS MODAL OVERLAY */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header">
              <h3 className="modal-title">
                <span className="modal-title-icon">
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </span>
                Add New Class
              </h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setFormError("");
                }}
                className="close-modal-btn"
                aria-label="Close modal"
              >
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAddClass}>
              {formError && <div className="form-error">{formError}</div>}

              <div className="form-group">
                <label className="form-label">Class Name</label>
                <input
                  type="text"
                  placeholder="e.g. Mathematics 101"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="form-input"
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Total Classes
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 30"
                  value={newTotalClass}
                  onChange={(e) => setNewTotalClass(e.target.value)}
                  className="form-input"
                />
              </div>

              {/* Required attendance field */}
              <div className="form-group">
                <label className="form-label">Required Attendance (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="e.g. 75"
                  value={newRequiredAttendance}
                  onChange={(e) => setNewRequiredAttendance(e.target.value)}
                  className="form-input"
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setFormError("");
                  }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
