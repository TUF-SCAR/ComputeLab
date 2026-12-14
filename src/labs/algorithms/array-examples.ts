import type { ArrayExperimentId } from './array-engine'

export const arrayExamples = {
  'bubble-sort': {
    c: `void bubble_sort(int a[], int n) {
    for (int end = n - 1; end > 0; --end) {
        int changed = 0;
        for (int i = 0; i < end; ++i) {
            if (a[i] > a[i + 1]) {
                int temp = a[i];
                a[i] = a[i + 1];
                a[i + 1] = temp;
                changed = 1;
            }
        }
        if (!changed) break;
    }
}`,
    python: `def bubble_sort(a):
    for end in range(len(a) - 1, 0, -1):
        changed = False
        for i in range(end):
            if a[i] > a[i + 1]:
                a[i], a[i + 1] = a[i + 1], a[i]
                changed = True
        if not changed:
            break`,
  },
  'selection-sort': {
    c: `void selection_sort(int a[], int n) {
    for (int start = 0; start < n - 1; ++start) {
        int smallest = start;
        for (int i = start + 1; i < n; ++i) {
            if (a[i] < a[smallest]) smallest = i;
        }
        if (smallest != start) {
            int temp = a[start];
            a[start] = a[smallest];
            a[smallest] = temp;
        }
    }
}`,
    python: `def selection_sort(a):
    for start in range(len(a) - 1):
        smallest = start
        for i in range(start + 1, len(a)):
            if a[i] < a[smallest]:
                smallest = i
        if smallest != start:
            a[start], a[smallest] = a[smallest], a[start]`,
  },
  'insertion-sort': {
    c: `void insertion_sort(int a[], int n) {
    for (int i = 1; i < n; ++i) {
        int key = a[i];
        int hole = i;
        while (hole > 0 && a[hole - 1] > key) {
            a[hole] = a[hole - 1];
            --hole;
        }
        if (hole != i) a[hole] = key;
    }
}`,
    python: `def insertion_sort(a):
    for i in range(1, len(a)):
        key = a[i]
        hole = i
        while hole > 0 and a[hole - 1] > key:
            a[hole] = a[hole - 1]
            hole -= 1
        if hole != i:
            a[hole] = key`,
  },
  'merge-sort': {
    c: `#include <stdlib.h>

static void sort_range(int a[], int work[], int lo, int hi) {
    if (lo >= hi) return;
    int mid = lo + (hi - lo) / 2;
    sort_range(a, work, lo, mid);
    sort_range(a, work, mid + 1, hi);

    /* Copy the sorted halves into adjacent parts of work. */
    for (int i = lo; i <= hi; ++i) work[i] = a[i];
    int left = lo, right = mid + 1;
    for (int i = lo; i <= hi; ++i) {
        if (right > hi || (left <= mid && work[left] <= work[right])) {
            a[i] = work[left++];
        } else {
            a[i] = work[right++];
        }
    }
}

/* Return 1 on success or 0 if allocation fails. */
int merge_sort(int a[], int n) {
    if (n < 2) return 1;
    int *work = calloc((size_t)n, sizeof *work);
    if (work == NULL) return 0;
    sort_range(a, work, 0, n - 1);
    free(work);
    return 1;
}`,
    python: `def merge_sort(a):
    def sort_range(lo, hi):
        if lo >= hi:
            return
        mid = lo + (hi - lo) // 2
        sort_range(lo, mid)
        sort_range(mid + 1, hi)
        left = a[lo:mid + 1]
        right = a[mid + 1:hi + 1]
        i = j = 0
        for pos in range(lo, hi + 1):
            if j == len(right) or (i < len(left) and left[i] <= right[j]):
                a[pos] = left[i]
                i += 1
            else:
                a[pos] = right[j]
                j += 1

    sort_range(0, len(a) - 1)`,
  },
  'quick-sort': {
    c: `static void quick_range(int a[], int lo, int hi) {
    if (lo >= hi) return;
    int pivot = a[hi];
    int boundary = lo;
    for (int i = lo; i < hi; ++i) {
        if (a[i] < pivot) {
            if (i != boundary) {
                int temp = a[boundary];
                a[boundary] = a[i];
                a[i] = temp;
            }
            ++boundary;
        }
    }
    if (boundary != hi) {
        int temp = a[boundary];
        a[boundary] = a[hi];
        a[hi] = temp;
    }
    quick_range(a, lo, boundary - 1);
    quick_range(a, boundary + 1, hi);
}

void quick_sort(int a[], int n) {
    quick_range(a, 0, n - 1);
}`,
    python: `def quick_sort(a):
    def sort_range(lo, hi):
        if lo >= hi:
            return
        pivot = a[hi]
        boundary = lo
        for i in range(lo, hi):
            if a[i] < pivot:
                if i != boundary:
                    a[boundary], a[i] = a[i], a[boundary]
                boundary += 1
        if boundary != hi:
            a[boundary], a[hi] = a[hi], a[boundary]
        sort_range(lo, boundary - 1)
        sort_range(boundary + 1, hi)

    sort_range(0, len(a) - 1)`,
  },
  'heap-sort': {
    c: `static void sift_down(int a[], int root, int size) {
    while (root < size / 2) {
        int left = 2 * root + 1;
        int right = left + 1;
        int largest = root;
        if (a[left] > a[largest]) largest = left;
        if (right < size && a[right] > a[largest]) largest = right;
        if (largest == root) return;
        int temp = a[root];
        a[root] = a[largest];
        a[largest] = temp;
        root = largest;
    }
}

void heap_sort(int a[], int n) {
    for (int root = n / 2 - 1; root >= 0; --root) {
        sift_down(a, root, n);
    }
    for (int end = n - 1; end > 0; --end) {
        int temp = a[0];
        a[0] = a[end];
        a[end] = temp;
        sift_down(a, 0, end);
    }
}`,
    python: `def heap_sort(a):
    def sift_down(root, size):
        while root < size // 2:
            left = 2 * root + 1
            right = left + 1
            largest = root
            if a[left] > a[largest]:
                largest = left
            if right < size and a[right] > a[largest]:
                largest = right
            if largest == root:
                return
            a[root], a[largest] = a[largest], a[root]
            root = largest

    for root in range(len(a) // 2 - 1, -1, -1):
        sift_down(root, len(a))
    for end in range(len(a) - 1, 0, -1):
        a[0], a[end] = a[end], a[0]
        sift_down(0, end)`,
  },
  'linear-search': {
    c: `/* Return the first match, or -1 if the target is absent. */
int linear_search(const int a[], int n, int target) {
    for (int i = 0; i < n; ++i) {
        if (a[i] == target) return i;
    }
    return -1;
}`,
    python: `def linear_search(a, target):
    for i, value in enumerate(a):
        if value == target:
            return i
    return -1`,
  },
  'binary-search': {
    c: `/* Return the first match, -1 if absent, or -2 if unsorted. */
int binary_search(const int a[], int n, int target) {
    for (int i = 1; i < n; ++i) {
        if (a[i - 1] > a[i]) return -2;
    }

    int left = 0, right = n - 1, found = -1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (a[mid] < target) {
            left = mid + 1;
        } else {
            if (a[mid] == target) found = mid;
            right = mid - 1;
        }
    }
    return found;
}`,
    python: `def binary_search(a, target):
    if any(a[i - 1] > a[i] for i in range(1, len(a))):
        raise ValueError("Input must be in ascending order")

    left, right = 0, len(a) - 1
    found = -1
    while left <= right:
        mid = left + (right - left) // 2
        if a[mid] < target:
            left = mid + 1
        else:
            if a[mid] == target:
                found = mid
            right = mid - 1
    return found`,
  },
} satisfies Record<ArrayExperimentId, { c: string; python: string }>
