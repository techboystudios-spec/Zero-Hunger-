#pragma once
#include <vector>
#include <functional>

namespace zh {

class Searching {
public:
    // Linear search - O(n) time, O(1) space. Works on unsorted data.
    template <typename T>
    static int linearSearch(const std::vector<T>& arr, const T& target) {
        for (size_t i = 0; i < arr.size(); ++i) {
            if (arr[i] == target) return static_cast<int>(i);
        }
        return -1;
    }

    template <typename T, typename Predicate>
    static int linearSearchIf(const std::vector<T>& arr, Predicate pred) {
        for (size_t i = 0; i < arr.size(); ++i) {
            if (pred(arr[i])) return static_cast<int>(i);
        }
        return -1;
    }

    // Binary search - O(log n) time, O(1) space. REQUIRES sorted array (ascending by cmp).
    template <typename T, typename Compare = std::less<T>>
    static int binarySearch(const std::vector<T>& arr, const T& target, Compare cmp = Compare{}) {
        long lo = 0, hi = static_cast<long>(arr.size()) - 1;
        while (lo <= hi) {
            long mid = lo + (hi - lo) / 2;
            bool lessMid = cmp(arr[mid], target);
            bool lessTarget = cmp(target, arr[mid]);
            if (!lessMid && !lessTarget) return static_cast<int>(mid); // equal
            if (lessMid) lo = mid + 1;   // arr[mid] < target
            else hi = mid - 1;            // target < arr[mid]
        }
        return -1;
    }
};

} // namespace zh
