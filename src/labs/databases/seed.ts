// Fictional college, seed version 1. IDs give learners stable join keys.
export const seedSql = `
CREATE TABLE departments (
    department_id INTEGER PRIMARY KEY,
    department_name TEXT NOT NULL UNIQUE
);

CREATE TABLE students (
    student_id INTEGER PRIMARY KEY,
    student_name TEXT NOT NULL,
    department_id INTEGER REFERENCES departments(department_id),
    total_marks INTEGER NOT NULL CHECK (total_marks BETWEEN 0 AND 100)
);

CREATE TABLE courses (
    course_id INTEGER PRIMARY KEY,
    course_name TEXT NOT NULL UNIQUE
);

CREATE TABLE enrollments (
    student_id INTEGER NOT NULL REFERENCES students(student_id),
    course_id INTEGER NOT NULL REFERENCES courses(course_id),
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    PRIMARY KEY (student_id, course_id)
);

INSERT INTO departments (department_id, department_name)
VALUES (1, 'Computing'), (2, 'Electronics'), (3, 'Design');

INSERT INTO students (student_id, student_name, department_id, total_marks)
VALUES
    (1, 'Anika', 1, 78),
    (2, 'Biren', 1, 62),
    (3, 'Charu', 2, 78),
    (4, 'Dev', NULL, 49),
    (5, 'Esha', 2, 88);

INSERT INTO courses (course_id, course_name)
VALUES (10, 'Databases'), (20, 'Programming'), (30, 'Digital Logic');

INSERT INTO enrollments (student_id, course_id, score)
VALUES (1, 10, 80), (1, 20, 75), (2, 10, NULL), (3, 20, 90), (5, 10, 88);
`
