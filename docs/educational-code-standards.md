# Educational code standards

These are ComputeLab house conventions for student-facing programs, snippets, default editor contents, guided activities, pseudocode, queries, question examples, worked solutions, correction examples, visible trace identifiers, schemas and datasets. Internal application code follows existing engineering conventions. Preserve student-entered code as written.

## Readability and runnable examples

- Prefer the simplest correct version with appropriate algorithm complexity. Use meaningful concise English names such as `numbers`, `size`, `target`, `middle`, `student_name` and `comparison_count`. Use verbs for actions, nouns for data and names such as `changed` or `is_empty` for Boolean values. Use short conventional loop counters when their purpose is evident and explain domain terminology. Keep wording consistent across code, explanations, pseudocode and traces.
- Indent with spaces. Use one statement and one declaration per line where the language allows. Space binary operators and commas, separate meaningful blocks with a blank line, and aim for about 80 columns. Break long expressions at logical points and avoid trailing whitespace.
- Teach explicit loops, conditions and intermediate values first. Avoid hidden side effects, assignments in conditions, nested ternaries, chained assignments and unnecessary functional chains. Introduce idioms when they serve the lesson.
- Use purposeful functions for steps such as merging a range or sifting a heap. Explain what each important function takes, does and returns. Add short English comments before important blocks to explain purpose or an invariant. Keep detailed theory outside the source.
- Provide a complete copy-and-run program or a complete-program view for algorithms. Include imports, headers, entry points, a sample call and documented output. Keep equivalent inputs and outputs across languages. Label standalone fragments as snippets and explain their context. Preserve checks, cleanup, safety and relevant complexity.
- Match highlighted pseudocode to actual recorded steps. Use concrete actions such as “Compare adjacent keys” and “Update the left search boundary.” Use matching terms in the visualization and the example. Identify the actual engine when the example runs separately.

## C

Target portable C11. Use four spaces, snake_case for functions and variables, UPPER_SNAKE_CASE for constants, and same-line opening braces. Close braces on their own line and brace every control body. Use one declaration per line.

Use `int main(void)`, standard headers, ordinary loops, indexed access, explicit array lengths and temporary swap variables. Include a sample call, `printf` output and explicit `return 0` in complete beginner examples. Explain necessary pointers and allocations and check allocation failure and clean up. Avoid `void main()`, `gets()`, nonstandard headers and extensions, undefined behavior, obscure macros, unrelated bit tricks, and unnecessary casts or pointer arithmetic.

## Python

Use Python 3, four spaces, snake_case for functions and variables, PascalCase for classes, UPPER_SNAKE_CASE for constants and two blank lines between top-level definitions where appropriate. Use spacing around operators and commas and aim for 79 columns. Use multiline conditions and one statement per line.

Prefer ordinary loops, explicit indexing when teaching positions, direct calls and simple prints. Use an explicit temporary to show a swap and explain tuple unpacking, `enumerate()` and f-strings when introduced. Defer decorators, generators, lambdas, complex comprehensions and annotations, walrus operators, metaclasses and functional chains until needed. Supply sample data and output. A main guard is optional for short scripts. Implement the algorithm being taught.

## C++

Use standard C++17 unless the lesson documents another supported version. Use four spaces, snake_case for variables and functions, PascalCase for user-defined types, and UPPER_SNAKE_CASE for constants. Open braces on the same line and brace control bodies. Use `int main()`, standard headers, and qualified names such as `std::cout` and `std::vector`. Teach explicit types first where they clarify the idea and explain `auto`. Avoid `bits/stdc++.h`, global `using namespace std;`, and unnecessary advanced templates, lambdas, overloading and metaprogramming. Prefer safe standard-library ownership and teach raw pointers when they are the subject.

## Java

Use four spaces, lowerCamelCase for variables and methods, PascalCase for classes and interfaces, and UPPER_SNAKE_CASE for conventional constants. Open braces on the same line and brace control bodies. Use a clearly named public class with a matching filename, `public static void main(String[] args)`, explicit types, small methods and `System.out.println`. Explain the boilerplate. Prefer current standard APIs and defer inheritance, interfaces, streams, lambdas, reflection and complicated generics.

## JavaScript and TypeScript

Use two spaces, lowerCamelCase for variables and functions, PascalCase for classes and UPPER_SNAKE_CASE for meaningful constants. Use semicolons, double quotes, same-line opening braces and braces for every control body. Prefer `const` for stable bindings and `let` for reassignment. Explain that object mutation is still possible with `const`. Teach named functions, ordinary loops, strict equality, explicit conversions and `console.log` first. Avoid `var`, implicit coercion tricks, long method chains, unnecessary destructuring, `eval()`, and `Function` constructors. Introduce array methods, arrow functions, promises and async/await progressively.

In TypeScript, use PascalCase for interfaces and aliases, straightforward types and useful inference. Explain parameter and return types when introduced. Avoid unnecessary assertions, unexplained `any`, complicated generics and conditional types. Basic TypeScript lessons stand on their own without React.

## SQL

Label the dialect SQLite and call out important portability differences. Use lowercase snake_case identifiers, plural table names for collections, clear key names and explicit columns. Teach `SELECT *` and aliases in context. Use uppercase keywords and common functions as a readability convention. Use single quotes for strings, double quotes when identifiers need quoting, four spaces for indentation, one major clause per line, spaces around operators and after commas, and a terminating semicolon. Space independent statements apart.

Use explicit joins and fictional data. Use `ORDER BY` for any promised order. Explain keys, `NULL`, `IS NULL`, `IS NOT NULL`, and `COUNT(*)` versus `COUNT(column)`. Use meaningful `WHERE` clauses for introductory edits and explain what happens when they are omitted. Use resettable practice databases or transactions for destructive demonstrations. Teach parameters when constructing SQL from another language.

## HTML and CSS

Use two spaces. Use lowercase HTML tags and attributes, double-quoted attributes, semantic elements, descriptive kebab-case IDs and classes, correct nesting, accessible labels and meaningful alternative text. Include a complete document for standalone examples. Avoid unnecessary inline styling. Use descriptive kebab-case CSS classes and custom properties. Write one declaration per line with a space after the property colon and a terminating semicolon. Keep selectors simple, avoid unnecessary `!important` and unexplained specificity tricks, and introduce shorthand only when it helps the lesson.

## Supporting references

- Python guidance [PEP 8](https://peps.python.org/pep-0008/) · [Python control flow](https://docs.python.org/3/tutorial/controlflow.html) · [Real Python](https://realpython.com/python-pep8/)
- C guidance [CS50](https://cs50.readthedocs.io/style/c/) · [University of Maryland](https://www.cs.umd.edu/~nelson/classes/resources/cstyleguide/)
- C++ guidance [LearnCpp formatting](https://www.learncpp.com/cpp-tutorial/whitespace-and-basic-formatting/) · [LearnCpp naming](https://www.learncpp.com/cpp-tutorial/naming-collisions-and-an-introduction-to-namespaces/) · [Google C++ style](https://google.github.io/styleguide/cppguide)
- Java and web guidance [Java style](https://google.github.io/styleguide/javaguide.html) · [MDN JavaScript](https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Code_style_guide/JavaScript) · [TypeScript style](https://google.github.io/styleguide/tsguide.html) · [MDN HTML](https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Code_style_guide/HTML) · [MDN CSS](https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Code_style_guide/CSS)
- SQL guidance [SQL Style Guide](https://www.sqlstyle.guide/) · [CS50 SQL](https://cs50.harvard.edu/sql/2023/notes/0/) · [SQLite SELECT](https://www.sqlite.org/lang_select.html) · [SQLite quirks](https://sqlite.org/quirks.html)
- Teaching guidance [Teaching Tech Together](https://teachtogether.tech/en/) · [Ten quick tips for teaching programming](https://pmc.ncbi.nlm.nih.gov/articles/PMC5886386/) · [MDN example style](https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Code_style_guide)
- Community perspectives [Learning programming](https://www.reddit.com/r/learnprogramming/comments/ps6pb3/) · [C](https://www.reddit.com/r/C_Programming/comments/lgc7ox/) · [Python](https://www.reddit.com/r/learnpython/comments/1f7ussa/) · [SQL](https://www.reddit.com/r/SQL/comments/1efuyc8/)
