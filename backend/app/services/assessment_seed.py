from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.assessment import CourseAssignment, CourseQuiz, QuizQuestion
from app.models.course import Course
from app.services.course_seed import ensure_initial_courses_seeded

_ASSIGNMENT_SEEDS = {
    "python-programming-for-beginners": [
        {
            "title": "Python Control Flow & File Expense Summary",
            "description": "Write a Python script using functions, dictionaries, and file I/O to parse expense entries and summarize totals by category.",
            "instructions": (
                "Implement `summarize_expenses(lines: list[str]) -> dict[str, float]` handling invalid "
                "numeric values safely with try/except. Submit your Python code or GitHub repository URL."
            ),
            "difficulty": "beginner",
            "evaluation_criteria": [
                "Uses dictionary aggregation accurately",
                "Handles malformed amounts with ValueError exception handling",
                "Includes clean function signatures and edge-case handling for empty input",
            ],
            "due_days_after_enroll": 14,
        }
    ],
    "dsa-with-python": [
        {
            "title": "Sliding Window & Two-Pointer Problem Set",
            "description": "Design O(n) solutions for longest substring without repeating characters and two-sum in a sorted array.",
            "instructions": (
                "Provide Python implementations with time/space complexity analysis in comments. "
                "Explain why each approach avoids O(n^2) nested loops."
            ),
            "difficulty": "intermediate",
            "evaluation_criteria": [
                "Achieves O(n) time complexity using hashing or two pointers",
                "Correctly states time and auxiliary space complexity",
                "Handles empty strings and single-element arrays",
            ],
            "due_days_after_enroll": 21,
        }
    ],
    "html-and-css-fundamentals": [
        {
            "title": "Responsive Student Portfolio Page",
            "description": "Build an accessible semantic HTML5 + CSS Grid/Flexbox portfolio page with mobile and desktop layouts.",
            "instructions": (
                "Include header navigation, hero, projects grid, and contact form with proper `<label>` "
                "associations. Share your code snippet or GitHub repository URL."
            ),
            "difficulty": "beginner",
            "evaluation_criteria": [
                "Uses semantic landmarks (header, main, section, footer)",
                "Responsive layout adapts cleanly via Flexbox/Grid and media queries",
                "Accessible labels and alt attributes included",
            ],
            "due_days_after_enroll": 14,
        }
    ],
    "java-programming-for-beginners": [
        {
            "title": "OOP Student Record Manager in Java",
            "description": "Model Student and Course classes using encapsulation, constructors, and ArrayList/array traversal.",
            "instructions": (
                "Create a `Student` class with private fields, constructor validation, and a `displaySummary()` method. "
                "Submit your Java code or GitHub link."
            ),
            "difficulty": "beginner",
            "evaluation_criteria": [
                "Fields are private with validated getters/setters or constructor checks",
                "Proper use of classes, objects, and @Override toString()",
                "Compilable, clean Java syntax",
            ],
            "due_days_after_enroll": 14,
        }
    ],
}

_QUIZ_SEEDS = {
    "python-programming-for-beginners": [
        {
            "title": "Python Fundamentals Final Assessment",
            "topic": "Python Programming",
            "description": "Evaluates data types, loops, collections, functions, and exception handling.",
            "passing_percentage": 70,
            "time_limit_minutes": 15,
            "is_final_assessment": True,
            "questions": [
                {
                    "question_text": "What is the output of `7 // 2` in Python 3?",
                    "question_type": "single_choice",
                    "options": ["3.5", "3", "4", "Error"],
                    "correct_options": [1],
                    "explanation": "`//` performs floor integer division, so `7 // 2` evaluates to `3`.",
                    "code_snippet": "print(7 // 2)",
                },
                {
                    "question_text": "Which Python data structures are immutable or hashable by default? (Select all that apply)",
                    "question_type": "multiple_select",
                    "options": ["list", "tuple of ints", "str", "dict"],
                    "correct_options": [1, 2],
                    "explanation": "`str` and tuples of immutable items (`tuple of ints`) are immutable and hashable; `list` and `dict` are mutable.",
                    "code_snippet": None,
                },
                {
                    "question_text": "What is the best practice for opening files so they close automatically even if an exception occurs?",
                    "question_type": "single_choice",
                    "options": [
                        "f = open('a.txt') without close()",
                        "Use a `with open('a.txt') as f:` context manager",
                        "Import gc and call gc.collect()",
                        "Use try/pass",
                    ],
                    "correct_options": [1],
                    "explanation": "Context managers (`with open(...)`) guarantee file closure when exiting the block.",
                    "code_snippet": None,
                },
            ],
        }
    ],
    "dsa-with-python": [
        {
            "title": "DSA Patterns & Complexity Assessment",
            "topic": "DSA with Python",
            "description": "Tests Big-O analysis, hashing, two pointers, sliding window, and stacks/queues.",
            "passing_percentage": 70,
            "time_limit_minutes": 20,
            "is_final_assessment": True,
            "questions": [
                {
                    "question_text": "Which structure provides O(1) pops from both ends in Python?",
                    "question_type": "single_choice",
                    "options": ["list.pop(0)", "collections.deque", "tuple", "set"],
                    "correct_options": [1],
                    "explanation": "`collections.deque` supports O(1) `appendleft` and `popleft`, whereas `list.pop(0)` is O(n).",
                    "code_snippet": None,
                },
                {
                    "question_text": "What is the time complexity of standard binary search on a sorted array of size n?",
                    "question_type": "single_choice",
                    "options": ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
                    "correct_options": [1],
                    "explanation": "Each comparison halves the search space, yielding O(log n) time complexity.",
                    "code_snippet": None,
                },
                {
                    "question_text": "Select all problems well-suited for the sliding window or two-pointer technique:",
                    "question_type": "multiple_select",
                    "options": [
                        "Maximum sum subarray of size k",
                        "Pair with target sum in a sorted array",
                        "Shortest path in an arbitrary weighted graph",
                        "Longest substring without repeating characters",
                    ],
                    "correct_options": [0, 1, 3],
                    "explanation": "Fixed/variable subarray windows and sorted-pair search fit sliding window/two pointers; weighted graphs need Dijkstra/Bellman-Ford.",
                    "code_snippet": None,
                },
            ],
        }
    ],
    "html-and-css-fundamentals": [
        {
            "title": "HTML5 & Responsive CSS Final Quiz",
            "topic": "HTML & CSS",
            "description": "Covers semantic HTML, accessibility, box model, Flexbox, and Grid.",
            "passing_percentage": 70,
            "time_limit_minutes": 15,
            "is_final_assessment": True,
            "questions": [
                {
                    "question_text": "Which CSS rule ensures padding and border are included inside an element's declared width?",
                    "question_type": "single_choice",
                    "options": [
                        "box-sizing: content-box;",
                        "box-sizing: border-box;",
                        "display: inline;",
                        "overflow: hidden;",
                    ],
                    "correct_options": [1],
                    "explanation": "`box-sizing: border-box` keeps declared width inclusive of padding and border.",
                    "code_snippet": None,
                },
                {
                    "question_text": "Which HTML practices improve form and image accessibility? (Select all that apply)",
                    "question_type": "multiple_select",
                    "options": [
                        "Associating <label for='id'> with matching input id",
                        "Providing meaningful alt text on <img>",
                        "Replacing all buttons with clickable <div> tags",
                        "Using semantic landmarks like <main> and <nav>",
                    ],
                    "correct_options": [0, 1, 3],
                    "explanation": "Labels, alt text, and semantic landmarks aid keyboard and screen-reader users; plain `<div>` buttons lack keyboard semantics.",
                    "code_snippet": None,
                },
            ],
        }
    ],
    "java-programming-for-beginners": [
        {
            "title": "Java Core & OOP Final Assessment",
            "topic": "Java & OOP",
            "description": "Assesses Java syntax, strings, arrays, classes, and inheritance.",
            "passing_percentage": 70,
            "time_limit_minutes": 15,
            "is_final_assessment": True,
            "questions": [
                {
                    "question_text": "How should you compare two Java String values for content equality?",
                    "question_type": "single_choice",
                    "options": ["s1 == s2", "s1.equals(s2)", "s1 = s2", "s1.compare()"],
                    "correct_options": [1],
                    "explanation": "`==` compares object references, whereas `.equals()` compares string characters.",
                    "code_snippet": "String a = new String(\"hi\");\nString b = new String(\"hi\");",
                },
                {
                    "question_text": "Which statements about Java OOP are true? (Select all that apply)",
                    "question_type": "multiple_select",
                    "options": [
                        "A subclass uses `extends` to inherit from a superclass",
                        "`@Override` helps catch signature mismatches at compile time",
                        "Private fields are directly accessible outside the class without getters",
                        "Constructors initialize newly created objects",
                    ],
                    "correct_options": [0, 1, 3],
                    "explanation": "Subclasses use `extends`, `@Override` verifies method signatures, and constructors initialize objects; `private` fields restrict direct external access.",
                    "code_snippet": None,
                },
            ],
        }
    ],
}


def ensure_assessments_seeded(db: Session) -> None:
    """Seed real assignments and quizzes for published courses idempotently."""
    ensure_initial_courses_seeded(db)
    existing_quiz = db.scalar(select(CourseQuiz.id).limit(1))
    existing_assign = db.scalar(select(CourseAssignment.id).limit(1))
    if existing_quiz is not None and existing_assign is not None:
        return

    courses = list(db.scalars(select(Course).where(Course.is_published.is_(True))).all())
    for course in courses:
        if existing_assign is None:
            for idx, a_data in enumerate(_ASSIGNMENT_SEEDS.get(course.slug, [])):
                db.add(
                    CourseAssignment(
                        course_id=course.id,
                        title=a_data["title"],
                        description=a_data["description"],
                        instructions=a_data["instructions"],
                        difficulty=a_data["difficulty"],
                        evaluation_criteria=a_data["evaluation_criteria"],
                        is_mandatory=True,
                        due_days_after_enroll=a_data.get("due_days_after_enroll"),
                        order_index=idx,
                    )
                )

        if existing_quiz is None:
            for idx, qz_data in enumerate(_QUIZ_SEEDS.get(course.slug, [])):
                quiz = CourseQuiz(
                    course_id=course.id,
                    title=qz_data["title"],
                    topic=qz_data["topic"],
                    description=qz_data["description"],
                    passing_percentage=qz_data["passing_percentage"],
                    time_limit_minutes=qz_data.get("time_limit_minutes"),
                    is_final_assessment=qz_data["is_final_assessment"],
                    order_index=idx,
                )
                db.add(quiz)
                db.flush()

                for q_idx, q_data in enumerate(qz_data["questions"]):
                    db.add(
                        QuizQuestion(
                            quiz_id=quiz.id,
                            question_text=q_data["question_text"],
                            question_type=q_data["question_type"],
                            options=q_data["options"],
                            correct_options=q_data["correct_options"],
                            explanation=q_data["explanation"],
                            code_snippet=q_data.get("code_snippet"),
                            order_index=q_idx,
                        )
                    )

    db.commit()
