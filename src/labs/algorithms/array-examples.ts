import type { ArrayExperimentId } from './array-engine'

type Examples = { c: string; python: string; output: string }

function sortingExample(name: string, c: string, python: string, allocates = false): Examples {
  const call = allocates
    ? `    if (!${name}(numbers, size)) {
        printf("Could not allocate merge storage.\\n");
        return 1;
    }`
    : `    ${name}(numbers, size);`
  return {
    c: `#include <stdio.h>${allocates ? '\n#include <stdlib.h>' : ''}

${c}

int main(void) {
    int numbers[] = {4, -1, 4, 2};
    int size = 4;

${call}

    printf("[");
    for (int index = 0; index < size; index++) {
        if (index > 0) {
            printf(", ");
        }
        printf("%d", numbers[index]);
    }
    printf("]\\n");
    return 0;
}`,
    python: `${python}


numbers = [4, -1, 4, 2]
${name}(numbers)
print(numbers)`,
    output: '[-1, 2, 4, 4]',
  }
}

function searchExample(name: string, c: string, python: string, sorted = false): Examples {
  return {
    c: `#include <stdio.h>

${c}

int main(void) {
    int numbers[] = {1, 4, 4, 8};
    int size = 4;
    int target = 4;
    int index = ${name}(numbers, size, target);

${
  sorted
    ? `    if (index == -2) {
        printf("Input must be in ascending order.\\n");
        return 1;
    }
`
    : ''
}    if (index == -1) {
        printf("Target not found.\\n");
    } else {
        printf("First match at index %d.\\n", index);
    }
    return 0;
}`,
    python: `${python}


numbers = [1, 4, 4, 8]
target = 4
index = ${name}(numbers, target)
if index == -1:
    print("Target not found.")
else:
    print("First match at index", str(index) + ".")`,
    output: 'First match at index 1.',
  }
}

export const arrayExamples = {
  'bubble-sort': sortingExample(
    'bubble_sort',
    `/* Sort size values in numbers in place. */
void bubble_sort(int numbers[], int size) {
    for (int end = size - 1; end > 0; end--) {
        int changed = 0;
        for (int index = 0; index < end; index++) {
            if (numbers[index] > numbers[index + 1]) {
                int temp = numbers[index];
                numbers[index] = numbers[index + 1];
                numbers[index + 1] = temp;
                changed = 1;
            }
        }

        /* An unchanged pass means all remaining neighbors are in order. */
        if (!changed) {
            break;
        }
    }
}`,
    `def bubble_sort(numbers):
    """Sort the list in place using adjacent exchanges."""
    for end in range(len(numbers) - 1, 0, -1):
        changed = False
        for index in range(end):
            if numbers[index] > numbers[index + 1]:
                temp = numbers[index]
                numbers[index] = numbers[index + 1]
                numbers[index + 1] = temp
                changed = True

        # An unchanged pass means the remaining values are sorted.
        if not changed:
            break`,
  ),
  'selection-sort': sortingExample(
    'selection_sort',
    `/* Sort size values by placing one minimum per pass. */
void selection_sort(int numbers[], int size) {
    for (int start = 0; start < size - 1; start++) {
        int smallest_index = start;
        for (int index = start + 1; index < size; index++) {
            if (numbers[index] < numbers[smallest_index]) {
                smallest_index = index;
            }
        }

        if (smallest_index != start) {
            int temp = numbers[start];
            numbers[start] = numbers[smallest_index];
            numbers[smallest_index] = temp;
        }
    }
}`,
    `def selection_sort(numbers):
    """Sort the list by placing one minimum per pass."""
    for start in range(len(numbers) - 1):
        smallest_index = start
        for index in range(start + 1, len(numbers)):
            if numbers[index] < numbers[smallest_index]:
                smallest_index = index

        if smallest_index != start:
            temp = numbers[start]
            numbers[start] = numbers[smallest_index]
            numbers[smallest_index] = temp`,
  ),
  'insertion-sort': sortingExample(
    'insertion_sort',
    `/* Sort size values by inserting each key into the sorted prefix. */
void insertion_sort(int numbers[], int size) {
    for (int index = 1; index < size; index++) {
        int key = numbers[index];
        int hole = index;

        /* Moving only larger keys preserves the order of ties. */
        while (hole > 0 && numbers[hole - 1] > key) {
            numbers[hole] = numbers[hole - 1];
            hole--;
        }
        if (hole != index) {
            numbers[hole] = key;
        }
    }
}`,
    `def insertion_sort(numbers):
    """Sort the list by inserting each key into the sorted prefix."""
    for index in range(1, len(numbers)):
        key = numbers[index]
        hole = index

        # Move only larger keys to preserve the order of ties.
        while hole > 0 and numbers[hole - 1] > key:
            numbers[hole] = numbers[hole - 1]
            hole -= 1
        if hole != index:
            numbers[hole] = key`,
  ),
  'merge-sort': sortingExample(
    'merge_sort',
    `/* Sort the inclusive range, reusing a buffer for its two halves. */
static void sort_range(int numbers[], int buffer[], int start, int end) {
    if (start >= end) {
        return;
    }
    int middle = start + (end - start) / 2;
    sort_range(numbers, buffer, start, middle);
    sort_range(numbers, buffer, middle + 1, end);

    for (int index = start; index <= end; index++) {
        buffer[index] = numbers[index];
    }
    int left = start;
    int right = middle + 1;

    /* Taking an equal key from the left keeps the merge stable. */
    for (int index = start; index <= end; index++) {
        if (right > end ||
            (left <= middle && buffer[left] <= buffer[right])) {
            numbers[index] = buffer[left];
            left++;
        } else {
            numbers[index] = buffer[right];
            right++;
        }
    }
}

/* Sort size values. Return 1 on success or 0 if allocation fails. */
int merge_sort(int numbers[], int size) {
    if (size < 2) {
        return 1;
    }

    /* One buffer is large enough for the biggest merge. */
    int *buffer = calloc(size, sizeof *buffer);
    if (buffer == NULL) {
        return 0;
    }
    sort_range(numbers, buffer, 0, size - 1);
    free(buffer);
    return 1;
}`,
    `def merge_sort(numbers):
    """Sort the list in place using temporary merge buffers."""
    def sort_range(start, end):
        if start >= end:
            return
        middle = start + (end - start) // 2
        sort_range(start, middle)
        sort_range(middle + 1, end)

        left_half = numbers[start:middle + 1]
        right_half = numbers[middle + 1:end + 1]
        left = 0
        right = 0

        # Taking an equal key from the left keeps the merge stable.
        for index in range(start, end + 1):
            if right == len(right_half) or (
                left < len(left_half) and left_half[left] <= right_half[right]
            ):
                numbers[index] = left_half[left]
                left += 1
            else:
                numbers[index] = right_half[right]
                right += 1

    sort_range(0, len(numbers) - 1)`,
    true,
  ),
  'quick-sort': sortingExample(
    'quick_sort',
    `/* Sort one inclusive range using its last item as the pivot. */
static void sort_range(int numbers[], int start, int end) {
    if (start >= end) {
        return;
    }
    int pivot = numbers[end];
    int boundary = start;

    /* Only keys strictly smaller than the pivot go on the left. */
    for (int index = start; index < end; index++) {
        if (numbers[index] < pivot) {
            if (index != boundary) {
                int temp = numbers[boundary];
                numbers[boundary] = numbers[index];
                numbers[index] = temp;
            }
            boundary++;
        }
    }
    if (boundary != end) {
        numbers[end] = numbers[boundary];
        numbers[boundary] = pivot;
    }

    sort_range(numbers, start, boundary - 1);
    sort_range(numbers, boundary + 1, end);
}

/* Sort all size values in place. */
void quick_sort(int numbers[], int size) {
    sort_range(numbers, 0, size - 1);
}`,
    `def quick_sort(numbers):
    """Sort the list using the last item of each range as its pivot."""
    def sort_range(start, end):
        if start >= end:
            return
        pivot = numbers[end]
        boundary = start

        # Only keys strictly smaller than the pivot go on the left.
        for index in range(start, end):
            if numbers[index] < pivot:
                if index != boundary:
                    temp = numbers[boundary]
                    numbers[boundary] = numbers[index]
                    numbers[index] = temp
                boundary += 1
        if boundary != end:
            numbers[end] = numbers[boundary]
            numbers[boundary] = pivot

        sort_range(start, boundary - 1)
        sort_range(boundary + 1, end)

    sort_range(0, len(numbers) - 1)`,
  ),
  'heap-sort': sortingExample(
    'heap_sort',
    `/* Repair the max heap below root within the first size slots. */
static void sift_down(int numbers[], int root, int size) {
    while (root < size / 2) {
        int left = 2 * root + 1;
        int right = left + 1;
        int largest = root;
        if (numbers[left] > numbers[largest]) {
            largest = left;
        }
        if (right < size && numbers[right] > numbers[largest]) {
            largest = right;
        }
        if (largest == root) {
            return;
        }

        int temp = numbers[root];
        numbers[root] = numbers[largest];
        numbers[largest] = temp;
        root = largest;
    }
}

/* Build a max heap and move its maxima to the sorted suffix. */
void heap_sort(int numbers[], int size) {
    for (int root = size / 2 - 1; root >= 0; root--) {
        sift_down(numbers, root, size);
    }
    for (int end = size - 1; end > 0; end--) {
        int temp = numbers[0];
        numbers[0] = numbers[end];
        numbers[end] = temp;
        sift_down(numbers, 0, end);
    }
}`,
    `def heap_sort(numbers):
    """Sort the list in place using an array-backed max heap."""
    def sift_down(root, size):
        while root < size // 2:
            left = 2 * root + 1
            right = left + 1
            largest = root
            if numbers[left] > numbers[largest]:
                largest = left
            if right < size and numbers[right] > numbers[largest]:
                largest = right
            if largest == root:
                return

            temp = numbers[root]
            numbers[root] = numbers[largest]
            numbers[largest] = temp
            root = largest

    size = len(numbers)
    for root in range(size // 2 - 1, -1, -1):
        sift_down(root, size)
    for end in range(size - 1, 0, -1):
        temp = numbers[0]
        numbers[0] = numbers[end]
        numbers[end] = temp
        sift_down(0, end)`,
  ),
  'linear-search': searchExample(
    'linear_search',
    `/* Search size values. Return the first match index or -1. */
int linear_search(const int numbers[], int size, int target) {
    for (int index = 0; index < size; index++) {
        if (numbers[index] == target) {
            return index;
        }
    }
    return -1;
}`,
    `def linear_search(numbers, target):
    """Return the first matching index or -1 if the target is absent."""
    for index in range(len(numbers)):
        if numbers[index] == target:
            return index
    return -1`,
  ),
  'binary-search': searchExample(
    'binary_search',
    `/* Search size values. Return first index, -1 if absent, -2 if unsorted. */
int binary_search(const int numbers[], int size, int target) {
    for (int index = 1; index < size; index++) {
        if (numbers[index - 1] > numbers[index]) {
            return -2;
        }
    }

    int left = 0;
    int right = size - 1;
    int first_match = -1;
    while (left <= right) {
        int middle = left + (right - left) / 2;
        if (numbers[middle] < target) {
            left = middle + 1;
        } else {
            if (numbers[middle] == target) {
                first_match = middle;
            }
            /* An earlier equal key may still be on the left. */
            right = middle - 1;
        }
    }
    return first_match;
}`,
    `def binary_search(numbers, target):
    """Reject unsorted data, then return the first match index or -1."""
    for index in range(1, len(numbers)):
        if numbers[index - 1] > numbers[index]:
            raise ValueError("Input must be in ascending order")

    left = 0
    right = len(numbers) - 1
    first_match = -1
    while left <= right:
        middle = left + (right - left) // 2
        if numbers[middle] < target:
            left = middle + 1
        else:
            if numbers[middle] == target:
                first_match = middle
            # An earlier equal key may still be on the left.
            right = middle - 1
    return first_match`,
    true,
  ),
} satisfies Record<ArrayExperimentId, Examples>
