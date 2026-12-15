"""Run the displayed C11 and Python 3 programs against independent fixtures."""

import ast
import contextlib
import io
import json
import os
from pathlib import Path
import random
import shutil
import subprocess
import sys
import tempfile


def verify():
    root = Path(__file__).resolve().parents[1]
    examples = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import { arrayExamples } from './src/labs/algorithms/array-examples.ts';"
         "console.log(JSON.stringify(arrayExamples))"], cwd=root, text=True,
    ))
    assert len(examples) == 8
    compiler = os.environ.get("CC", "gcc")
    if not shutil.which(compiler):
        raise SystemExit(f"C11 verification requires {compiler}. Set CC to GCC or Clang.")

    random_source = random.Random(311)
    fixtures = [[], [7], [-2, 0, 2], [3, 2, 1], [5, -4, 5, 8, -4], [2] * 32,
                list(range(32)), list(range(31, -1, -1))]
    for _ in range(80):
        fixtures.append([
            random_source.randint(-9, 9) for _ in range(random_source.randrange(33))
        ])

    def initializer(values):
        return "{" + ", ".join(map(str, values or [0])) + "}"

    checks = 0
    with tempfile.TemporaryDirectory(prefix="computelab-education-") as temporary:
        scratch = Path(temporary)
        for slug, example in examples.items():
            name = slug.replace("-", "_")
            source = example["python"]
            stdout = io.StringIO()
            with contextlib.redirect_stdout(stdout):
                exec(compile(source, slug, "exec"), {})
            assert stdout.getvalue().strip() == example["output"], slug
            functions = ast.parse(source)
            functions.body = [
                statement for statement in functions.body if isinstance(statement, ast.FunctionDef)
            ]
            namespace = {}
            exec(compile(functions, slug, "exec"), namespace)
            run = namespace[name]
            c_cases = []
            for fixture in fixtures:
                numbers = fixture.copy()
                if slug.endswith("sort"):
                    expected = sorted(fixture)
                    assert run(numbers) is None and numbers == expected, (slug, fixture)
                    call = f"{name}(numbers, {len(fixture)})"
                    c_call = f"assert({call} == 1);" if slug == "merge-sort" else f"{call};"
                    c_cases.append(
                        f"{{ int numbers[] = {initializer(fixture)}; {c_call}"
                        f" int expected[] = {initializer(expected)};"
                        f" for (int i = 0; i < {len(fixture)}; i++)"
                        " { assert(numbers[i] == expected[i]); } }"
                    )
                    continue
                if slug == "binary-search":
                    numbers.sort()
                for target in set(numbers + [-999, 999]):
                    expected = numbers.index(target) if target in numbers else -1
                    assert run(numbers.copy(), target) == expected, (slug, numbers, target)
                    c_cases.append(
                        f"{{ const int numbers[] = {initializer(numbers)};"
                        f" assert({name}(numbers, {len(numbers)}, {target}) == {expected}); }}"
                    )
            if slug == "binary-search":
                try:
                    run([2, 1], 1)
                except ValueError:
                    pass
                else:
                    raise AssertionError("Unsorted Python input was accepted")
                c_cases.append(
                    "{ const int numbers[] = {2, 1};"
                    " assert(binary_search(numbers, 2, 1) == -2); }"
                )
            checks += len(c_cases)
            (scratch / "example.c").write_text(example["c"], encoding="utf-8")
            driver = scratch / "verify.c"
            driver.write_text("\n".join([
                "#include <assert.h>", "#define main demo_main", '#include "example.c"',
                "#undef main", "int main(void) {", *c_cases, "return demo_main();", "}",
            ]), encoding="utf-8")
            executable = scratch / ("verify.exe" if sys.platform == "win32" else "verify")
            subprocess.run([
                compiler, "-std=c11", "-Wall", "-Wextra", "-Wpedantic", "-Werror",
                str(driver), "-o", str(executable),
            ], check=True)
            output = subprocess.check_output([str(executable)], text=True)
            assert output.strip() == example["output"], slug

    print(f"16 displayed programs passed. {checks} cases per language plus demo outputs.")


if __name__ == "__main__":
    verify()
