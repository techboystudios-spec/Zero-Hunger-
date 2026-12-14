#pragma once
#include <iostream>
#include <functional>
#include <stdexcept>

namespace zh {

template <typename T>
class LinkedList {
public:
    struct Node {
        T data;
        Node* next;
        explicit Node(const T& v) : data(v), next(nullptr) {}
    };

    LinkedList() : head_(nullptr), size_(0) {}
    ~LinkedList() { clear(); }

    LinkedList(const LinkedList&) = delete;
    LinkedList& operator=(const LinkedList&) = delete;

    LinkedList(LinkedList&& other) noexcept : head_(other.head_), size_(other.size_) {
        other.head_ = nullptr; other.size_ = 0;
    }
    LinkedList& operator=(LinkedList&& other) noexcept {
        if (this != &other) { clear(); head_ = other.head_; size_ = other.size_; other.head_ = nullptr; other.size_ = 0; }
        return *this;
    }

    void insertFront(const T& value) {
        Node* n = new Node(value);
        n->next = head_;
        head_ = n;
        ++size_;
    }

    void insertBack(const T& value) {
        Node* n = new Node(value);
        if (!head_) { head_ = n; ++size_; return; }
        Node* cur = head_;
        while (cur->next) cur = cur->next;
        cur->next = n;
        ++size_;
    }

    // Insert after first node matching predicate; if none, append.
    bool insertAfter(const std::function<bool(const T&)>& predicate, const T& value) {
        Node* cur = head_;
        while (cur) {
            if (predicate(cur->data)) {
                Node* n = new Node(value);
                n->next = cur->next;
                cur->next = n;
                ++size_;
                return true;
            }
            cur = cur->next;
        }
        return false;
    }

    bool removeFirst(const std::function<bool(const T&)>& predicate) {
        Node* cur = head_;
        Node* prev = nullptr;
        while (cur) {
            if (predicate(cur->data)) {
                if (prev) prev->next = cur->next; else head_ = cur->next;
                delete cur;
                --size_;
                return true;
            }
            prev = cur;
            cur = cur->next;
        }
        return false;
    }

    T* search(const std::function<bool(const T&)>& predicate) {
        Node* cur = head_;
        while (cur) {
            if (predicate(cur->data)) return &cur->data;
            cur = cur->next;
        }
        return nullptr;
    }

    const T* search(const std::function<bool(const T&)>& predicate) const {
        Node* cur = head_;
        while (cur) {
            if (predicate(cur->data)) return &cur->data;
            cur = cur->next;
        }
        return nullptr;
    }

    bool updateFirst(const std::function<bool(const T&)>& predicate, const T& newValue) {
        T* found = search(predicate);
        if (!found) return false;
        *found = newValue;
        return true;
    }

    template <typename Fn>
    void traverse(Fn fn) const {
        Node* cur = head_;
        while (cur) { fn(cur->data); cur = cur->next; }
    }

    void display(std::ostream& os) const {
        Node* cur = head_;
        os << "[";
        while (cur) {
            os << cur->data;
            if (cur->next) os << " -> ";
            cur = cur->next;
        }
        os << "]";
    }

    size_t size() const { return size_; }
    bool empty() const { return head_ == nullptr; }

    void clear() {
        Node* cur = head_;
        while (cur) { Node* n = cur->next; delete cur; cur = n; }
        head_ = nullptr;
        size_ = 0;
    }

private:
    Node* head_;
    size_t size_;
};

} // namespace zh
