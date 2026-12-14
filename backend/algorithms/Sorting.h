#pragma once
#include <vector>
#include <functional>

namespace zh {

class Sorting {
public:
    // Merge Sort (stable) - O(n log n) time, O(n) space
    template <typename T, typename Compare = std::less<T>>
    static void mergeSort(std::vector<T>& arr, Compare cmp = Compare{}) {
        if (arr.size() <= 1) return;
        std::vector<T> tmp(arr.size());
        mergeSortRec(arr, tmp, 0, arr.size() - 1, cmp);
    }

    // Quick Sort - O(n log n) average, O(n^2) worst, O(log n) avg stack space
    template <typename T, typename Compare = std::less<T>>
    static void quickSort(std::vector<T>& arr, Compare cmp = Compare{}) {
        if (arr.size() <= 1) return;
        quickSortRec(arr, 0, static_cast<long>(arr.size() - 1), cmp);
    }

    // Insertion Sort - O(n^2) time, O(1) extra space, good for small/nearly-sorted data
    template <typename T, typename Compare = std::less<T>>
    static void insertionSort(std::vector<T>& arr, Compare cmp = Compare{}) {
        for (size_t i = 1; i < arr.size(); ++i) {
            T key = arr[i];
            long j = static_cast<long>(i) - 1;
            while (j >= 0 && cmp(key, arr[j])) {
                arr[j + 1] = arr[j];
                --j;
            }
            arr[j + 1] = key;
        }
    }

private:
    template <typename T, typename Compare>
    static void mergeSortRec(std::vector<T>& a, std::vector<T>& tmp, size_t left, size_t right, Compare cmp) {
        if (left >= right) return;
        size_t mid = left + (right - left) / 2;
        mergeSortRec(a, tmp, left, mid, cmp);
        mergeSortRec(a, tmp, mid + 1, right, cmp);
        merge(a, tmp, left, mid, right, cmp);
    }

    template <typename T, typename Compare>
    static void merge(std::vector<T>& a, std::vector<T>& tmp, size_t left, size_t mid, size_t right, Compare cmp) {
        size_t i = left, j = mid + 1, k = left;
        while (i <= mid && j <= right) {
            if (cmp(a[j], a[i])) tmp[k++] = a[j++];
            else tmp[k++] = a[i++]; // stable: take left on equality
        }
        while (i <= mid) tmp[k++] = a[i++];
        while (j <= right) tmp[k++] = a[j++];
        for (size_t x = left; x <= right; ++x) a[x] = tmp[x];
    }

    template <typename T, typename Compare>
    static void quickSortRec(std::vector<T>& a, long low, long high, Compare cmp) {
        if (low >= high) return;
        long p = partition(a, low, high, cmp);
        quickSortRec(a, low, p - 1, cmp);
        quickSortRec(a, p + 1, high, cmp);
    }

    template <typename T, typename Compare>
    static long partition(std::vector<T>& a, long low, long high, Compare cmp) {
        // Lomuto partition using last element as pivot
        T pivot = a[high];
        long i = low - 1;
        for (long j = low; j < high; ++j) {
            if (cmp(a[j], pivot) || (!cmp(pivot, a[j]) && !cmp(a[j], pivot))) {
                // a[j] <= pivot
                if (cmp(a[j], pivot)) { ++i; std::swap(a[i], a[j]); }
            }
        }
        // place pivot; simpler correct Lomuto:
        // redo with standard condition
        // (fallback simple approach below)
        // We'll use standard Lomuto:
        (void)i;
        long idx = low - 1;
        for (long j = low; j < high; ++j) {
            if (!cmp(pivot, a[j])) { // a[j] <= pivot
                ++idx;
                std::swap(a[idx], a[j]);
            }
        }
        std::swap(a[idx + 1], a[high]);
        return idx + 1;
    }
};

} // namespace zh
