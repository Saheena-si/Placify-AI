from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.course import Course, CourseLesson, CourseModule

_SEED_COURSES = [
    {
        "title": "Python Programming for Beginners",
        "slug": "python-programming-for-beginners",
        "description": (
            "Master Python from zero experience: variables, operators, control flow, functions, "
            "core data structures, file handling, exceptions, and a capstone mini project."
        ),
        "category": "Programming",
        "difficulty": "beginner",
        "estimated_duration": "8 hours",
        "learning_objectives": [
            "Write clean Python programs using variables, loops, and conditionals",
            "Organize reusable code with functions and modules",
            "Work fluently with lists, tuples, dictionaries, and sets",
            "Read/write files safely and handle runtime exceptions",
        ],
        "syllabus": [
            "Module 1: Python Foundations",
            "Module 2: Control Flow and Functions",
            "Module 3: Data Structures, Files & Mini Project",
        ],
        "is_published": True,
        "modules": [
            {
                "title": "Module 1: Python Foundations",
                "description": "Syntax, variables, data types, and operators.",
                "lessons": [
                    (
                        "Introduction to Python",
                        "Learn how Python executes code, indentation rules, and writing your first script.",
                        "Python is an interpreted, high-level language prized for readability. Use `print()` to inspect values and `#` for comments.\n\n```python\nprint('Welcome to Placify AI!')\n```",
                        "Key takeaway: Indentation defines code blocks in Python.",
                        [{"title": "Official Python Tutorial", "url": "https://docs.python.org/3/tutorial/", "resource_type": "docs"}],
                    ),
                    (
                        "Variables and Data Types",
                        "Understand dynamic typing with int, float, str, and bool.",
                        "Variables bind names to objects in memory. Common primitive types: `int`, `float`, `str`, and `bool`.\n\n```python\nname = 'Aarav'\ncount = 5\nratio = 0.85\nis_ready = True\n```",
                        "Use `type(value)` to verify an object's runtime type.",
                        [{"title": "Python Built-in Types", "url": "https://docs.python.org/3/library/stdtypes.html", "resource_type": "docs"}],
                    ),
                    (
                        "Operators and Expressions",
                        "Arithmetic, comparison, logical, and assignment operators.",
                        "Python supports `+`, `-`, `*`, `/` (float division), `//` (floor division), `%` (modulo), and `**` (exponentiation), plus `and`, `or`, `not`.\n\n```python\nprint(7 // 2, 7 % 2, 2 ** 3)\n```",
                        "Modulo `%` is essential for divisibility and cyclic indexing.",
                        [],
                    ),
                ],
            },
            {
                "title": "Module 2: Control Flow and Functions",
                "description": "Decision making, iteration, and modular functions.",
                "lessons": [
                    (
                        "Conditional Statements",
                        "Branch execution with if, elif, and else.",
                        "Control program flow based on boolean conditions.\n\n```python\nscore = 82\nif score >= 90:\n    grade = 'A'\nelif score >= 70:\n    grade = 'B'\nelse:\n    grade = 'C'\n```",
                        "Always order `elif` conditions from most specific to most general.",
                        [],
                    ),
                    (
                        "Loops (for and while)",
                        "Iterate cleanly over ranges, sequences, and conditions.",
                        "`for` loops iterate over sequences like `range(n)`; `while` loops repeat until a condition becomes false.\n\n```python\nfor i in range(1, 6):\n    print(i * i)\n```",
                        "Prefer `enumerate()` when you need both index and value.",
                        [],
                    ),
                    (
                        "Functions and Scope",
                        "Define reusable functions with parameters and return values.",
                        "Functions encapsulate logic with `def` and return outputs cleanly.\n\n```python\ndef average(nums: list[float]) -> float:\n    return sum(nums) / len(nums) if nums else 0.0\n```",
                        "Avoid mutating default mutable arguments like `def f(x=[])`.",
                        [],
                    ),
                ],
            },
            {
                "title": "Module 3: Data Structures, Files & Mini Project",
                "description": "Collections, file I/O, exception safety, and project build.",
                "lessons": [
                    (
                        "Lists and Tuples",
                        "Ordered mutable lists vs immutable tuples.",
                        "Lists support `.append()`, slicing `arr[1:4]`, and comprehensions. Tuples are immutable ordered sequences.\n\n```python\nsquares = [x * x for x in range(5)]\ncoords = (10, 20)\n```",
                        "Tuples can serve as dictionary keys because they are hashable.",
                        [],
                    ),
                    (
                        "Dictionaries and Sets",
                        "Key-value lookups and unique unordered sets in O(1) average time.",
                        "Dictionaries map unique keys to values; sets store unique elements and support union/intersection.\n\n```python\nfreq = {}\nfor ch in 'placify':\n    freq[ch] = freq.get(ch, 0) + 1\n```",
                        "Use `dict.get(key, default)` to avoid KeyError.",
                        [],
                    ),
                    (
                        "File Handling",
                        "Safely read and write files with context managers.",
                        "Always use `with open(...)` so file descriptors close automatically.\n\n```python\nwith open('notes.txt', 'w', encoding='utf-8') as f:\n    f.write('Study log\\n')\n```",
                        "Specify `encoding='utf-8'` for cross-platform consistency.",
                        [],
                    ),
                    (
                        "Exception Handling",
                        "Handle invalid inputs and runtime failures gracefully.",
                        "Use `try / except / finally` to catch specific exceptions without swallowing unexpected errors.\n\n```python\ntry:\n    val = int('42')\nexcept ValueError:\n    val = 0\n```",
                        "Catch specific exception classes instead of bare `except:`.",
                        [],
                    ),
                    (
                        "Mini Project: Student Expense CLI",
                        "Combine functions, dictionaries, and file I/O into a small tracker.",
                        "Design a menu-driven expense tracker that stores categories, sums monthly spending, and persists entries to JSON.",
                        "Break the CLI into load, add_expense, summarize, and save functions.",
                        [],
                    ),
                ],
            },
        ],
    },
    {
        "title": "DSA with Python",
        "slug": "dsa-with-python",
        "description": (
            "Build placement-ready problem solving skills in Python covering complexity analysis, "
            "arrays, strings, hashing, two pointers, sliding window, sorting, recursion, and linear structures."
        ),
        "category": "DSA",
        "difficulty": "intermediate",
        "estimated_duration": "12 hours",
        "learning_objectives": [
            "Analyze time and space complexity using Big-O notation",
            "Apply hashing, two pointers, and sliding window patterns",
            "Implement binary search, merge/quick sort, and recursion cleanly",
            "Build and traverse linked lists, stacks, and queues",
        ],
        "syllabus": [
            "Module 1: Complexity & Linear Arrays",
            "Module 2: Patterns & Searching/Sorting",
            "Module 3: Recursion & Linear Data Structures",
        ],
        "is_published": True,
        "modules": [
            {
                "title": "Module 1: Complexity & Linear Arrays",
                "description": "Big-O analysis, arrays, strings, and hashing.",
                "lessons": [
                    (
                        "Time and Space Complexity",
                        "Measure algorithm scaling with Big-O notation.",
                        "Understand O(1), O(log n), O(n), O(n log n), and O(n^2) growth rates and auxiliary space tradeoffs.",
                        "Always check input constraints (e.g., n <= 10^5 implies O(n log n) or better).",
                        [],
                    ),
                    (
                        "Arrays",
                        "Traversal, prefix sums, and in-place manipulation.",
                        "Arrays give O(1) random access. Prefix sums answer range sum queries in O(1) after O(n) preprocessing.",
                        "Watch out for off-by-one boundaries when computing subarrays.",
                        [],
                    ),
                    (
                        "Strings",
                        "Immutability in Python, character frequency, and palindromes.",
                        "In Python strings are immutable; use `''.join(parts)` inside loops instead of repeated `+` concatenation.",
                        "Repeated string concatenation inside a loop degrades to O(n^2).",
                        [],
                    ),
                    (
                        "Hashing",
                        "Dictionaries and sets for O(1) average lookup.",
                        "Solve Two Sum, anagram checks, and duplicate detection in linear time using hash maps.",
                        "Hash maps trade O(n) extra space for O(n) time.",
                        [],
                    ),
                ],
            },
            {
                "title": "Module 2: Patterns & Searching/Sorting",
                "description": "Two pointers, sliding window, binary search, and sorting.",
                "lessons": [
                    (
                        "Two Pointers",
                        "Converging and fast/slow pointer patterns.",
                        "Use left/right pointers on sorted arrays to pair elements or partition arrays in-place.",
                        "Verify monotonicity before applying converging pointers.",
                        [],
                    ),
                    (
                        "Sliding Window",
                        "Fixed and variable-size contiguous subarray windows.",
                        "Maintain window invariants incrementally as `right` expands and `left` shrinks.",
                        "Each element enters and leaves the window at most once -> O(n).",
                        [],
                    ),
                    (
                        "Searching (Binary Search)",
                        "Logarithmic search on sorted spaces and answer spaces.",
                        "Use `mid = left + (right - left) // 2` and test loop invariants carefully.",
                        "Binary search applies whenever a predicate is monotonic.",
                        [],
                    ),
                    (
                        "Sorting",
                        "Merge sort, quicksort intuition, and Python's Timsort.",
                        "Understand O(n log n) divide-and-conquer sorting and custom sort keys.",
                        "Python's `sorted()` is stable.",
                        [],
                    ),
                ],
            },
            {
                "title": "Module 3: Recursion & Linear Data Structures",
                "description": "Recursion, linked lists, stacks, and queues.",
                "lessons": [
                    (
                        "Recursion",
                        "Base cases, recursive steps, and call stack frames.",
                        "Every recursive solution needs a clear terminating base case and smaller subproblem.",
                        "Draw the recursion tree to visualize time complexity.",
                        [],
                    ),
                    (
                        "Linked Lists",
                        "Node pointers, reversal, and cycle detection.",
                        "Practice dummy head nodes and Floyd's tortoise-and-hare pointer technique.",
                        "Dummy nodes simplify edge cases at the list head.",
                        [],
                    ),
                    (
                        "Stacks and Queues",
                        "LIFO stacks, FIFO deques, and monotonic stack problems.",
                        "Use Python lists for stacks and `collections.deque` for O(1) queue pops from the left.",
                        "Never use `list.pop(0)` for a queue—it is O(n).",
                        [],
                    ),
                ],
            },
        ],
    },
    {
        "title": "HTML and CSS Fundamentals",
        "slug": "html-and-css-fundamentals",
        "description": (
            "Learn semantic HTML5 structure, accessible forms, modern CSS selectors, box model, "
            "Flexbox, CSS Grid, responsive breakpoints, and build a personal portfolio page."
        ),
        "category": "Web Development",
        "difficulty": "beginner",
        "estimated_duration": "7 hours",
        "learning_objectives": [
            "Author semantic, accessible HTML5 documents",
            "Style layouts accurately using the CSS box model",
            "Build responsive page layouts with Flexbox and CSS Grid",
            "Create a responsive student portfolio webpage",
        ],
        "syllabus": [
            "Module 1: Semantic HTML5",
            "Module 2: CSS Core & Layouts",
            "Module 3: Responsive Design & Portfolio Project",
        ],
        "is_published": True,
        "modules": [
            {
                "title": "Module 1: Semantic HTML5",
                "description": "Document anatomy, headings, media, links, and forms.",
                "lessons": [
                    ("Introduction to HTML & Document Structure", "Understand DOCTYPE, html, head, body, and semantic landmarks.", "Use `<header>`, `<main>`, `<section>`, `<article>`, and `<footer>` for clear document hierarchy.", "Semantic tags improve accessibility and SEO.", [{"title": "MDN HTML Guide", "url": "https://developer.mozilla.org/en-US/docs/Learn/HTML", "resource_type": "docs"}]),
                    ("Headings, Paragraphs, Links, and Images", "Structure readable content, hyperlinks, and accessible images.", "Always include descriptive `alt` text on `<img>` elements and meaningful anchor text.", "Avoid generic 'click here' links.", []),
                    ("HTML Forms and Validation", "Build accessible forms using labels, inputs, and native validation attributes.", "Bind every `<label for=...>` to its input `id` for screen-reader and click usability.", "Use appropriate `type` attributes like `email` and `tel`.", []),
                ],
            },
            {
                "title": "Module 2: CSS Core & Layouts",
                "description": "Selectors, box model, Flexbox, and CSS Grid.",
                "lessons": [
                    ("CSS Selectors & Specificity", "Target elements cleanly using classes, attributes, and pseudo-classes.", "Prefer low-specificity reusable classes over deeply nested ID selectors.", "Specificity order: inline > ID > class/attr > element.", [{"title": "MDN CSS Reference", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS", "resource_type": "docs"}]),
                    ("The CSS Box Model", "Master content, padding, border, margin, and box-sizing.", "Set `box-sizing: border-box;` so padding and borders stay inside declared widths.", "Margins collapse vertically between adjacent blocks.", []),
                    ("Flexbox Layout", "Align items along main and cross axes cleanly.", "Use `display: flex`, `justify-content`, `align-items`, and `gap` for navbars and card rows.", "Flexbox excels at one-dimensional layouts.", []),
                    ("CSS Grid Layout", "Design two-dimensional multi-column layouts.", "Combine `grid-template-columns: repeat(auto-fit, minmax(240px, 1fr))` with `gap`.", "Use Grid for two-dimensional page sections.", []),
                ],
            },
            {
                "title": "Module 3: Responsive Design & Portfolio Project",
                "description": "Mobile-first media queries and capstone webpage.",
                "lessons": [
                    ("Responsive Design & Media Queries", "Adapt typography, spacing, and grids across mobile, tablet, and desktop.", "Design mobile-first base rules and enhance with `@media (min-width: 768px)`.", "Always include `<meta name='viewport' content='width=device-width, initial-scale=1.0' />`.", []),
                    ("Capstone: Responsive Student Portfolio", "Assemble hero, projects grid, skills, and contact form into a clean page.", "Combine semantic HTML, Flexbox header, Grid project cards, and responsive breakpoints.", "Test layout at 375px, 768px, and 1280px widths.", []),
                ],
            },
        ],
    },
    {
        "title": "Java Programming for Beginners",
        "slug": "java-programming-for-beginners",
        "description": (
            "Learn Java fundamentals from scratch: JVM basics, primitive types, operators, "
            "control flow, methods, arrays, and Object-Oriented Programming with classes and inheritance."
        ),
        "category": "Programming",
        "difficulty": "beginner",
        "estimated_duration": "9 hours",
        "learning_objectives": [
            "Compile and run Java programs with strong static typing",
            "Write control structures, methods, and array utilities",
            "Model real-world entities using classes, constructors, and encapsulation",
            "Apply inheritance and polymorphism cleanly in Java",
        ],
        "syllabus": [
            "Module 1: Java Syntax & Control Flow",
            "Module 2: Methods & Arrays",
            "Module 3: Object-Oriented Programming in Java",
        ],
        "is_published": True,
        "modules": [
            {
                "title": "Module 1: Java Syntax & Control Flow",
                "description": "JVM, variables, operators, conditions, and loops.",
                "lessons": [
                    ("Introduction to Java & JVM", "Understand bytecode, JDK vs JRE, and the `main` method entry point.", "Every Java application starts inside `public static void main(String[] args)`.\n\n```java\npublic class Main {\n  public static void main(String[] args) {\n    System.out.println(\"Hello Placify AI\");\n  }\n}\n```", "File name must match the public class name.", [{"title": "Oracle Java Tutorials", "url": "https://docs.oracle.com/javase/tutorial/", "resource_type": "docs"}]),
                    ("Variables, Primitive Types, and Operators", "Use int, double, boolean, char, String, and Java operators.", "Java is statically typed—declare variable types explicitly before use.", "Use `.equals()` to compare String contents instead of `==`.", []),
                    ("Conditions and Loops", "Control execution with if-else, switch, for, and while loops.", "Use enhanced `for (int x : arr)` when iterating over array elements.", "Keep loop bounds strict to avoid ArrayIndexOutOfBoundsException.", []),
                ],
            },
            {
                "title": "Module 2: Methods & Arrays",
                "description": "Reusable methods, overloading, and 1D/2D arrays.",
                "lessons": [
                    ("Methods and Method Overloading", "Write static/instance methods with clear return types and signatures.", "Method overloading defines multiple methods with the same name but different parameter lists.", "Return type alone does not distinguish overloaded methods.", []),
                    ("Arrays in Java", "Declare, initialize, traverse, and pass arrays to methods.", "Arrays have fixed length (`arr.length`) once allocated with `new int[n]`.", "Use `java.util.Arrays.toString(arr)` for quick debugging prints.", []),
                ],
            },
            {
                "title": "Module 3: Object-Oriented Programming in Java",
                "description": "Classes, objects, constructors, encapsulation, and inheritance.",
                "lessons": [
                    ("OOP Fundamentals: Classes and Objects", "Model state (fields) and behavior (methods) inside classes.", "Use constructors to initialize objects into valid states upon `new` instantiation.", "Keep fields `private` and expose controlled getters/setters.", []),
                    ("Inheritance and Polymorphism", "Extend base classes with `extends`, `super`, and `@Override`.", "Polymorphism lets a parent reference invoke overridden subclass behavior at runtime.", "Always annotate overridden methods with `@Override`.", []),
                ],
            },
        ],
    },
    # Unpublished upcoming placeholders (clearly marked Coming Soon, never enrollable)
    {
        "title": "SQL and DBMS",
        "slug": "sql-and-dbms",
        "description": "Relational modeling, normalization, SQL joins, indexing, and transactions for placements.",
        "category": "Computer Science",
        "difficulty": "beginner",
        "estimated_duration": "6 hours",
        "learning_objectives": ["Master SQL queries and normalization"],
        "syllabus": ["Coming soon"],
        "is_published": False,
        "modules": [],
    },
    {
        "title": "React.js Development",
        "slug": "reactjs-development",
        "description": "Component architecture, hooks, routing, and state management with TypeScript.",
        "category": "Web Development",
        "difficulty": "intermediate",
        "estimated_duration": "10 hours",
        "learning_objectives": ["Build production React SPAs"],
        "syllabus": ["Coming soon"],
        "is_published": False,
        "modules": [],
    },
]


def ensure_initial_courses_seeded(db: Session) -> None:
    """Seed initial structured free courses idempotently when courses table is empty."""
    existing = db.scalar(select(Course.id).limit(1))
    if existing is not None:
        return

    for c_data in _SEED_COURSES:
        course = Course(
            title=c_data["title"],
            slug=c_data["slug"],
            description=c_data["description"],
            category=c_data["category"],
            difficulty=c_data["difficulty"],
            estimated_duration=c_data["estimated_duration"],
            learning_objectives=c_data["learning_objectives"],
            syllabus=c_data["syllabus"],
            is_free=True,
            is_published=c_data["is_published"],
        )
        db.add(course)
        db.flush()

        for mod_idx, mod_data in enumerate(c_data["modules"]):
            mod = CourseModule(
                course_id=course.id,
                title=mod_data["title"],
                description=mod_data["description"],
                order_index=mod_idx,
            )
            db.add(mod)
            db.flush()

            for l_idx, lesson_tuple in enumerate(mod_data["lessons"]):
                l_title, l_desc, l_content, l_notes, l_resources = lesson_tuple
                db.add(
                    CourseLesson(
                        module_id=mod.id,
                        course_id=course.id,
                        title=l_title,
                        description=l_desc,
                        learning_objectives=[l_desc],
                        content=l_content,
                        notes=l_notes,
                        resources=l_resources,
                        video_provider="none",
                        estimated_duration_minutes=20,
                        order_index=l_idx,
                        is_required=True,
                        is_published=True,
                    )
                )

    db.commit()
