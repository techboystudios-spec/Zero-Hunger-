#pragma once
#include <vector>
#include <stdexcept>
#include <functional>
#include <utility>
#include <iostream>

namespace zh {

// Binary min-heap priority queue.
// Comparator should return true if a has HIGHER priority than b (i.e., a should come out before b).
// For expiry management, "earlier deadline" = higher priority.
template <typename T, typename Compare = std::less<T>>
class PriorityQueue {
public:
    PriorityQueue() = default;
    explicit PriorityQueue(Compare cmp) : cmp_(cmp) {}

    void insert(const T& value) {
        heap_.push_back(value);
        siftUp(heap_.size() - 1);
    }

    T extractMin() {
        if (heap_.empty()) throw std::runtime_error("PriorityQueue is empty");
        T top = heap_[0];
        heap_[0] = heap_.back();
        heap_.pop_back();
        if (!heap_.empty()) heapify(0);
        return top;
    }

    const T& peek() const {
        if (heap_.empty()) throw std::runtime_error("PriorityQueue is empty");
        return heap_[0];
    }

    bool empty() const { return heap_.empty(); }
    size_t size() const { return heap_.size(); }

    // expose heapify for demonstration/testing
    void heapify(size_t i) { siftDown(i); }

    const std::vector<T>& data() const { return heap_; }

    void display(std::ostream& os) const {
        os << "Heap: ";
        for (size_t i = 0; i < heap_.size(); ++i) {
            os << heap_[i];
            if (i + 1 < heap_.size()) os << ", ";
        }
    }

private:
    std::vector<T> heap_;
    Compare cmp_; // cmp_(a,b) true means a < b (a has higher priority in min-heap)

    size_t parent(size_t i) const { return (i - 1) / 2; }
    size_t left(size_t i) const { return 2 * i + 1; }
    size_t right(size_t i) const { return 2 * i + 2; }

    void siftUp(size_t i) {
        while (i > 0) {
            size_t p = parent(i);
            if (cmp_(heap_[i], heap_[p])) {
                std::swap(heap_[i], heap_[p]);
                i = p;
            } else break;
        }
    }

    void siftDown(size_t i) {
        size_t n = heap_.size();
        while (true) {
            size_t smallest = i;
            size_t l = left(i), r = right(i);
            if (l < n && cmp_(heap_[l], heap_[smallest])) smallest = l;
            if (r < n && cmp_(heap_[r], heap_[smallest])) smallest = r;
            if (smallest != i) {
                std::swap(heap_[i], heap_[smallest]);
                i = smallest;
            } else break;
        }
    }
};

} // namespace zh
